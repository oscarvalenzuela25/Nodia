import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { stablePagesHost } from '../../nodia-ecommerce/runtime/pages-hosts.mjs';
import { inventory } from '../production/package-backend-release.mjs';
import { forbiddenPackagePath } from './artifact-release.mjs';
import { CdRejected, isHex, isSha, requireCd } from './cd-github.mjs';
import { assetTools } from './cd-pages.mjs';
import { pagesProject } from './ecommerce-pages-artifact.mjs';
import { cloudflareCredentials, deployment, readProject, stableSnapshot } from './ecommerce-pages-preview.mjs';

const productionBranch = 'piloto';
const markerPrefix = 'nodia-ecommerce-stable:v1:';
const responseLimit = 2 * 1024 * 1024;
const assetLimit = 25 * 1024 * 1024;
const batchLimit = 40 * 1024 * 1024;
const unsupportedPaths = new Set(['functions', '_worker.bundle', 'wrangler.toml', 'wrangler.json', 'wrangler.jsonc']);
const specialFiles = new Set(['_headers', '_redirects']);
const functionsFiles = new Map([['_worker.js', 'application/javascript'], ['_routes.json', 'application/json']]);
const submitUnknown = 'ecommerce_stable_pages_submission_outcome_unknown';
const notReady = 'ecommerce_stable_pages_deployment_not_canonical';
const readFailed = 'ecommerce_stable_pages_read_failed';

function hasStableMarker(marker) {
  return typeof marker === 'string' && marker.startsWith(markerPrefix) && isHex(marker.slice(markerPrefix.length));
}

function validateIdentity(identity) {
  const { sourceSha, marker, functions } = identity ?? {};
  requireCd(isSha(sourceSha) && hasStableMarker(marker), 'ecommerce_stable_pages_identity_invalid');
  requireCd(functions === undefined || isHex(functions?.workerSha256) && isHex(functions?.routesSha256),
    'ecommerce_stable_pages_functions_seal_invalid');
}

function sameBaseline(left, right) {
  return left.id === right.id && left.url === right.url && left.homeSha256 === right.homeSha256;
}

async function apiPayload(response) {
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body ?? []) {
    length += chunk.byteLength;
    requireCd(length <= responseLimit, 'ecommerce_stable_pages_response_too_large');
    chunks.push(Buffer.from(chunk));
  }
  if (length === 0 && [204, 205].includes(response.status)) return null;
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function validateRoutesFile(bytes) {
  let routes;
  try { routes = JSON.parse(bytes.toString('utf8')); }
  catch { throw new CdRejected('ecommerce_stable_pages_functions_routes_invalid'); }
  requireCd(routes?.version === 1 && Array.isArray(routes.include) && routes.include.length > 0 &&
    Array.isArray(routes.exclude) && routes.include.length + routes.exclude.length <= 100 &&
    [...routes.include, ...routes.exclude].every(rule => typeof rule === 'string' && rule.startsWith('/') &&
      rule.length <= 100 && !/[\x00-\x1f\x7f]/.test(rule)), 'ecommerce_stable_pages_functions_routes_invalid');
}

