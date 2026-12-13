import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const cartApi = '/api/v1/ecommerce/storefront/cart';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function loopback(port, host, path, { certificate, method = 'GET', headers = {}, body } = {}) {
  return new Promise((accept, reject) => {
    const request = certificate ? httpsRequest : httpRequest;
    const message = request({
      hostname: '127.0.0.1', port, path, method, agent: false, signal: AbortSignal.timeout(12000),
      ...(certificate && { ca: certificate, servername: host, rejectUnauthorized: true }),
      headers: {
        Host: host,
        ...(body !== undefined && { 'Content-Length': Buffer.byteLength(body) }),
        ...headers,
      },
    }, response => {
      const tls = certificate ? { authorized: response.socket.authorized, protocol: response.socket.getProtocol() } : null;
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => accept({
        status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks), tls,
      }));
    });
    message.on('error', reject);
    message.end(body);
  });
}

async function withCatalogRuntime(storefront, environment, verify) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('runtime/start.mjs', storefront))], {
    cwd: fileURLToPath(storefront), env: environment, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true,
  });
  const stopped = new Promise(done => child.once('close', done));
  const output = createInterface({ input: child.stdout });
  let startupTimeout;
  try {
    const port = await new Promise((accept, reject) => {
      startupTimeout = setTimeout(() => reject(new Error('Packaged storefront did not listen')), 20000);
      child.once('error', reject);
      child.once('close', code => reject(new Error('Packaged storefront exited before listening: ' + code)));
      output.on('line', line => {
        const ready = /^Nodia Ecommerce preview on http:\/\/127\.0\.0\.1:([1-9]\d{0,4})$/.exec(line);
        if (ready) accept(Number(ready[1]));
      });
    });
    clearTimeout(startupTimeout);
    return await verify(port);
  } finally {
    clearTimeout(startupTimeout);
    output.close();
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await stopped;
  }
}

