import assert from 'node:assert/strict';
import test from 'node:test';
import { readProductionDbSha } from './production-baseline.mjs';

const sha = 'a'.repeat(40);
const marker = { source_sha: sha, ci_run_id: '70', ci_run_attempt: '2' };
const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache, no-store' };

test('DB selection reads only the live no-store marker at the canonical HTTPS origin', async () => {
  const actual = await readProductionDbSha(async (url, options) => {
    assert.equal(url, 'https://db.nodia-tools.cv/nodia-db-build.json');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'omit');
    return new Response(JSON.stringify(marker), { headers });
  });
  assert.equal(actual, sha);
});

test('invalid or unavailable live markers require a fresh candidate', async () => {
  for (const response of [
    new Response(JSON.stringify(marker), { status: 503, headers }),
    new Response(JSON.stringify(marker), { headers: { ...headers, 'cache-control': 'immutable' } }),
    new Response(JSON.stringify(marker), { headers: { ...headers, 'content-type': 'text/html' } }),
    new Response(JSON.stringify({ ...marker, ci_run_id: 70 }), { headers }),
    new Response(JSON.stringify({ ...marker, source_sha: 'invalid' }), { headers }),
    new Response(JSON.stringify(marker) + ' '.repeat(1024), { headers }),
  ]) {
    assert.equal(await readProductionDbSha(async () => response), null);
  }
  assert.equal(await readProductionDbSha(async () => { throw new Error('unavailable'); }), null);
});
