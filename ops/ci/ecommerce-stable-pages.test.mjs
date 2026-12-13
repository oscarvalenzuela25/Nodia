import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createStableCatalogReader, promoteStablePages, stableHost, stageStablePages } from './ecommerce-stable-pages.mjs';

const businessId = '11111111-1111-4111-a111-111111111111';
const storeId = '22222222-2222-4222-a222-222222222222';
const listingId = '33333333-3333-4333-a333-333333333333';
const variantId = '44444444-4444-4444-a444-444444444444';
const sourceSha = 'a'.repeat(40);
const scope = { host: stableHost, storeId, locale: 'es-CL', currency: 'CLP',
  catalogRevision: '7', contentRevision: '4', storeVersion: '2' };
const approval = { host: stableHost, businessId, storeId, sourceSha, skuProductIds: ['101'] };
const route = '/productos/pan';
const markerFile = 'ecommerce-market-revision.json';
const digest = content => createHash('sha256').update(content).digest('hex');

function catalog({ revision = scope.catalogRevision, actualSku = '101', publishedVersion = '3' } = {}) {
  const reads = [];
  const proveCatalog = createStableCatalogReader({
    serverOrigin: 'http://127.0.0.1:9911', rendererKey: 'b'.repeat(64), adminToken: 'test-token',
    async request(input, options) {
      const url = new URL(input);
      reads.push(url.pathname);
      if (url.pathname.endsWith('/catalog/urls')) {
        assert.equal(options.headers['X-Nodia-Storefront-Host'], stableHost);
        return Response.json({ catalogRevision: scope.catalogRevision, items: [{ path: route }] });
      }
      if (url.pathname.endsWith('/listings/pan')) {
        return Response.json({ catalogRevision: revision, id: listingId, slug: 'pan', variants: [{ variantId }] });
      }
      assert.equal(options.headers.Authorization, 'Bearer test-token');
      assert.equal(url.searchParams.get('businessId'), businessId);
      if (url.pathname.endsWith('/publications')) {
        return Response.json({ businessId, storeId, listingId, current: { slug: 'pan', listingVersion: publishedVersion } });
      }
      return Response.json({ businessId, storeId, id: listingId, slug: 'pan', version: '3',
        variants: [{ id: variantId, productId: actualSku }] });
    },
  });
  return { proveCatalog, reads };
}

test('proves the exact SKU behind the public variant using the authenticated editorial version', async () => {
  const { proveCatalog, reads } = catalog();
  assert.deepEqual(await proveCatalog(approval, scope), [route]);
  assert.equal(reads.length, 4);
  await assert.rejects(catalog({ actualSku: '102' }).proveCatalog(approval, scope), /catalog_not_approved/);
  await assert.rejects(catalog({ publishedVersion: '2' }).proveCatalog(approval, scope), /publication_changed/);
  await assert.rejects(catalog({ revision: '6' }).proveCatalog(approval, scope), /public_listing_changed/);
});

test('a missing business or SKU approval fails before reading any catalog', async () => {
  const { proveCatalog, reads } = catalog();
  await assert.rejects(proveCatalog({ ...approval, skuProductIds: [] }, scope), /approval_required/);
  await assert.rejects(proveCatalog(approval, { ...scope, storeId: businessId }), /store_mismatch/);
  assert.deepEqual(reads, []);
});

async function staging(t, { acceptsNewOrders = false, scopeChanges = false, exportedSlug = 'pan', dynamic = false } = {}) {
  const root = path.resolve(os.tmpdir());
  const temp = await fs.mkdtemp(path.join(root, 'stable-ecommerce-test-'));
  assert.equal(path.dirname(temp), root);
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  let reads = 0;
  const baseline = { id: 'abc', url: 'https://deployed.pages.dev', homeSha256: 'c'.repeat(64) };
  const services = {
    provider: { baseline: async () => baseline },
    snapshot: {
      observe: async () => {
        reads++;
        return { ...scope, catalogRevision: scopeChanges && reads > 1 ? '8' : scope.catalogRevision };
      },
      async export({ scope, outputDirectory }) {
        const marker = { host: stableHost, sourceSha, acceptsNewOrders };
        const body = JSON.stringify(marker);
        const home = '<h1>Inicio</h1>';
        const file = { path: 'productos/' + exportedSlug + '.html' };
        await fs.mkdir(path.join(outputDirectory, 'productos'), { recursive: true });
        await fs.writeFile(path.join(outputDirectory, file.path), '<h1>Pan</h1>');
        await fs.writeFile(path.join(outputDirectory, markerFile), body);
        await fs.writeFile(path.join(outputDirectory, 'index.html'), home);
        let functions;
        if (dynamic) {
          const worker = 'export default {}';
          const routes = '{}';
          await fs.writeFile(path.join(outputDirectory, '_worker.js'), worker);
          await fs.writeFile(path.join(outputDirectory, '_routes.json'), routes);
          functions = { workerSha256: digest(worker), routesSha256: digest(routes) };
        }
        return { directory: outputDirectory, scope, marker, markerSha256: digest(body), files: [file], functions,
          withdrawnRoutes: [], withdrawalTarget: null };
      },
    },
    proveCatalog: async () => [route],
  };
  const directory = path.join(temp, 'release');
  return { directory, baseline, services, stage: () => stageStablePages({ approval, directory }, services) };
}