async function deploymentPackage(directory, tools, functions, expectedTreeSha256) {
  requireCd(typeof directory === 'string' && directory.length > 0, 'ecommerce_stable_pages_directory_invalid');
  const entry = fs.lstatSync(directory);
  requireCd(entry.isDirectory() && !entry.isSymbolicLink(), 'ecommerce_stable_pages_directory_invalid');
  const files = inventory(directory, { source: true }).map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 }));
  requireCd(createHash('sha256').update(JSON.stringify(files)).digest('hex') === expectedTreeSha256,
    'ecommerce_stable_pages_package_tree_changed');
  requireCd(files.length > 0 && files.length <= 20_000 && files.some(file => file.path === 'index.html'),
    'ecommerce_stable_pages_file_count_invalid');
  for (const file of files) {
    const parts = file.path.split('/');
    requireCd(!parts.some(part => unsupportedPaths.has(part.toLowerCase())) &&
      (!parts.some(part => functionsFiles.has(part.toLowerCase())) || functions && functionsFiles.has(file.path)),
    'ecommerce_stable_pages_functions_not_supported');
    requireCd(!forbiddenPackagePath(file.path) && file.bytes <= assetLimit &&
      (!parts.some(part => specialFiles.has(part)) || specialFiles.has(file.path)), 'ecommerce_stable_pages_asset_invalid');
  }
  if (functions) {
    const worker = files.find(file => file.path === '_worker.js');
    const routes = files.find(file => file.path === '_routes.json');
    requireCd(worker?.sha256 === functions.workerSha256 && worker.bytes > 0 &&
      routes?.sha256 === functions.routesSha256 && routes.bytes > 0, 'ecommerce_stable_pages_functions_seal_mismatch');
  }
  tools ??= await assetTools();
  const manifest = Object.create(null);
  const assets = new Map();
  const special = new Map();
  for (const file of files) {
    const filename = path.join(directory, file.path);
    const bytes = readAsset(filename, file.sha256);
    if (specialFiles.has(file.path) || functionsFiles.has(file.path)) {
      if (file.path === '_routes.json') validateRoutesFile(bytes);
      // Pages accepts the sealed single-module Worker and its routes as multipart fields.
      special.set(file.path, new Blob([bytes], { type: functionsFiles.get(file.path) ?? '' }));
      continue;
    }
    const hash = tools.hash(bytes, file.path);
    requireCd(typeof hash === 'string' && /^[a-f0-9]{32}$/.test(hash), 'ecommerce_stable_pages_asset_hash_invalid');
    manifest['/' + file.path] = hash;
    if (!assets.has(hash)) assets.set(hash, { filename, digest: file.sha256, contentType: tools.contentType(file.path) });
  }
  return { manifest, assets, special };
}

function readAsset(filename, expectedDigest) {
  const bytes = fs.readFileSync(filename);
  requireCd(createHash('sha256').update(bytes).digest('hex') === expectedDigest, 'ecommerce_stable_pages_asset_changed');
  return bytes;
}

