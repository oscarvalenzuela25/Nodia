import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { synchronizeMarketPagesPreview } from './ecommerce-market-pages.mjs';

const branch = 'ec-f1-21-naranjo';
const host = branch + '.nodia-ecommerce-pilot.pages.dev';
const alias = 'https://' + host;
const storeId = '22222222-2222-4222-a222-222222222222';
const sourceSha = 'a'.repeat(40);
const baseline = { id: 'bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb', homeSha256: 'c'.repeat(64) };
const marker = 'ecommerce-market-revision.json';
const digest = content => createHash('sha256').update(content).digest('hex');
const productRoute = '/productos/pan';
const mediaRoute = '/media/22222222-2222-4222-a222-222222222222/' + digest('pan');
const withdrawalTarget = '/__ecommerce-withdrawn/0123456789abcdef';

async function setup(t) {
  const base = path.resolve(os.tmpdir());
  const directory = await fs.mkdtemp(path.join(base, 'market-pages-test-'));
  assert.equal(path.dirname(directory), base);
  t.after(() => fs.rm(directory, { recursive: true, force: true }));

  let number = '9';
  let active;
  let productVisible = false;
  let publishCount = 0;
  let revokeCount = 0;
  const deployments = new Map();
  const verified = { beforeUpload: true, preexisting: false, unknown: false, aliasMoves: true,
    staleAlias: null, staleHistoricalUrl: null, staleRestoredAlias: false, withdrawalTargetMissing: true };
  const reference = () => ({
    host, storeId, locale: 'es-CL', currency: 'CLP',
    catalogRevision: number, contentRevision: '1', storeVersion: '3',
  });
  const snapshot = {
    observe: async () => reference(),
    async export({ scope, outputDirectory, previousRoutes }) {
      await fs.mkdir(outputDirectory);
      const data = { catalogRevision: scope.catalogRevision, acceptsNewOrders: false };
      const body = JSON.stringify(data) + '\n';
      await fs.writeFile(path.join(outputDirectory, marker), body);
      await fs.writeFile(path.join(outputDirectory, 'index.html'), '<main>Preview ' + scope.catalogRevision + '</main>');
      if (productVisible) {
        for (const file of [productRoute.slice(1) + '.html', mediaRoute.slice(1)]) {
          const target = path.join(outputDirectory, file);
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.writeFile(target, 'pan');
        }
      }
      const withdrawnRoutes = previousRoutes.filter(route => !productVisible || ![productRoute, mediaRoute].includes(route)).sort();
      if (withdrawnRoutes.length) {
        const redirects = withdrawnRoutes.map(route => route + ' ' + withdrawalTarget + ' 302');
        await fs.writeFile(path.join(outputDirectory, '_redirects'), redirects.join('\n') + '\n');
      }
      return { scope, directory: outputDirectory, markerSha256: digest(body), marker: data,
        rendered: productVisible ? ['/', productRoute] : ['/'], reused: [], removed: [], withdrawnRoutes,
        withdrawalTarget: withdrawnRoutes.length ? withdrawalTarget : null };
    },
  };

  async function add(identity, body) {
    const prefix = String(deployments.size + 1).padStart(8, '0');
    const release = { id: prefix + '-bbbb-4bbb-abbb-bbbbbbbbbbbb',
      url: 'https://' + prefix + '.nodia-ecommerce-pilot.pages.dev' };
    deployments.set(identity, { ...release, body, deleted: false });
    if (verified.aliasMoves) active = identity;
    return release;
  }

  const provider = {
    alias,
    production: async () => baseline,
    async find({ marker: name }) {
      if (verified.preexisting && !deployments.has(name)) {
        await add(name, '{"irrelevant":true}');
      }
      const release = deployments.get(name);
      return release ? { id: release.id, url: release.url } : null;
    },
    async publish({ directory, marker: name, beforeUpload }) {
      publishCount++;
      if (verified.beforeUpload) await beforeUpload();
      const body = await fs.readFile(path.join(directory, marker), 'utf8');
      const release = await add(name, body);
      const redirects = await fs.readFile(path.join(directory, '_redirects'), 'utf8').catch(error => {
        if (error.code === 'ENOENT') return '';
        throw error;
      });
      deployments.get(name).withdrawnRoutes = redirects.trim().split('\n').map(rule => rule.split(' ')[0]);
      deployments.get(name).productVisible = productVisible;
      return verified.unknown ? null : release;
    },
    async revoke({ deployment, marker: name, active: current }) {
      assert.equal(active, current.marker);
      assert.equal(deployments.get(name).id, deployment.id);
      assert.notEqual(active, name);
      revokeCount++;
      deployments.get(name).deleted = true;
    },
  };

  const fetchPage = async input => {
    if (input === verified.staleHistoricalUrl) return new Response('old content', { status: 200 });
    const url = new URL(input);
    const release = url.origin === alias ? deployments.get(active) :
      [...deployments.values()].find(item => item.url === url.origin);
    if (!release || release.deleted) return new Response('', { status: 404 });
    if (url.origin === alias && url.pathname === verified.staleAlias) return new Response('old content', { status: 200 });
    if (release.withdrawnRoutes?.includes(url.pathname)) {
      return new Response('', { status: 302, headers: { location: withdrawalTarget } });
    }
    if (release.productVisible && [productRoute, mediaRoute].includes(url.pathname)) {
      const body = url.origin === alias && verified.staleRestoredAlias ? 'old' : 'pan';
      return new Response(body, { status: 200, headers: { 'x-robots-tag': 'noindex, nofollow' } });
    }
    if (url.pathname === withdrawalTarget && verified.withdrawalTargetMissing) return new Response('', { status: 404 });
    return new Response(release.body, { status: 200, headers: { 'x-robots-tag': 'noindex, nofollow' } });
  };
  const options = { branch, storeId, sourceSha, directory };
  return {
    number: value => { number = value; },
    productVisible: value => { productVisible = value; },
    enableCurrentAlias: () => { active = [...deployments.keys()].at(-1); },
    verified,
    sync: () => synchronizeMarketPagesPreview(options, { snapshot, provider, fetchPage }),
    receipt: async () => JSON.parse(await fs.readFile(path.join(directory, 'receipt.json'), 'utf8')),
    counts: () => [publishCount, revokeCount],
  };
}

