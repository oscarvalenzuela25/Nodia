import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { deliverPreview } from './ecommerce-pages-preview.mjs';

const stableOrigin = 'https://nodia-ecommerce-pilot.pages.dev';
const original = { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', url: 'https://aaaa0000.nodia-ecommerce-pilot.pages.dev' };
const changed = { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', url: 'https://bbbb0000.nodia-ecommerce-pilot.pages.dev' };
const preview = { id: 'cccccccc-cccc-cccc-cccc-cccccccccccc', url: 'https://cccc0000.nodia-ecommerce-pilot.pages.dev' };

function fixture(t, { appears = true, productionChanges = false } = {}) {
  const temporary = fs.realpathSync(os.tmpdir());
  const workspace = fs.mkdtempSync(path.join(temporary, 'nodia-ecommerce-preview-test-'));
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync(workspace)), temporary);
    fs.rmSync(workspace, { recursive: true, force: true });
  });
  const bodies = {
    'index.html': '<h1>Preview</h1>',
    'productos/index.html': '<h1>Productos</h1>',
    'sitemap.xml': '<?xml version="1.0"?><urlset />',
    'assets/vitrina-example.js': 'export {};',
    'ecommerce-build.json': '{"preview":true}',
    '404.html': '<h1>404</h1>',
  };
  const served = {
    '/': 'index.html', '/productos/': 'productos/index.html', '/sitemap.xml': 'sitemap.xml',
    '/assets/vitrina-example.js': 'assets/vitrina-example.js', '/ecommerce-build.json': 'ecommerce-build.json',
  };
  const files = Object.entries(bodies).map(([filename, body]) => ({
    path: filename, bytes: Buffer.byteLength(body), sha256: createHash('sha256').update(body).digest('hex'),
  }));
  const source_sha = 'd'.repeat(40);
  const input = { directory: workspace, receiptFile: path.join(workspace, 'receipt.json'),
    metadata: { source_sha, tree_sha256: 'e'.repeat(64), ci: { run_id: '9', run_attempt: '1' }, files } };
  let submissions = 0;
  const provider = {
    async production() { return productionChanges && submissions ? changed : original; },
    async previews() { return submissions && appears ? [preview] : []; },
    async submit() {
      submissions++;
      return null;
    },
  };
  async function request(url) {
    if ([stableOrigin, original.url, changed.url].includes(url.origin)) return new Response('current production');
    assert.equal(url.origin, preview.url);
    if (url.pathname === '/productos') return new Response(null, { status: 308, headers: { location: '/productos/' } });
    const file = served[url.pathname];
    return new Response(bodies[file ?? '404.html'], { status: file ? 200 : 404, headers: { 'x-robots-tag': 'noindex' } });
  }
  const dependencies = { provider, request, wait: async () => {} };
  return { input, dependencies, count: () => submissions, receipt: () => JSON.parse(fs.readFileSync(input.receiptFile, 'utf8')) };
}

test('reconciles one uncertain submission by the exact public marker and verifies production and preview', async t => {
  const setup = fixture(t);
  const receipt = await deliverPreview(setup.input, setup.dependencies);
  assert.equal(receipt.status, 'preview_verified');
  assert.deepEqual(receipt.preview, preview);
  assert.equal(receipt.stable_unchanged, true);
  assert.equal(receipt.checks.catalog.status, 200);
  assert.equal(receipt.checks.home.noindex, true);
  assert.equal(receipt.checks.missing_route.status, 404);
  assert.equal(receipt.checks.asset.sha256, setup.input.metadata.files.find(file => file.path.endsWith('.js')).sha256);
  assert.equal((await deliverPreview(setup.input, setup.dependencies)).status, 'preview_verified');
  assert.equal(setup.count(), 1);
});

test('keeps a failed uncertain submission receipt and refuses to submit again without reconciliation', async t => {
  const setup = fixture(t, { appears: false });
  await assert.rejects(deliverPreview(setup.input, setup.dependencies), { message: 'ecommerce_pages_preview_submit_outcome_unknown' });
  const initial = setup.receipt();
  assert.equal(initial.deployment_requested, true);
  assert.equal(initial.stable_unchanged, true);
  assert.equal(initial.automatic_retry_allowed, false);
  await assert.rejects(deliverPreview(setup.input, setup.dependencies), { message: 'ecommerce_pages_preview_reconciliation_required' });
  assert.equal(setup.count(), 1);
  assert.deepEqual(setup.receipt().stable_before, initial.stable_before);
});

test('detects a changed stable deployment even when the published HTML hashes match', async t => {
  const setup = fixture(t, { productionChanges: true });
  await assert.rejects(deliverPreview(setup.input, setup.dependencies), { message: 'ecommerce_pages_stable_deployment_changed' });
  assert.equal(setup.receipt().stable_unchanged, false);
  assert.equal(setup.receipt().stable_before.deployment_id, original.id);
  assert.equal(setup.receipt().stable_after.deployment_id, changed.id);
});
