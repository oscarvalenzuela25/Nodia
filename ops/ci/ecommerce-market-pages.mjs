import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { inventory } from '../production/package-backend-release.mjs';
import { isHex, isSha, requireCd, safeFailure } from './cd-github.mjs';
import { observePagesRoute } from './ecommerce-pages-preview.mjs';

const previewBranches = new Set(['ec-f1-21-naranjo', 'ec-f1-21-bruma']);
const pagesRoot = 'nodia-ecommerce-pilot.pages.dev';
const markerFile = 'ecommerce-market-revision.json';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const packageName = /^release-[a-zA-Z0-9]{6}$/;
const previewUrl = /^https:\/\/[a-f0-9]{8}\.nodia-ecommerce-pilot\.pages\.dev$/;
const revision = /^(0|[1-9][0-9]{0,18})$/;
const catalogPath = /^\/(?:productos|categorias|colecciones|paginas)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaPath = /^\/media\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\/[a-f0-9]{64}$/;
const withdrawnTarget = /^\/__ecommerce-withdrawn\/[a-f0-9]{16}$/;
const hash = data => createHash('sha256').update(data).digest('hex');
const scopeKey = scope => JSON.stringify([scope.host, scope.storeId, scope.locale, scope.currency,
  scope.catalogRevision, scope.contentRevision, scope.storeVersion]);
const sameScope = (left, right) => Boolean(left && right && scopeKey(left) === scopeKey(right));
const sameProduction = (before, after) => before?.id === after?.id && before?.homeSha256 === after?.homeSha256;
const commitMarker = (branch, markerSha256) => 'nodia-ecommerce-market-preview:v1:' + branch + ':' + markerSha256;