test('a verified new revision supersedes only the previously recorded release', async t => {
  const fixture = await setup(t);
  const initial = await fixture.sync();
  assert.equal(initial.status, 'verified');
  assert.deepEqual(fixture.counts(), [1, 0]);
  await fixture.sync();
  assert.deepEqual(fixture.counts(), [1, 0]);

  fixture.number('10');
  const updated = await fixture.sync();
  assert.equal(updated.status, 'verified');
  assert.equal(updated.current.scope.catalogRevision, '10');
  assert.equal(updated.retired.length, 1);
  assert.equal(updated.retired[0].deployment.id, initial.current.deployment.id);
  assert.deepEqual(fixture.counts(), [2, 1]);
});

test('an uncertain submit is reconciled by its recorded marker without a second upload', async t => {
  const fixture = await setup(t);
  fixture.verified.unknown = true;
  await assert.rejects(fixture.sync(), /market_pages_preview_pending_reconciliation/);
  assert.equal((await fixture.receipt()).pending.submissionRequested, true);
  const recovered = await fixture.sync();
  assert.equal(recovered.status, 'verified');
  assert.deepEqual(fixture.counts(), [1, 0]);
});

test('an existing preview is excluded from the journal unless this worker requested the upload', async t => {
  const fixture = await setup(t);
  fixture.verified.preexisting = true;
  await assert.rejects(fixture.sync(), /market_pages_preview_preexisting_deployment/);
  assert.equal((await fixture.receipt()).pending.submissionRequested, false);
  assert.deepEqual(fixture.counts(), [0, 0]);
});

test('historical URLs remain active until the alias actually serves the successor', async t => {
  const fixture = await setup(t);
  const initial = await fixture.sync();
  fixture.number('10');
  fixture.verified.aliasMoves = false;
  await assert.rejects(fixture.sync(), /market_pages_preview_marker_mismatch/);
  const pending = await fixture.receipt();
  assert.equal(pending.current.deployment.id, initial.current.deployment.id);
  assert.equal(pending.retired.length, 0);
  assert.deepEqual(fixture.counts(), [2, 0]);

  fixture.enableCurrentAlias();
  await fixture.sync();
  assert.deepEqual(fixture.counts(), [2, 1]);
});

test('a new marker cannot certify withdrawal if the unmodified alias still serves old content', async t => {
  const fixture = await setup(t);
  fixture.productVisible(true);
  await fixture.sync();
  fixture.productVisible(false);
  fixture.number('10');
  fixture.verified.staleAlias = mediaRoute;

  await assert.rejects(fixture.sync(), /market_pages_withdrawn_url_still_open/);
  const waiting = await fixture.receipt();
  assert.equal(waiting.status, 'retiring');
  assert.deepEqual(waiting.current.withdrawnRoutes, [mediaRoute, productRoute]);
  assert.equal(waiting.retired.length, 1);
  assert.deepEqual(fixture.counts(), [2, 1]);

  fixture.verified.staleAlias = null;
  fixture.verified.withdrawalTargetMissing = false;
  await assert.rejects(fixture.sync(), /market_pages_withdrawn_target_still_open/);
  fixture.verified.withdrawalTargetMissing = true;
  assert.equal((await fixture.sync()).status, 'verified');
  assert.deepEqual(fixture.counts(), [2, 1]);

  fixture.productVisible(true);
  fixture.number('11');
  fixture.verified.staleRestoredAlias = true;
  await assert.rejects(fixture.sync(), /market_pages_restored_url_not_current/);
  fixture.verified.staleRestoredAlias = false;
  const restored = await fixture.sync();
  assert.equal(restored.status, 'verified');
  assert.deepEqual(restored.current.withdrawnRoutes, []);
});

test('all prior releases that exposed a withdrawn route are rechecked by their exact URLs', async t => {
  const fixture = await setup(t);
  fixture.productVisible(true);
  const published = await fixture.sync();
  fixture.number('10');
  await fixture.sync();

  fixture.productVisible(false);
  fixture.number('11');
  fixture.verified.staleHistoricalUrl = published.current.deployment.url + mediaRoute;
  await assert.rejects(fixture.sync(), /market_pages_historical_url_still_open/);
  assert.equal((await fixture.receipt()).status, 'retiring');
  assert.deepEqual(fixture.counts(), [3, 2]);

  fixture.verified.staleHistoricalUrl = null;
  assert.equal((await fixture.sync()).status, 'verified');
  assert.deepEqual(fixture.counts(), [3, 2]);
});