test('stages privately with the exact revision and baseline without a publisher', async t => {
  const fixture = await staging(t);
  const staged = await fixture.stage();
  assert.equal(staged.status, 'prepared');
  assert.equal(staged.acceptsNewOrders, false);
  assert.equal(staged.baseline, fixture.baseline);
  const persisted = await fs.readFile(path.join(fixture.directory, 'receipt.json'), 'utf8');
  assert.deepEqual(JSON.parse(persisted), staged);
  assert.ok(!persisted.includes(businessId));
});

test('an unapproved path, enabled checkout or revision change never creates a prepared receipt', async t => {
  for (const [options, expected] of [
    [{ exportedSlug: 'otro' }, /candidate_catalog_changed/],
    [{ acceptsNewOrders: true }, /candidate_invalid/],
    [{ scopeChanges: true }, /catalog_revision_changed/],
  ]) {
    const fixture = await staging(t, options);
    await assert.rejects(fixture.stage(), expected);
    await assert.rejects(fs.access(path.join(fixture.directory, 'receipt.json')), { code: 'ENOENT' });
  }
});

test('a candidate without the dynamic package is blocked before any provider upload', async t => {
  const fixture = await staging(t);
  await fixture.stage();
  await assert.rejects(promoteStablePages({ approval, directory: fixture.directory }, fixture.services), /dynamic_routes_not_packaged/);
});

test('records the promotion intent before upload and reconciles an unknown result exactly once', async t => {
  const fixture = await staging(t, { dynamic: true });
  const fromStage = await fixture.stage();
  const receiptPath = path.join(fixture.directory, 'receipt.json');
  const site = path.join(fixture.directory, 'site');
  const deployment = { id: '11111111-2222-4333-a444-555555555555', url: 'https://11111111.nodia-ecommerce-pilot.pages.dev' };
  let sent = 0;
  let served = false;
  let staleListing = false;
  const services = { ...fixture.services,
    provider: {
      find: async identity => {
        assert.deepEqual(identity.functions, fromStage.functions);
        return served ? deployment : null;
      },
      async publish({ directory, expectedBaseline, expectedTreeSha256, beforeUpload }) {
        assert.equal(directory, site);
        assert.equal(expectedBaseline.id, fixture.baseline.id);
        assert.equal(expectedTreeSha256, fromStage.treeSha256);
        await beforeUpload();
        assert.equal(JSON.parse(await fs.readFile(receiptPath, 'utf8')).status, 'submission_requested');
        sent++;
        return null;
      },
    },
    async request(input) {
      const route = new URL(input).pathname;
      if (route === '/' || route === '/' + markerFile) {
        return new Response(await fs.readFile(path.join(site, route === '/' ? 'index.html' : markerFile)));
      }
      if (route === '/productos/pan') {
        return new Response(staleListing ? '<h1>Uva</h1>' : await fs.readFile(path.join(site, 'productos', 'pan.html')));
      }
      if (route === '/buscar') return new Response('search', { headers: { 'X-Robots-Tag': 'noindex' } });
      return new Response('', { status: 404 });
    },
  };
  const promote = () => promoteStablePages({ approval, directory: fixture.directory }, services);
  await assert.rejects(promote(), /submission_unconfirmed/);
  await assert.rejects(promote(), /submission_unconfirmed/);
  served = true;
  staleListing = true;
  await assert.rejects(promote(), /public_bytes_unconfirmed/);
  staleListing = false;
  const verified = await promote();
  assert.equal(verified.status, 'verified');
  assert.deepEqual(verified.deployment, deployment);
  assert.equal(sent, 1);
});

test('two prepared directories cannot promote the same stable host concurrently', async t => {
  const first = await staging(t, { dynamic: true });
  const second = await staging(t, { dynamic: true });
  await first.stage();
  await second.stage();
  const reading = Promise.withResolvers();
  const release = Promise.withResolvers();
  first.services.provider.find = async () => {
    reading.resolve();
    await release.promise;
    return null;
  };
  first.services.provider.publish = async () => null;
  const pending = promoteStablePages({ approval, directory: first.directory }, first.services);
  try {
    await reading.promise;
    await assert.rejects(promoteStablePages({ approval, directory: second.directory }, second.services),
      /promotion_in_progress/);
  } finally {
    release.resolve();
    await assert.rejects(pending, /submission_unconfirmed/);
  }
});
