import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory } from '../production/package-backend-release.mjs';
import { isHex, isSha, requireCd, safeFailure } from './cd-github.mjs';
import { pagesProjectHost, stablePagesHost as stableHost } from '../../nodia-ecommerce/runtime/pages-hosts.mjs';
import { observePagesRoute } from './ecommerce-pages-preview.mjs';

export { stableHost };
const storefront = '/api/v1/ecommerce/storefront';
const markerFile = 'ecommerce-market-revision.json';
const stableOrigin = 'https://' + stableHost;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const productId = /^[1-9][0-9]{0,19}$/;
const listingPath = /^\/productos\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const documentRoute = /^\/(?:productos|categorias|colecciones|paginas)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaRoute = /(?:src|href|content)="(?:https:\/\/[^/"\s]+)?(\/media\/[a-f0-9-]{36}\/[a-f0-9]{64})"/g;
const previousMediaRoute = /^\/media\/[a-f0-9-]{36}\/[a-f0-9]{64}$/;
const withdrawalTarget = /^\/__ecommerce-withdrawn\/[a-f0-9]{16}$/;
const deploymentOrigin = /^https:\/\/[a-f0-9]{8}\.nodia-ecommerce-pilot\.pages\.dev$/;
const sha256 = value => createHash('sha256').update(value).digest('hex');
const sameEpoch = (left, right) => ['host', 'storeId', 'locale', 'currency', 'catalogRevision', 'contentRevision', 'storeVersion']
  .every(field => left[field] === right[field]);
const safeId = value => typeof value === 'string' && uuid.test(value);
const sameBaseline = (left, right) => left.id === right.id && left.url === right.url && left.homeSha256 === right.homeSha256;

async function readBody(url, limit, options, request = fetch) {
  const response = await request(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (response.status !== 200) await response.body?.cancel();
  requireCd(response.status === 200, 'market_pages_stable_read_failed');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    requireCd(size <= limit, 'market_pages_stable_read_too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size).toString('utf8');
}

const inventoryFiles = site => inventory(site, { source: true }).map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 }));
const treeDigest = files => sha256(JSON.stringify(files));
const approvalDigest = approval => sha256(JSON.stringify([
  approval.host, approval.sourceSha, approval.businessId, approval.storeId, [...approval.skuProductIds].sort(),
]));

