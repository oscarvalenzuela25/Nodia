import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

async function startStorefront(lab, directory) {
  const application = fileURLToPath(new URL('../../../nodia-ecommerce/', import.meta.url));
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
    windowsHide: true,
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

export function readStorefrontDocument(port, host, path) {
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

export async function warmStorefrontDocument(get, path, expectedText) {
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

export async function withStorefrontRuntime(lab, run) {
  const output = fileURLToPath(new URL('../../../.tmp/', import.meta.url));
  await mkdir(output, { recursive: true });
  const outputRoot = await realpath(output);
  const directory = await mkdtemp(join(outputRoot, 'ecommerce-documents-'));
  try {
    const storefront = await startStorefront(lab, directory);
    try {
      return await run(storefront.port);
    } finally {
      await storefront.shutdown();
    }
  } finally {
    const resolved = await realpath(directory);
    assert.equal(dirname(resolved), outputRoot);
    assert.match(basename(resolved), /^ecommerce-documents-[a-zA-Z0-9]+$/);
    await rm(resolved, { recursive: true, force: true });
  }
}
