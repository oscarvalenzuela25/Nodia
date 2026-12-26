// EC-F1-13. A temporary HTTPS adapter for the compiled storefront, plus a separate Node-only control.
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer as http } from 'node:http';
import { createServer as https } from 'node:https';
import { fileURLToPath } from 'node:url';

const directory = new URL('../../../.tmp/ec-f1-13/', import.meta.url);
const descriptor = new URL('purchase-lab.json', directory);
const checkoutStorefront = new URL('../../../nodia-ecommerce/', import.meta.url);
const types = { js: 'text/javascript', css: 'text/css', woff: 'font/woff', woff2: 'font/woff2' };

async function temporaryTls() {
  const keyfile = fileURLToPath(new URL(randomUUID() + '.key', directory));
  const openssl = process.platform === 'win32' ? 'C:/Program Files/Git/usr/bin/openssl.exe' : 'openssl';
  try {
    const cert = execFileSync(openssl, [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-keyout', keyfile,
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:*.example.test',
    ], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    return { cert, key: await readFile(keyfile) };
  } finally {
    await rm(keyfile, { force: true });
  }
}

async function payload(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error('request_too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function route(request, response, origins, render, assets) {
  const { method, headers, url } = request;
  const origin = 'https://' + headers.host;
  if (request.headersDistinct.host?.length !== 1 || !origins.includes(origin)
      || !url.startsWith('/') || url.startsWith('//') || /[\\#]/.test(url)) {
    response.writeHead(400).end();
    return;
  }
  const asset = /^\/assets\/([A-Za-z0-9_.-]+\.(js|css|woff|woff2))$/.exec(url.split('?', 1)[0]);
  if (asset) {
    const file = new URL(asset[1], assets);
    const bytes = await readFile(file).catch(() => null);
    if (!bytes) return response.writeHead(404).end();
    return response.writeHead(200, {
      'Content-Type': types[asset[2]], 'Cache-Control': 'public, max-age=31536000, immutable',
    }).end(method === 'HEAD' ? undefined : bytes);
  }
  const body = method === 'GET' || method === 'HEAD' ? undefined : await payload(request, 64 * 1024);
  const result = await render(new Request(origin + url, { method, headers, body }));
  const bytes = Buffer.from(await result.arrayBuffer());
  for (const [name, value] of result.headers) {
    if (name !== 'set-cookie' && name !== 'x-robots-tag') response.setHeader(name, value);
  }
  const cookies = result.headers.getSetCookie();
  if (cookies.length) response.setHeader('Set-Cookie', cookies);
  response.writeHead(result.status).end(method === 'HEAD' ? undefined : bytes);
}

async function listen(server, port = 0) {
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

export async function startPurchasePreview(origins, serverOrigin, storefront = checkoutStorefront, options = {}) {
  const upstream = new URL(serverOrigin);
  if (upstream.protocol !== 'http:' || upstream.hostname !== '127.0.0.1' || !upstream.port
      || upstream.href !== upstream.origin + '/') throw new Error('Invalid checkout lab upstream');
  if (origins.length < 1 || !origins.every(value => /^https:\/\/[a-z0-9-]+\.example\.test$/.test(value))) {
    throw new Error('Invalid checkout lab origins');
  }
  process.env.NODIA_STOREFRONT_SERVER_ORIGIN = upstream.origin;
  process.env.NODIA_ECOMMERCE_CHECKOUT_LAB_ORIGINS = origins.join(',');
  delete process.env.NODIA_ECOMMERCE_REFERENCE_ORIGIN;
  // The checkout fixture supplied a separate internal token for this run.
  const { renderStorefront } = await import(new URL('runtime/render.mjs', storefront));
  const assets = new URL('build/client/assets/', storefront);
  await mkdir(directory, { recursive: true });
  const credentials = options.tls ?? await temporaryTls();
  const site = https(credentials, (request, response) => {
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    route(request, response, origins, renderStorefront, assets).catch(() => response.writeHead(500).end());
  });
  const port = await listen(site, options.port);
  return { port, certificate: credentials.cert, close: () => site[Symbol.asyncDispose]() };
}

export async function servePurchaseLab(stores, serverOrigin, command) {
  const site = await startPurchasePreview(Object.values(stores).map(store => store.origin), serverOrigin);
  const token = randomBytes(32).toString('hex');
  const { promise, resolve: stop } = Promise.withResolvers();
  let busy = false;
  const admin = http(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'application/json');
    if (request.method !== 'POST' || request.url !== '/' || request.headers.origin !== undefined
        || request.headers.host !== '127.0.0.1:' + admin.address().port
        || request.headers.authorization !== 'Bearer ' + token || request.headers['content-type'] !== 'application/json') {
      return response.writeHead(403).end();
    }
    if (busy) return response.writeHead(409).end();
    busy = true;
    try {
      const input = JSON.parse(await payload(request, 4096));
      if (input.action === 'stop') {
        response.end('{"stopped":true}', stop);
      } else {
        response.end(JSON.stringify(await command(input)));
      }
    } catch {
      response.writeHead(400).end('{"error":"invalid_lab_command"}');
    } finally {
      busy = false;
    }
  });
  const expiry = setTimeout(stop, 30 * 60 * 1000);
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  let written = false;
  try {
    const { port } = site;
    const control = 'http://127.0.0.1:' + await listen(admin) + '/';
    await writeFile(descriptor, JSON.stringify({ port, control, token, stores }), { flag: 'wx', mode: 0o600 });
    written = true;
    console.log('Purchase lab ready. See .tmp/ec-f1-13/purchase-lab.json for local controls.');
    await promise;
  } finally {
    clearTimeout(expiry);
    process.off('SIGTERM', stop);
    process.off('SIGINT', stop);
    await Promise.all([site.close(), admin[Symbol.asyncDispose]()]);
    if (written) await rm(descriptor, { force: true });
  }
}
