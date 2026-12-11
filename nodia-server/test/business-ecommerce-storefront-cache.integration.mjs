import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { expectResponse, seedPublicCatalog, withPublicCatalogLab } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

async function startStorefront(lab, directory) {
  const application = fileURLToPath(new URL('../../nodia-ecommerce/', import.meta.url));
  const child = spawn(process.execPath, ['runtime/start.mjs'], {
    cwd: application,
    env: {
      ...process.env,
      PORT: '0',
      NODIA_STOREFRONT_SERVER_ORIGIN: lab.origin,
      NODIA_STOREFRONT_INTERNAL_TOKEN: lab.rendererKey,
      NODIA_STOREFRONT_CACHE_DIR: directory,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = once(child, 'exit');
  const lines = createInterface({ input: child.stdout });
  const errorLines = createInterface({ input: child.stderr });
  const errors = [];
  errorLines.on('line', line => { if (errors.length < 8) errors.push(line); });
  const port = new Promise(resolve => {
    lines.on('line', line => {
      const match = /preview on http:\/\/127\.0\.0\.1:(\d+)$/.exec(line);
      if (match) resolve(Number(match[1]));
    });
  });
  const shutdown = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
    lines.close();
    errorLines.close();
  };
  try {
    const timeout = AbortSignal.timeout(15000);
    const selected = await Promise.race([
      port, closed.then(() => { throw new Error('Storefront startup failed. ' + errors.join('\n')); }),
      once(timeout, 'abort').then(() => { throw new Error('Storefront startup timed out.'); }),
    ]);
    return { port: selected, shutdown };
  } catch (error) {
    await shutdown().catch(() => undefined);
    throw error;
  }
}

function load(port, host, path) {
  return new Promise((resolve, reject) => {
    const call = request({ hostname: '127.0.0.1', port, path, headers: { Host: host },
      signal: AbortSignal.timeout(12000) }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => resolve({
        status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks),
      }));
    });
    call.on('error', reject).end();
  });
}

async function warm(get, path, expectedText) {
  const first = await get(path);
  const second = await get(path);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.match(first.body.toString(), expectedText);
  assert.deepEqual(first.body, second.body);
  assert.equal(second.headers['x-nodia-document-cache'], 'hit');
  assert.equal(second.headers['cache-control'], 'private, no-store');
  return first.body.toString();
}