export async function verifyPackagedCatalog({ storefront, origins, upstream, rendererKey }) {
  const origin = new URL(upstream);
  assert.match(origin.origin, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/);
  assert.equal(origin.href, origin.origin + '/');
  assert.ok(/^[a-f0-9]{64}$/.test(rendererKey ?? ''), 'Missing staging renderer credential');
  const hosts = origins.map(value => new URL(value).hostname);
  const cacheDirectory = await mkdtemp(join(tmpdir(), 'nodia-ec20-catalog-'));
  const environment = Object.fromEntries(['PATH', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR']
    .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
  Object.assign(environment, {
    PORT: '0', NODIA_STOREFRONT_SERVER_ORIGIN: origin.origin,
    NODIA_STOREFRONT_INTERNAL_TOKEN: rendererKey, NODIA_STOREFRONT_CACHE_DIR: cacheDirectory,
  });
  try {
    const pages = await withCatalogRuntime(storefront, environment, async port => {
      const documents = [];
      for (const host of hosts) {
        const cold = await loopback(port, host, '/');
        assert.equal(cold.status, 200);
        assert.equal(cold.headers['x-nodia-document-cache'], 'miss');
        assert.equal(cold.headers['set-cookie'], undefined);
        assert.match(cold.headers['cache-control'] ?? '', /private, no-store/);
        const html = cold.body.toString();
        assert.ok(html.includes('rel="canonical" href="https://' + host + '/"'));
        const other = hosts.filter(candidate => candidate !== host);
        for (const foreign of other) assert.ok(!html.includes('https://' + foreign));
        const warm = await loopback(port, host, '/');
        assert.equal(warm.status, 200);
        assert.equal(warm.headers['x-nodia-document-cache'], 'hit');
        assert.equal(sha256(warm.body), sha256(cold.body));

        const checkout = await loopback(port, host, '/checkout');
        assert.equal(checkout.status, 404);
        assert.match(checkout.headers['cache-control'] ?? '', /private, no-store/);
        const mutation = await loopback(port, host, cartApi, { method: 'POST', body: '{}' });
        assert.equal(mutation.status, 405);
        assert.match(mutation.headers['cache-control'] ?? '', /private, no-store/);
        documents.push({ host, sha256: sha256(cold.body), cold: 'miss', warm: 'hit', checkout: 404, write: 405 });
      }
      return documents;
    });
    await withCatalogRuntime(storefront, environment, async port => {
      for (const page of pages) {
        const restored = await loopback(port, page.host, '/');
        assert.equal(restored.status, 200);
        assert.equal(restored.headers['x-nodia-document-cache'], 'hit');
        assert.equal(sha256(restored.body), page.sha256);
      }
    });
    return { entrypoint: 'runtime/start.mjs', isolatedLoopback: true, restoredAfterRestart: true, pages };
  } finally {
    assert.equal(dirname(resolve(cacheDirectory)), resolve(tmpdir()));
    assert.match(basename(cacheDirectory), /^nodia-ec20-catalog-[a-zA-Z0-9]+$/);
    await rm(cacheDirectory, { recursive: true, force: true });
  }
}

export async function verifyStagingTls(storefront, { port, certificate }, origins) {
  const pages = [];
  for (const origin of origins) {
    const host = new URL(origin).hostname;
    const page = await loopback(port, host, '/', { certificate });
    assert.equal(page.status, 200);
    assert.equal(page.tls?.authorized, true);
    assert.equal(page.headers['set-cookie'], undefined);
    const html = page.body.toString();
    assert.ok(html.includes('rel="canonical" href="' + origin + '/"'));
    const asset = /\/assets\/[a-zA-Z0-9_.-]+\.js/.exec(html)?.[0];
    assert.ok(asset, 'Staged HTML must link a bundled JavaScript asset');
    const delivered = await loopback(port, host, asset, { certificate });
    assert.equal(delivered.status, 200);
    assert.match(delivered.headers['cache-control'] ?? '', /immutable/);
    assert.equal(sha256(delivered.body), sha256(await readFile(new URL('build/client' + asset, storefront))));

    const paused = await loopback(port, host, cartApi, {
      method: 'POST', certificate, body: '{}', headers: { Origin: origin, 'Content-Type': 'application/json' },
    });
    assert.equal(paused.status, 409);
    assert.equal(JSON.parse(paused.body).code, 'CHECKOUT_UNAVAILABLE');
    assert.match(paused.headers['cache-control'] ?? '', /private, no-store/);
    pages.push({ host, tls: page.tls.protocol, asset, paused: paused.status });
  }
  const [primary, other] = origins;
  const host = new URL(primary).hostname;
  const crossOrigin = { Origin: other, 'Access-Control-Request-Method': 'POST' };
  const preflight = await loopback(port, host, cartApi, { certificate, method: 'OPTIONS', headers: crossOrigin });
  assert.equal(preflight.status, 404);
  assert.equal(preflight.headers['access-control-allow-origin'], undefined);
  const crossWrite = await loopback(port, host, cartApi, {
    certificate, method: 'POST', body: '{}', headers: { Origin: other, 'Content-Type': 'application/json' },
  });
  assert.equal(crossWrite.status, 403);
  assert.equal(crossWrite.headers['access-control-allow-origin'], undefined);
  const foreignHost = await loopback(port, host, '/', { certificate, headers: { Host: 'outside.example.test' } });
  assert.equal(foreignHost.status, 400);
  return { pages, controls: { preflight: preflight.status, crossWrite: crossWrite.status, foreignHost: foreignHost.status } };
}

export async function verifyStagingCsrf({ port, certificate }, origin) {
  const host = new URL(origin).hostname;
  const session = await loopback(port, host, cartApi, { certificate });
  assert.equal(session.status, 200);
  assert.equal(JSON.parse(session.body).cart, null);
  const cookie = session.headers['set-cookie']?.[0];
  assert.ok(/^__Host-nodia-cart=[a-f0-9]{64};/.test(cookie ?? ''), 'Missing scoped staging cookie');
  const flags = cookie.split('; ').slice(1);
  for (const flag of ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']) assert.ok(flags.includes(flag));
  assert.ok(/^[a-f0-9]{64}$/.test(session.headers['x-csrf-token'] ?? ''), 'Missing staging CSRF token');

  const init = {
    certificate, method: 'POST', headers: {
      Origin: origin, Cookie: cookie.split(';', 1)[0], 'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
  };
  const missing = await loopback(port, host, cartApi, { ...init, body: '{}' });
  assert.equal(missing.status, 403);
  assert.equal(JSON.parse(missing.body).code, 'CSRF_INVALID');
  const tooLarge = await loopback(port, host, cartApi, { ...init, body: JSON.stringify('a'.repeat(16384)) });
  assert.equal(tooLarge.status, 413);
  return { missingCsrf: missing.status, oversizedBody: tooLarge.status };
}