async function readJson(filename) {
  const contents = await fs.readFile(filename, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  return contents === null ? null : JSON.parse(contents);
}

async function writeReceipt(filename, data) {
  const temporary = filename + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(temporary, JSON.stringify(data, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    await fs.rename(temporary, filename);
  } finally {
    await fs.unlink(temporary).catch(() => {});
  }
}

async function packageInventory(directory) {
  const entry = await fs.lstat(directory);
  requireCd(entry.isDirectory() && !entry.isSymbolicLink() &&
    !(await fs.readdir(directory)).includes('.git'), 'market_pages_snapshot_directory_invalid');
  return inventory(directory, { source: true });
}

const packageDigest = files => hash(JSON.stringify(files.map(({ path, bytes, sha256 }) => [path, bytes, sha256])));
const isPublicPath = route => typeof route === 'string' && route.length <= 132 &&
  (catalogPath.test(route) || mediaPath.test(route));
const publicPath = file => '/' + file.path.replace(/\.html$/, '');
const publicPaths = files => files.map(publicPath).filter(isPublicPath);

function validWithdrawalPlan(release) {
  const { withdrawnRoutes, withdrawalTarget } = release;
  return Array.isArray(withdrawnRoutes) && withdrawnRoutes.length <= 2000 &&
    new Set(withdrawnRoutes).size === withdrawnRoutes.length && withdrawnRoutes.every(isPublicPath) &&
    (withdrawnRoutes.length ? withdrawnTarget.test(withdrawalTarget) : withdrawalTarget === null);
}

function validDeployment(deployment) {
  return deployment && uuid.test(deployment.id) && previewUrl.test(deployment.url);
}

function validScope(scope, host, storeId) {
  return scope?.host === host && scope.storeId === storeId && typeof scope.locale === 'string' &&
    typeof scope.currency === 'string' &&
    [scope.catalogRevision, scope.contentRevision, scope.storeVersion].every(value => typeof value === 'string' && revision.test(value));
}

async function verifyMarker(fetchPage, origin, markerSha256) {
  const response = await fetchPage(origin + '/' + markerFile, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (response.status !== 200 || !/\bnoindex\b/i.test(response.headers.get('x-robots-tag') ?? '')) {
    await response.body?.cancel();
    requireCd(false, 'market_pages_preview_marker_unavailable');
  }
  const digest = createHash('sha256');
  let bytes = 0;
  for await (const chunk of response.body ?? []) {
    bytes += chunk.byteLength;
    requireCd(bytes <= 16_384, 'market_pages_preview_marker_too_large');
    digest.update(chunk);
  }
  requireCd(bytes > 0 && digest.digest('hex') === markerSha256, 'market_pages_preview_marker_mismatch');
}

async function readPublicRoute(fetchPage, url) {
  const response = await fetchPage(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
  await response.body?.cancel();
  return response;
}

const isAbsent = response => response.status === 404 || response.status === 410;

async function verifyRetirement(fetchPage, origin, routes) {
  for (const route of routes) {
    requireCd(isAbsent(await readPublicRoute(fetchPage, origin + route)), 'market_pages_historical_url_still_open');
  }
}

async function verifyWithdrawals(fetchPage, origin, { withdrawnRoutes, withdrawalTarget }) {
  let redirected = false;
  for (const route of withdrawnRoutes) {
    const response = await readPublicRoute(fetchPage, origin + route);
    if (isAbsent(response)) continue;
    const location = response.headers.get('location');
    requireCd(response.status === 302 && location &&
      URL.parse(location, origin + route)?.href === origin + withdrawalTarget, 'market_pages_withdrawn_url_still_open');
    redirected = true;
  }
  if (redirected) {
    requireCd(isAbsent(await readPublicRoute(fetchPage, origin + withdrawalTarget)), 'market_pages_withdrawn_target_still_open');
  }
}

// One writer per delivery directory. The journal is saved before any request that can create a deployment.
export async function synchronizeMarketPagesPreview(
  { branch, storeId, sourceSha, directory },
  { snapshot, provider, fetchPage = fetch },
) {
  requireCd(previewBranches.has(branch) && uuid.test(storeId) && isSha(sourceSha), 'market_pages_preview_config_invalid');
  const host = branch + '.' + pagesRoot;
  requireCd(provider.alias === 'https://' + host, 'market_pages_preview_alias_invalid');
  const receiptFile = path.join(directory, 'receipt.json');
  const packages = path.join(directory, 'packages');
  const found = await readJson(receiptFile);
  let receipt = found ?? { version: 1, branch, storeId, sourceSha, status: 'pending',
    production: null, current: null, pending: null, retiring: [], retired: [] };
  const validRelease = (release, deployed) => release && validScope(release.scope, host, storeId) &&
    release.sourceSha === sourceSha && isHex(release.markerSha256) &&
    release.marker === commitMarker(branch, release.markerSha256) && packageName.test(release.packageName) &&
    isHex(release.treeSha256) && (!deployed || validDeployment(release.deployment)) &&
    (release.withdrawnRoutes === undefined ? release.withdrawalTarget === undefined : validWithdrawalPlan(release));
  requireCd(receipt.version === 1 && receipt.branch === branch && receipt.sourceSha === sourceSha && receipt.storeId === storeId &&
    (!receipt.current || validRelease(receipt.current, true)) &&
    Array.isArray(receipt.retiring) && receipt.retiring.every(release => validRelease(release, true)) &&
    Array.isArray(receipt.retired) && receipt.retired.every(release => validRelease(release, true)) &&
    (!receipt.pending || validRelease(receipt.pending, false) && typeof receipt.pending.submissionRequested === 'boolean') &&
    (!receipt.production || uuid.test(receipt.production.id) && isHex(receipt.production.homeSha256)),
  'market_pages_preview_receipt_invalid');

  async function save(patch) {
    const next = { ...receipt, ...patch };
    await fs.mkdir(directory, { recursive: true });
    await writeReceipt(receiptFile, next);
    receipt = next;
  }

  async function requireUnchangedProduction() {
    const observed = await provider.production();
    requireCd(uuid.test(observed?.id) && isHex(observed?.homeSha256) &&
      (!receipt.production || sameProduction(receipt.production, observed)), 'market_pages_production_baseline_changed');
    return observed;
  }

  async function retireSuperseded() {
    while (receipt.retiring.length) {
      const [previous, ...remaining] = receipt.retiring;
      const active = receipt.current;
      requireCd(active && active.deployment.id !== previous.deployment.id, 'market_pages_old_preview_not_superseded');
      await requireUnchangedProduction();
      await verifyMarker(fetchPage, provider.alias, active.markerSha256);
      await provider.revoke({
        deployment: previous.deployment,
        sourceSha: previous.sourceSha,
        marker: previous.marker,
        active: { ...active.deployment, sourceSha: active.sourceSha, marker: active.marker },
      });
      const changed = new Set([...(active.rendered ?? []), ...(active.withdrawnRoutes ?? [])]);
      const affected = (await recordedPaths(previous)).filter(route => changed.has(route));
      await verifyRetirement(fetchPage, previous.deployment.url, ['/', '/' + markerFile, ...affected]);
      await requireUnchangedProduction();
      await save({ retiring: remaining, retired: [...receipt.retired, previous] });
    }
  }

  async function verifyCurrent() {
    if (receipt.status === 'verified') return;
    const active = receipt.current;
    await verifyMarker(fetchPage, provider.alias, active.markerSha256);
    await verifyWithdrawals(fetchPage, provider.alias, active);
    await verifyWithdrawals(fetchPage, active.deployment.url, active);
    const withdrawn = new Set(active.withdrawnRoutes);
    if (withdrawn.size) {
      for (const previous of receipt.retired) {
        const affected = (await recordedPaths(previous)).filter(route => withdrawn.has(route));
        await verifyRetirement(fetchPage, previous.deployment.url, affected);
      }
    }
    const previouslyWithdrawn = new Set(receipt.retired.flatMap(release => release.withdrawnRoutes ?? []));
    if (previouslyWithdrawn.size) {
      for (const file of await recordedFiles(active)) {
        const route = publicPath(file);
        if (!previouslyWithdrawn.has(route)) continue;
        const observations = await Promise.all([provider.alias, active.deployment.url].map(origin =>
          observePagesRoute(origin, route, fetchPage, file.bytes)));
        requireCd(observations.every(result => result.status === 200 && result.noindex &&
          result.bytes === file.bytes && result.sha256 === file.sha256), 'market_pages_restored_url_not_current');
      }
    }
    await requireUnchangedProduction();
    await save({ status: 'verified' });
  }

  async function recordedFiles(release) {
    const files = await packageInventory(path.join(packages, release.packageName, 'site'));
    requireCd(packageDigest(files) === release.treeSha256, 'market_pages_preview_package_changed');
    return files;
  }

  async function recordedPaths(release) {
    return publicPaths(await recordedFiles(release));
  }

  async function recordedPublicRoutes() {
    const routes = new Set();
    for (const release of [receipt.current, ...receipt.retired].filter(Boolean)) {
      (await recordedPaths(release)).forEach(route => routes.add(route));
    }
    return [...routes];
  }

  await retireSuperseded();
  let scope = await snapshot.observe();
  requireCd(validScope(scope, host, storeId), 'market_pages_source_scope_invalid');
  if (receipt.pending && !receipt.pending.submissionRequested && !sameScope(receipt.pending.scope, scope)) {
    await save({ pending: null });
  }
  if (!receipt.pending && sameScope(receipt.current?.scope, scope)) {
    if (receipt.current.withdrawnRoutes === undefined) {
      const visible = new Set(await recordedPaths(receipt.current));
      const removed = (await recordedPublicRoutes()).some(route => !visible.has(route));
      if (!removed) {
        await save({ current: { ...receipt.current, withdrawnRoutes: [], withdrawalTarget: null } });
      } else if (receipt.status === 'verified') {
        await save({ status: 'retiring' });
      }
    }
    if (receipt.current.withdrawnRoutes !== undefined) {
      await verifyCurrent();
      return receipt;
    }
  }

  const production = await requireUnchangedProduction();
  if (!receipt.pending) {
    await fs.mkdir(packages, { recursive: true });
    const releaseDirectory = await fs.mkdtemp(path.join(packages, 'release-'));
    const site = path.join(releaseDirectory, 'site');
    const previousRoutes = await recordedPublicRoutes();
    const candidate = await snapshot.export({ scope, outputDirectory: site, previousRoutes });
    const files = await packageInventory(site);
    const visible = new Set(publicPaths(files));
    const removedRoutes = previousRoutes.filter(route => !visible.has(route)).sort();
    requireCd(sameScope(candidate.scope, scope) && candidate.directory === site &&
      isHex(candidate.markerSha256) && candidate.marker?.acceptsNewOrders === false && validWithdrawalPlan(candidate) &&
      JSON.stringify(candidate.withdrawnRoutes) === JSON.stringify(removedRoutes), 'market_pages_rendered_scope_invalid');
    await save({ status: 'pending', production, pending: {
      scope, sourceSha, packageName: path.basename(releaseDirectory), treeSha256: packageDigest(files),
      marker: commitMarker(branch, candidate.markerSha256), markerSha256: candidate.markerSha256,
      rendered: candidate.rendered, reused: candidate.reused, removed: candidate.removed, submissionRequested: false,
      withdrawnRoutes: candidate.withdrawnRoutes, withdrawalTarget: candidate.withdrawalTarget,
    } });
  }

  const pending = receipt.pending;
  const site = path.join(packages, pending.packageName, 'site');
  requireCd(packageDigest(await packageInventory(site)) === pending.treeSha256, 'market_pages_preview_package_changed');
  let deployment = await provider.find({ sourceSha, marker: pending.marker });
  if (deployment) requireCd(pending.submissionRequested, 'market_pages_preview_preexisting_deployment');
  else {
    requireCd(!pending.submissionRequested, 'market_pages_preview_pending_reconciliation');
    scope = await snapshot.observe();
    requireCd(sameScope(scope, pending.scope), 'market_pages_snapshot_superseded_before_upload');
    await requireUnchangedProduction();
    deployment = await provider.publish({
      directory: site, sourceSha, marker: pending.marker,
      beforeUpload: () => save({ pending: { ...pending, submissionRequested: true } }),
    });
    requireCd(deployment && receipt.pending.submissionRequested, 'market_pages_preview_pending_reconciliation');
  }

  requireCd(validDeployment(deployment) && deployment.id !== production.id &&
    deployment.id !== receipt.current?.deployment.id, 'market_pages_preview_deployment_mismatch');
  await verifyMarker(fetchPage, deployment.url, pending.markerSha256);
  await verifyMarker(fetchPage, provider.alias, pending.markerSha256);
  await requireUnchangedProduction();
  const { submissionRequested, ...published } = pending;
  const retiring = receipt.current ? [...receipt.retiring, receipt.current] : receipt.retiring;
  await save({ status: 'retiring', current: { ...published, deployment }, pending: null, retiring });
  await retireSuperseded();

  scope = await snapshot.observe();
  requireCd(validScope(scope, host, storeId), 'market_pages_source_scope_invalid');
  if (sameScope(receipt.current.scope, scope) && receipt.current.withdrawnRoutes !== undefined) await verifyCurrent();
  return receipt;
}

async function run() {
  const [configFile, stateDirectory, intervalText = '5000', extra] = process.argv.slice(2);
  const milliseconds = Number(intervalText);
  const configuration = configFile && await readJson(configFile);
  requireCd(stateDirectory && !extra && Number.isSafeInteger(milliseconds) && milliseconds >= 1000 &&
    configuration && isSha(configuration.sourceSha) && Array.isArray(configuration.shops) &&
    configuration.shops.length > 0 && configuration.shops.length <= previewBranches.size &&
    new Set(configuration.shops.map(shop => shop.branch)).size === configuration.shops.length &&
    new Set(configuration.shops.map(shop => shop.storeId)).size === configuration.shops.length &&
    configuration.shops.every(shop => previewBranches.has(shop.branch) && typeof shop.storeId === 'string' && uuid.test(shop.storeId)),
  'market_pages_preview_command_invalid');
  const serverOrigin = process.env.NODIA_STOREFRONT_SERVER_ORIGIN;
  const rendererKey = process.env.NODIA_STOREFRONT_INTERNAL_TOKEN;
  const origin = serverOrigin ? new URL(serverOrigin) : null;
  requireCd(origin?.protocol === 'http:' && ['127.0.0.1', '[::1]', 'localhost'].includes(origin.hostname) &&
    origin.pathname === '/' && !origin.username && !origin.password && !origin.search && !origin.hash &&
    isHex(rendererKey), 'market_pages_disposable_origin_required');

  const { createMarketPagesSnapshot } = await import('../../nodia-ecommerce/runtime/market-pages-snapshot.mjs');
  const { createMarketPagesProvider } = await import('./ecommerce-market-pages-provider.mjs');
  const root = path.resolve(stateDirectory);
  await fs.mkdir(root, { recursive: true });
  const lockFile = path.join(root, 'runner.lock');
  const stopFile = path.join(root, 'stop.requested');
  const lock = await fs.open(lockFile, 'wx', 0o600);
  const stop = new AbortController();
  const abort = () => stop.abort();
  process.once('SIGINT', abort);
  process.once('SIGTERM', abort);
  try {
    await lock.writeFile(String(process.pid) + '\n');
    const shops = configuration.shops.map(({ branch, storeId }) => {
      const directory = path.join(root, branch);
      return {
        options: { branch, storeId, sourceSha: configuration.sourceSha, directory },
        services: {
          provider: createMarketPagesProvider({ branch }),
          snapshot: createMarketPagesSnapshot({ host: branch + '.' + pagesRoot, storeId, serverOrigin, rendererKey,
            cacheDirectory: path.join(directory, 'cache'), sourceSha: configuration.sourceSha }),
        },
      };
    });
    const lastReport = new Map();
    const stopRequested = () => fs.access(stopFile).then(() => true, error => {
      if (error.code === 'ENOENT') return false;
      throw error;
    });
    while (!stop.signal.aborted && !await stopRequested()) {
      for (const { options, services } of shops) {
        if (stop.signal.aborted || await stopRequested()) break;
        let result;
        try {
          const receipt = await synchronizeMarketPagesPreview(options, services);
          result = { status: receipt.status, branch: options.branch, revision: receipt.current?.scope.catalogRevision,
            preview: receipt.current?.deployment.url, retired: receipt.retired.length };
        } catch (error) {
          result = { ...safeFailure(error), branch: options.branch };
        }
        const line = JSON.stringify(result);
        if (lastReport.get(options.branch) !== line) {
          console.log(line);
          lastReport.set(options.branch, line);
        }
      }
      await delay(milliseconds, undefined, { signal: stop.signal }).catch(error => {
        if (error.name !== 'AbortError') throw error;
      });
    }
  } finally {
    process.removeListener('SIGINT', abort);
    process.removeListener('SIGTERM', abort);
    await lock.close();
    await fs.unlink(lockFile);
    await fs.unlink(stopFile).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await run();
  } catch (error) {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  }
}