const output = fileURLToPath(new URL('../../.tmp/', import.meta.url));
await mkdir(output, { recursive: true });
const outputRoot = await realpath(output);
const cache = await mkdtemp(join(outputRoot, 'ecommerce-f105-'));
try {
  await withPublicCatalogLab(async lab => {
    const { naranjo, bruma, reader, source, calls, pauseAcknowledgements } = lab;
    const { milk, cushion } = await seedPublicCatalog(lab);
    const storefront = await startStorefront(lab, cache);
    try {
      const a = path => load(storefront.port, naranjo.host, path);
      const b = path => load(storefront.port, bruma.host, path);
      const homeA = await warm(a, '/', /Almacén Naranjo/);
      const homeB = await warm(b, '/', /Casa Bruma/);
      const assets = html => [...new Set(html.match(/\/assets\/[\w.-]+\.(?:js|css)/g))];
      assert.ok(assets(homeA).length > 0);
      assert.deepEqual(assets(homeA), assets(homeB), 'Both hosts use the same compiled assets');
      assert.ok(!homeA.includes(lab.rendererKey) && !homeB.includes(lab.rendererKey));

      const rowA = expectResponse(await reader(naranjo, '/listings/leche'), 200);
      const variant = rowA.variants[0].variantId;
      const anotherHostVariant = expectResponse(await reader(bruma, '/listings/cojin'), 200).variants[0].variantId;
      const htmlA = await warm(a, '/productos/leche?variante=' + variant, /Leche entera/);
      assert.match(htmlA, /https:\/\/a\.ecommerce\.test\/productos\/leche/);
      assert.match(htmlA, /application\/ld\+json/);
      assert.match(htmlA, /noindex/);
      assert.equal((await a('/productos/leche?variante=' + anotherHostVariant)).status, 404);
      await warm(a, '/productos/destacado', /Té negro en bolsitas/);
      await warm(b, '/productos/destacado', /Bandeja de madera/);
      await warm(b, '/productos/cojin', /Funda de cojín/);
      await warm(a, '/categorias/bebidas', /Leche entera/);
      assert.equal((await b('/categorias/bebidas')).status, 404);
      const search = await b('/buscar?q=cojin');
      assert.equal(search.status, 200);
      assert.match(search.body.toString(), /Funda de cojín/);
      assert.match(search.body.toString(), /noindex/);
      assert.equal(search.headers['x-nodia-document-cache'], undefined);
      assert.match(await warm(a, '/sitemap.xml', /productos\/leche/), /categorias\/bebidas/);
      assert.doesNotMatch((await b('/sitemap.xml')).body.toString(), /productos\/leche/);

      const detailReads = () => calls.filter(call => call.host === bruma.host && call.path === '/listings/cojin').length;
      const beforeReads = detailReads();
      const gatesBefore = calls.filter(call => call.host === bruma.host && call.path === '/catalog/cache' && call.method === 'GET').length;
      assert.equal((await b('/productos/cojin')).headers['x-nodia-document-cache'], 'hit');
      assert.equal(detailReads(), beforeReads);
      assert.ok(calls.filter(call => call.host === bruma.host && call.path === '/catalog/cache' && call.method === 'GET').length > gatesBefore);

      await source.query('UPDATE products SET sale_price=3199 WHERE id=1');
      const changed = await a('/productos/leche?variante=' + variant);
      assert.equal(changed.status, 200);
      assert.match(changed.body.toString(), /3[.\s]199/);
      assert.equal((await a('/productos/destacado')).headers['x-nodia-document-cache'], 'hit');
      assert.equal((await b('/productos/cojin')).headers['x-nodia-document-cache'], 'hit');
      assert.equal(detailReads(), beforeReads);

      pauseAcknowledgements(true);
      const withdrawn = expectResponse(await naranjo.admin.publish(milk.id, milk.publication.listingVersion, 'withdraw'), 200);
      assert.equal((await a('/productos/leche?variante=' + variant)).status, 404);
      assert.equal((await a(rowA.images[0].path)).status, 404);
      assert.doesNotMatch((await a('/sitemap.xml')).body.toString(), /productos\/leche/);
      assert.equal((await a('/')).headers['x-nodia-document-cache'], 'hit');
      const pending = () => source.query(`SELECT processed_at FROM ecommerce_outbox
        WHERE store_id=$1 AND revision=$2`, [naranjo.storeId, withdrawn.catalogRevision]);
      assert.deepEqual(await pending(), [{ processed_at: null }]);
      pauseAcknowledgements(false);
      for (let attempt = 0; attempt < 65 && !(await pending())[0].processed_at; attempt++) await delay(250);
      assert.ok((await pending())[0].processed_at, 'The next cache reconciliation acknowledges the withdrawal');

      await source.query(`UPDATE ecommerce_store_domains SET state='revoked',is_canonical=false,revoked_at=clock_timestamp()
        WHERE hostname=$1`, [naranjo.host]);
      assert.equal((await a('/')).status, 404);
      assert.equal((await b('/productos/cojin')).headers['x-nodia-document-cache'], 'hit');
      assert.equal(expectResponse(await reader(bruma, '/listings/cojin'), 200).id, cushion.id);
    } finally {
      await storefront.shutdown();
    }
  });
} finally {
  const removable = await realpath(cache);
  assert.equal(dirname(removable), outputRoot);
  assert.match(basename(removable), /^ecommerce-f105-[a-zA-Z0-9]+$/);
  await rm(removable, { recursive: true, force: true });
}

console.log('EC-F1-05: one compiled storefront build, host-scoped hits, selective regeneration, delayed acknowledgement and retirement.');