export function createStablePagesProvider({
  environment = process.env, request = fetch, tools, wait = sleep,
} = {}) {
  const credentials = cloudflareCredentials(environment);
  requireCd(credentials, 'ecommerce_stable_pages_credentials_required');
  const projectPath = '/accounts/' + credentials.account + '/pages/projects/' + pagesProject;

  async function api(resource, {
    method = 'GET', body, jwt, acknowledgement = false, deploymentSubmit = false,
  } = {}) {
    const headers = { Authorization: 'Bearer ' + (jwt ?? credentials.token), Accept: 'application/json' };
    let payload = body;
    if (body !== undefined && !(body instanceof FormData)) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }
    const failure = deploymentSubmit ? submitUnknown :
      method === 'GET' ? readFailed : 'ecommerce_stable_pages_asset_request_failed';
    try {
      const response = await request('https://api.cloudflare.com/client/v4' + resource, {
        method, headers, body: payload, redirect: 'error', signal: AbortSignal.timeout(method === 'GET' ? 20_000 : 120_000),
      });
      requireCd(response.ok, failure);
      const data = await apiPayload(response);
      if (acknowledgement && data === null) return null;
      requireCd(data?.success === true && (!Object.hasOwn(data, 'errors') || Array.isArray(data.errors) && data.errors.length === 0) &&
        (acknowledgement || Object.hasOwn(data, 'result')), failure);
      return data.result;
    } catch {
      throw new CdRejected(failure);
    }
  }

  function checkedDeployment(record, { sourceSha, marker }) {
    const trigger = record?.deployment_trigger?.metadata;
    requireCd(record?.project_name === pagesProject && record.environment === 'production' &&
      trigger?.branch === productionBranch && trigger.commit_hash === sourceSha && trigger.commit_message === marker &&
      typeof record.latest_stage?.name === 'string' && typeof record.latest_stage?.status === 'string',
    'ecommerce_stable_pages_deployment_identity_mismatch');
    return deployment(record.id, record.url);
  }

  async function* productionHistory() {
    const pageSize = 25;
    const pageLimit = 80;
    for (let page = 1; page <= pageLimit; page++) {
      const rows = await api(projectPath + '/deployments?env=production&per_page=' + pageSize + '&page=' + page);
      requireCd(Array.isArray(rows) && rows.length <= pageSize, 'ecommerce_stable_pages_deployment_history_invalid');
      yield* rows;
      if (rows.length < pageSize) return;
      requireCd(page < pageLimit, 'ecommerce_stable_pages_deployment_history_incomplete');
    }
  }

  async function readAttempt(identity) {
    const matches = [];
    for await (const record of productionHistory()) {
      if (record?.deployment_trigger?.metadata?.commit_message === identity.marker) matches.push(record);
    }
    requireCd(matches.length <= 1, 'ecommerce_stable_pages_deployment_identity_ambiguous');
    return matches[0] ?? null;
  }

  async function ownedHistory() {
    await readProject(credentials, request);
    const releases = new Map();
    for await (const record of productionHistory()) {
      const trigger = record?.deployment_trigger?.metadata;
      if (record?.environment !== 'production' || trigger?.branch !== productionBranch ||
        !hasStableMarker(trigger.commit_message) || record.latest_stage?.name !== 'deploy' ||
        record.latest_stage.status !== 'success') continue;
      const identity = { sourceSha: trigger.commit_hash, marker: trigger.commit_message };
      validateIdentity(identity);
      const reference = checkedDeployment(record, identity);
      requireCd(!releases.has(reference.id) || releases.get(reference.id).url === reference.url,
        'ecommerce_stable_pages_deployment_history_invalid');
      releases.set(reference.id, reference);
    }
    return [...releases.values()];
  }

  async function baseline() {
    const current = await readProject(credentials, request);
    const snapshot = await stableSnapshot({ production: async () => current }, request, 'https://' + stablePagesHost);
    return { ...current, homeSha256: snapshot.home_sha256 };
  }

  async function runtimeConfiguration(expectedOrigin) {
    const project = await api(projectPath);
    requireCd(project?.name === pagesProject && project.production_branch === productionBranch,
      'ecommerce_stable_pages_project_configuration_mismatch');
    const configuration = project.deployment_configs?.production;
    const date = configuration?.compatibility_date ?? null;
    const flags = configuration?.compatibility_flags ?? [];
    const origin = configuration?.env_vars?.NODIA_STOREFRONT_SERVER_ORIGIN;
    const key = configuration?.env_vars?.NODIA_STOREFRONT_INTERNAL_TOKEN;
    const endpoint = typeof origin?.value === 'string' ? URL.parse(origin.value) : null;
    return {
      compatibilityDate: date,
      workerCompatible: typeof date === 'string' && date >= '2026-08-04' && Array.isArray(flags) &&
        !flags.some(flag => ['no_nodejs_compat', 'no_nodejs_compat_v2', 'nodejs_compat_do_not_populate_process_env'].includes(flag)),
      originConfigured: origin?.type === 'plain_text' && endpoint?.protocol === 'https:' &&
        endpoint.hostname.includes('.') && !isIP(endpoint.hostname.replace(/^\[|\]$/g, '')) &&
        endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash &&
        (!expectedOrigin || origin.value === expectedOrigin),
      rendererKeyConfigured: key?.type === 'secret_text',
    };
  }

  async function find(identity) {
    validateIdentity(identity);
    const record = await readAttempt(identity);
    const current = await readProject(credentials, request);
    if (!record) return null;
    const reference = checkedDeployment(record, identity);
    requireCd(!['failure', 'canceled'].includes(record.latest_stage.status), 'ecommerce_stable_pages_deployment_failed');
    requireCd(record.latest_stage.name === 'deploy' && record.latest_stage.status === 'success' &&
      current.id === reference.id && current.url === reference.url, notReady);
    requireCd(!identity.functions || record.uses_functions === true, 'ecommerce_stable_pages_functions_unconfirmed');
    return reference;
  }

  async function stageAssets(content) {
    const token = (await api(projectPath + '/upload-token'))?.jwt;
    requireCd(typeof token === 'string' && token && !/\s/.test(token), 'ecommerce_stable_pages_upload_token_invalid');
    const hashes = [...content.assets.keys()];
    const missing = await api('/pages/assets/check-missing', { method: 'POST', jwt: token, body: { hashes } });
    requireCd(Array.isArray(missing) && new Set(missing).size === missing.length &&
      missing.every(hash => content.assets.has(hash)), 'ecommerce_stable_pages_missing_hashes_invalid');
    let batch = [];
    let bytes = 0;
    async function flush() {
      if (!batch.length) return;
      await api('/pages/assets/upload', { method: 'POST', jwt: token, body: batch, acknowledgement: true });
      batch = [];
      bytes = 0;
    }
    for (const hash of missing) {
      const { filename, digest, contentType } = content.assets.get(hash);
      const value = readAsset(filename, digest).toString('base64');
      if (batch.length && (bytes + value.length > batchLimit || batch.length >= 1000)) await flush();
      batch.push({ key: hash, value, metadata: { contentType }, base64: true });
      bytes += value.length;
    }
    await flush();
    await api('/pages/assets/upsert-hashes', { method: 'POST', jwt: token, body: { hashes }, acknowledgement: true });
  }

  async function publish({ directory, sourceSha, marker, beforeUpload, expectedBaseline, expectedTreeSha256, functions }) {
    const identity = { sourceSha, marker, functions };
    validateIdentity(identity);
    requireCd(typeof beforeUpload === 'function' && isHex(expectedBaseline?.homeSha256),
      'ecommerce_stable_pages_submission_guard_required');
    const original = deployment(expectedBaseline.id, expectedBaseline.url);
    requireCd(original.url === expectedBaseline.url, 'ecommerce_stable_pages_baseline_identity_invalid');
    requireCd(isHex(expectedTreeSha256), 'ecommerce_stable_pages_package_seal_required');
    const content = await deploymentPackage(directory, tools, functions, expectedTreeSha256);
    async function assertMaySubmit() {
      requireCd(sameBaseline(expectedBaseline, await baseline()), 'ecommerce_stable_pages_baseline_changed');
      requireCd(!await readAttempt(identity), 'ecommerce_stable_pages_existing_attempt_requires_reconciliation');
    }
    await assertMaySubmit();
    await stageAssets(content);
    const form = new FormData();
    form.set('manifest', JSON.stringify(content.manifest));
    form.set('branch', productionBranch);
    form.set('commit_hash', sourceSha);
    form.set('commit_message', marker);
    form.set('commit_dirty', 'false');
    for (const [name, file] of content.special) form.set(name, file, name);
    await assertMaySubmit();
    await beforeUpload();

    let submitted;
    try {
      const result = await api(projectPath + '/deployments', { method: 'POST', body: form, deploymentSubmit: true });
      submitted = checkedDeployment(result, identity);
    } catch (error) {
      if (!(error instanceof CdRejected) || error.message !== submitUnknown) throw error;
      // Reconcile an uncertain response using only GET. The journal already owns this attempt.
    }
    for (let attempt = 0; attempt < 12; attempt++) {
      if (attempt > 0) await wait(2_500);
      let observed;
      try {
        observed = await find(identity);
      } catch (error) {
        if (!(error instanceof CdRejected) || ![readFailed, notReady, 'ecommerce_pages_project_lookup_failed'].includes(error.message)) throw error;
      }
      if (observed) {
        requireCd(!submitted || submitted.id === observed.id && submitted.url === observed.url,
          'ecommerce_stable_pages_deployment_receipt_mismatch');
        return observed;
      }
    }
    return null;
  }

  return { baseline, runtimeConfiguration, find, ownedHistory, publish };
}