function buildApprovedSource(sourceSha) {
  const cwd = fileURLToPath(new URL('../../nodia-ecommerce/', import.meta.url));
  const git = args => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  requireCd(git(['rev-parse', 'HEAD']) === sourceSha &&
    git(['status', '--porcelain', '--untracked-files=normal', '--', '.']) === '', 'market_pages_stable_source_checkout_not_exact');
  const command = path.join(cwd, 'node_modules', '@react-router', 'dev', 'bin.cjs');
  const keep = ['PATH', 'Path', 'SystemRoot', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TMP', 'TEMP', 'TMPDIR'];
  const env = Object.fromEntries(keep.filter(key => process.env[key]).map(key => [key, process.env[key]]));
  try {
    execFileSync(process.execPath, [command, 'build'], { cwd, env, stdio: 'pipe', timeout: 180_000, windowsHide: true });
  } catch {
    requireCd(false, 'market_pages_stable_build_failed');
  }
  requireCd(git(['rev-parse', 'HEAD']) === sourceSha &&
    git(['status', '--porcelain', '--untracked-files=normal', '--', '.']) === '', 'market_pages_stable_source_checkout_not_exact');
}

function approvedScope(approval) {
  requireCd(approval?.host === stableHost && safeId(approval.businessId) && safeId(approval.storeId) &&
    isSha(approval.sourceSha) && Array.isArray(approval.skuProductIds) && approval.skuProductIds.length > 0 &&
    approval.skuProductIds.every(id => typeof id === 'string' && productId.test(id)) &&
    new Set(approval.skuProductIds).size === approval.skuProductIds.length, 'market_pages_stable_approval_required');
  return approval;
}

export function createStableCatalogReader({ serverOrigin, rendererKey, adminToken, request = fetch }) {
  const origin = URL.parse(serverOrigin);
  requireCd(origin && ((origin.protocol === 'https:') ||
    (origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname))) &&
    origin.pathname === '/' && !origin.username && !origin.password && !origin.search && !origin.hash &&
    isHex(rendererKey) && typeof adminToken === 'string' && adminToken && !/\s/.test(adminToken),
  'market_pages_stable_read_credentials_required');
  const renderer = { 'X-Nodia-Storefront-Host': stableHost, 'X-Nodia-Storefront-Key': rendererKey,
    'X-Nodia-Storefront-Composition': '2' };
  const operator = { Authorization: 'Bearer ' + adminToken };

  async function read(route, headers, limit = 512 * 1024) {
    return JSON.parse(await readBody(origin.origin + route, limit, { headers }, request));
  }

  return async function proveCatalog(approval, scope) {
    const { businessId, storeId, skuProductIds } = approvedScope(approval);
    requireCd(scope?.host === stableHost && scope.storeId === storeId, 'market_pages_stable_store_mismatch');
    const urls = await read(storefront + '/catalog/urls', renderer, 12 * 1024 * 1024);
    requireCd(urls?.catalogRevision === scope.catalogRevision && Array.isArray(urls.items), 'market_pages_stable_catalog_revision_changed');
    const listings = urls.items.filter(item => typeof item?.path === 'string' && listingPath.test(item.path));
    requireCd(listings.length > 0 && listings.length <= 510 &&
      new Set(listings.map(item => item.path)).size === listings.length, 'market_pages_stable_listing_count_invalid');

    const visible = new Set();
    for (const { path: route } of listings) {
      const slug = route.slice('/productos/'.length);
      const publicListing = await read(storefront + '/listings/' + slug, renderer);
      requireCd(publicListing?.catalogRevision === scope.catalogRevision && publicListing.slug === slug &&
        safeId(publicListing.id) && Array.isArray(publicListing.variants) && publicListing.variants.length > 0,
      'market_pages_stable_public_listing_changed');
      const detailRoute = '/api/v1/ecommerce/stores/' + storeId + '/listings/' + publicListing.id;
      const query = '?businessId=' + businessId;
      const [privateListing, editorial] = await Promise.all([
        read(detailRoute + query, operator), read(detailRoute + '/publications' + query, operator),
      ]);
      requireCd(privateListing?.businessId === businessId && privateListing.storeId === storeId &&
        privateListing.id === publicListing.id && privateListing.slug === slug && Array.isArray(privateListing.variants) &&
        editorial?.businessId === businessId && editorial.storeId === storeId && editorial.listingId === publicListing.id &&
        editorial.current?.slug === slug && editorial.current.listingVersion === privateListing.version,
      'market_pages_stable_publication_changed');
      const byVariant = new Map(privateListing.variants.map(variant => [variant.id, variant.productId]));
      for (const variant of publicListing.variants) {
        const sku = byVariant.get(variant.variantId);
        requireCd(typeof sku === 'string' && productId.test(sku) && !visible.has(sku), 'market_pages_stable_sku_identity_invalid');
        visible.add(sku);
      }
    }
    requireCd(visible.size === skuProductIds.length && skuProductIds.every(id => visible.has(id)),
      'market_pages_stable_catalog_not_approved');
    return listings.map(item => item.path).sort();
  };
}

async function readPreviousRoutes(baseline, request = fetch) {
  requireCd(deploymentOrigin.test(baseline.url), 'market_pages_stable_baseline_url_invalid');
  const sitemap = await readBody(baseline.url + '/sitemap.xml', 2 * 1024 * 1024, {}, request);
  const routes = new Set();
  let locations = 0;
  for (const [, location] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const origin = [stableOrigin, 'https://' + pagesProjectHost].find(host => location.startsWith(host + '/'));
    requireCd(origin, 'market_pages_stable_baseline_sitemap_invalid');
    locations++;
    const route = location.slice(origin.length);
    if (route.length <= 132 && documentRoute.test(route)) routes.add(route);
  }
  requireCd(locations > 0 && locations <= 512, 'market_pages_stable_baseline_sitemap_invalid');
  const previous = new Set(routes);
  for (const route of routes) {
    const html = await readBody(baseline.url + route, 512 * 1024, {}, request);
    for (const [, media] of html.matchAll(mediaRoute)) previous.add(media);
  }
  return [...previous];
}

export async function stageStablePages({ approval, directory }, { provider, snapshot, proveCatalog, previousRoutes = async () => [] }) {
  approvedScope(approval);
  const site = path.join(path.resolve(directory), 'site');
  await fs.mkdir(path.resolve(directory));
  const baseline = await provider.baseline();
  const scope = await snapshot.observe();
  const approvedRoutes = await proveCatalog(approval, scope);
  const candidate = await snapshot.export({ scope, outputDirectory: site, previousRoutes: await previousRoutes(baseline) });
  requireCd(candidate.directory === site && sameEpoch(candidate.scope, scope) &&
    candidate.marker?.host === stableHost && candidate.marker.sourceSha === approval.sourceSha &&
    candidate.marker.acceptsNewOrders === false && isHex(candidate.markerSha256), 'market_pages_stable_candidate_invalid');
  const publicRoutes = candidate.files.map(file => '/' + file.path.replace(/\.html$/, '')).filter(route => listingPath.test(route)).sort();
  requireCd(JSON.stringify(publicRoutes) === JSON.stringify(approvedRoutes), 'market_pages_stable_candidate_catalog_changed');
  const files = inventoryFiles(site);
  requireCd(files.find(file => file.path === markerFile)?.sha256 === candidate.markerSha256 &&
    files.every(file => !/^(?:carrito|checkout)(?:\/|\.|$)/.test(file.path)), 'market_pages_stable_package_invalid');
  requireCd(sameEpoch(scope, await snapshot.observe()), 'market_pages_stable_catalog_revision_changed');
  requireCd(sameBaseline(baseline, await provider.baseline()), 'market_pages_stable_baseline_changed');
  const receipt = { schemaVersion: 1, status: 'prepared', host: stableHost, scope, sourceSha: approval.sourceSha,
    baseline, acceptsNewOrders: false, fileCount: files.length, treeSha256: treeDigest(files), approvalSha256: approvalDigest(approval),
    markerSha256: candidate.markerSha256, functions: candidate.functions ?? null,
    withdrawnRoutes: candidate.withdrawnRoutes, withdrawalTarget: candidate.withdrawalTarget };
  await fs.writeFile(path.join(directory, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  return receipt;
}

async function readRoute(request, origin, route) {
  const response = await request(origin + route, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
  await response.body?.cancel();
  return response;
}

function publicFileRoute(filename) {
  if (filename === 'index.html') return '/';
  if (filename === markerFile || filename === 'productos.html' || filename === 'sitemap.xml') {
    return '/' + filename.replace(/\.html$/, '');
  }
  const route = '/' + filename.replace(/\.html$/, '');
  if ((filename.endsWith('.html') && documentRoute.test(route)) || previousMediaRoute.test(route)) return route;
  return null;
}

async function dynamicProbes(site, files) {
  const queryLinks = /href="(\/(?:productos(?:\/[a-z0-9-]+)?|(?:categorias|colecciones)\/[a-z0-9-]+)\?(?:page=[0-9]+|variante=[a-f0-9-]+))"/g;
  const found = new Map();
  for (const file of files) {
    const route = publicFileRoute(file.path);
    if (route !== '/productos' && !/\/(?:productos|categorias|colecciones)\/[a-z0-9-]+$/.test(route ?? '')) continue;
    const html = await fs.readFile(path.join(site, file.path), 'utf8');
    for (const [, target] of html.matchAll(queryLinks)) {
      const kind = target.includes('?page=') ? 'page' : 'variant';
      if (!found.has(kind)) found.set(kind, target);
    }
  }
  const first = files.map(file => publicFileRoute(file.path)).find(route => route && listingPath.test(route));
  const search = '/buscar?q=' + encodeURIComponent(first.slice('/productos/'.length).replaceAll('-', ' ').padEnd(2, 's'));
  return [search, ...found.values()];
}

async function verifyPromotion(request, receipt, deployment, files, site, provider) {
  const marker = files.find(file => file.path === markerFile);
  const home = files.find(file => file.path === 'index.html');
  requireCd(marker && home && deploymentOrigin.test(deployment.url), 'market_pages_stable_smoke_files_missing');
  for (const origin of [stableOrigin, deployment.url]) {
    for (const file of files) {
      const route = publicFileRoute(file.path);
      if (!route) continue;
      const seen = await observePagesRoute(origin, route, request, file.bytes);
      requireCd(seen.status === 200 && seen.bytes === file.bytes && seen.sha256 === file.sha256 &&
        (route !== '/' || origin !== stableOrigin || !seen.noindex), 'market_pages_stable_public_bytes_unconfirmed');
    }
    for (const route of ['/carrito', '/checkout']) {
      const response = await readRoute(request, origin, route);
      requireCd(response.status === 404, 'market_pages_stable_purchase_route_open');
    }
    for (const route of receipt.withdrawnRoutes ?? []) {
      const response = await readRoute(request, origin, route);
      if ([404, 410].includes(response.status)) continue;
      const target = URL.parse(response.headers.get('location') ?? '', origin + route);
      requireCd(response.status === 302 && receipt.withdrawalTarget &&
        target?.href === origin + receipt.withdrawalTarget &&
        [404, 410].includes((await readRoute(request, origin, receipt.withdrawalTarget)).status),
      'market_pages_stable_withdrawn_url_still_open');
    }
  }
  for (const route of await dynamicProbes(site, files)) {
    const response = await readRoute(request, stableOrigin, route);
    const search = route.startsWith('/buscar?');
    requireCd(response.status === 200 && (!search || /\bnoindex\b/i.test(response.headers.get('x-robots-tag') ?? '')),
      'market_pages_stable_dynamic_smoke_unavailable');
  }
  if (receipt.withdrawnRoutes.length) {
    for (const historical of await provider.ownedHistory()) {
      if (historical.id === deployment.id) continue;
      requireCd(deploymentOrigin.test(historical.url), 'market_pages_stable_historical_origin_invalid');
      for (const route of receipt.withdrawnRoutes) {
        const response = await readRoute(request, historical.url, route);
        requireCd([404, 410].includes(response.status), 'market_pages_stable_historical_url_still_open');
      }
    }
  }
}

export async function promoteStablePages({ approval, directory }, { provider, snapshot, proveCatalog, request = fetch }) {
  approvedScope(approval);
  const site = path.join(path.resolve(directory), 'site');
  const receiptPath = path.join(path.resolve(directory), 'receipt.json');
  const lockPath = path.join(os.tmpdir(), stableHost + '.promotion.lock');
  const lock = await fs.open(lockPath, 'wx', 0o600).catch(error => {
    if (error.code === 'EEXIST') requireCd(false, 'market_pages_stable_promotion_in_progress');
    throw error;
  });
  async function persist(receipt) {
    const pendingPath = receiptPath + '.next';
    await fs.writeFile(pendingPath, JSON.stringify(receipt, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    try {
      await fs.rename(pendingPath, receiptPath);
    } finally {
      await fs.unlink(pendingPath).catch(() => {});
    }
  }
  try {
    let receipt = JSON.parse(await fs.readFile(receiptPath, 'utf8'));
    requireCd(receipt?.schemaVersion === 1 && ['prepared', 'submission_requested', 'verified'].includes(receipt.status) &&
      receipt.host === stableHost && receipt.sourceSha === approval.sourceSha && receipt.scope?.storeId === approval.storeId &&
      receipt.approvalSha256 === approvalDigest(approval) && receipt.acceptsNewOrders === false &&
      isHex(receipt.treeSha256) && isHex(receipt.markerSha256) && Array.isArray(receipt.withdrawnRoutes) &&
      receipt.withdrawnRoutes.every(route => typeof route === 'string' && (documentRoute.test(route) || previousMediaRoute.test(route))) &&
      (receipt.withdrawnRoutes.length ? withdrawalTarget.test(receipt.withdrawalTarget) : receipt.withdrawalTarget === null),
    'market_pages_stable_receipt_invalid');
    const files = inventoryFiles(site);
    requireCd(treeDigest(files) === receipt.treeSha256, 'market_pages_stable_package_changed');
    const includes = new Map(files.map(file => [file.path, file.sha256]));
    requireCd(receipt.functions && includes.get('_routes.json') === receipt.functions.routesSha256 &&
      includes.get('_worker.js') === receipt.functions.workerSha256 && isHex(receipt.functions.workerSha256) &&
      isHex(receipt.functions.routesSha256), 'market_pages_stable_dynamic_routes_not_packaged');
    const identity = { sourceSha: receipt.sourceSha, marker: 'nodia-ecommerce-stable:v1:' + receipt.markerSha256,
      functions: receipt.functions };
    let deployment = await provider.find(identity);
    if (receipt.status === 'prepared') {
      requireCd(!deployment, 'market_pages_stable_submission_already_exists');
      const scope = await snapshot.observe();
      requireCd(sameEpoch(receipt.scope, scope), 'market_pages_stable_catalog_revision_changed');
      await proveCatalog(approval, scope);
      requireCd(sameEpoch(receipt.scope, await snapshot.observe()), 'market_pages_stable_catalog_revision_changed');
      deployment = await provider.publish({ ...identity, directory: site, expectedBaseline: receipt.baseline,
        expectedTreeSha256: receipt.treeSha256, beforeUpload: async () => {
        requireCd(sameEpoch(receipt.scope, await snapshot.observe()), 'market_pages_stable_catalog_revision_changed');
        receipt = { ...receipt, status: 'submission_requested' };
        await persist(receipt);
      } });
    }
    requireCd(deployment && receipt.status !== 'prepared', 'market_pages_stable_submission_unconfirmed');
    await verifyPromotion(request, receipt, deployment, files, site, provider);
    if (receipt.status !== 'verified') {
      receipt = { ...receipt, status: 'verified', deployment };
      await persist(receipt);
    }
    return receipt;
  } finally {
    await lock.close();
    await fs.unlink(lockPath);
  }
}

async function run() {
  const [action, approvalFile, directory, apply, extra] = process.argv.slice(2);
  requireCd((action === 'preflight' && !approvalFile) ||
    (action === 'prepare' && approvalFile && directory && !apply) ||
    (action === 'publish' && approvalFile && directory && apply === '--apply' && !extra), 'market_pages_stable_command_invalid');
  const { createStablePagesProvider } = await import('./ecommerce-stable-pages-provider.mjs');
  const provider = createStablePagesProvider();
  if (action === 'preflight') {
    const [baseline, runtime] = await Promise.all([provider.baseline(), provider.runtimeConfiguration()]);
    for (const route of ['/carrito', '/checkout']) {
      requireCd((await readRoute(fetch, stableOrigin, route)).status === 404, 'market_pages_stable_purchase_route_open');
    }
    console.log(JSON.stringify({ status: 'awaiting_catalog_authorization', host: stableHost, baseline, runtime, purchaseRoutesStatus: 404 }));
    return;
  }
  const approval = approvedScope(JSON.parse(await fs.readFile(approvalFile, 'utf8')));
  const { createStablePagesSnapshot } = await import('../../nodia-ecommerce/runtime/stable-pages-snapshot.mjs');
  const options = { host: stableHost, sourceSha: approval.sourceSha, storeId: approval.storeId,
    serverOrigin: process.env.NODIA_STOREFRONT_SERVER_ORIGIN, rendererKey: process.env.NODIA_STOREFRONT_INTERNAL_TOKEN };
  const proveCatalog = createStableCatalogReader({ ...options, adminToken: process.env.NODIA_ECOMMERCE_ADMIN_ACCESS_TOKEN });
  if (action === 'publish') {
    const runtime = await provider.runtimeConfiguration(options.serverOrigin);
    requireCd(runtime.workerCompatible && runtime.originConfigured && runtime.rendererKeyConfigured,
      'market_pages_stable_runtime_bindings_required');
  }
  const snapshot = createStablePagesSnapshot({ ...options, cacheDirectory: path.join(path.resolve(directory), 'cache') });
  const optionsForOperation = { approval, directory };
  const services = { provider, snapshot, proveCatalog, previousRoutes: readPreviousRoutes };
  if (action === 'prepare') buildApprovedSource(approval.sourceSha);
  const receipt = action === 'prepare' ? await stageStablePages(optionsForOperation, services) :
    await promoteStablePages(optionsForOperation, services);
  console.log(JSON.stringify({ status: receipt.status, host: receipt.host, catalogRevision: receipt.scope.catalogRevision,
    fileCount: receipt.fileCount, treeSha256: receipt.treeSha256, acceptsNewOrders: false }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await run();
  } catch (error) {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  }
}
