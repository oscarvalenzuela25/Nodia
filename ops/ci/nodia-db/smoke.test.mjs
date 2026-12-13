import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { smoke } from './smoke.mjs';

const url = 'https://deadcafe.db-fixture.pages.dev';
const stable = 'https://db-fixture.pages.dev';
const policy = readFileSync(new URL('../../../nodia-db/public/_headers', import.meta.url), 'utf8')
  .match(/^  Content-Security-Policy: (.+)$/m)[1];
const responses = {
  '/nodia-db-build.json': ['nodia-db-build.json', 'application/json', 'no-store'],
  '/': ['index.html', 'text/html', 'no-cache'],
  '/diagrams/db06-smoke': ['index.html', 'text/html', 'no-cache'],
  '/offline.js': ['offline.js', 'application/javascript', 'no-cache'],
  '/assets/missing.js': ['assets/404.html', 'text/html', 'no-store'],
  '/assets/app-12345678.js': ['assets/app-12345678.js', 'text/javascript'],
  '/assets/app-12345678.css': ['assets/app-12345678.css', 'text/css'],
  '/assets/inter-12345678.woff2': ['assets/inter-12345678.woff2', 'font/woff2'],
};
const files = [...new Set(Object.values(responses).map(([path]) => path))].map(path => ({
  path, bytes: path.length, sha256: createHash('sha256').update(path).digest('hex'),
}));
const manifest = { branch: 'development', files };

function fixture(mutate = () => {}) {
  return async (input, options) => {
    const path = new URL(input).pathname;
    const [body, mime, cache = 'public, max-age=31536000, immutable'] = responses[path];
    const result = {
      status: path === '/assets/missing.js' ? 404 : 200,
      body,
      headers: {
        'content-type': mime + '; charset=utf-8',
        'cache-control': cache,
        'content-security-policy': policy,
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'x-frame-options': 'SAMEORIGIN',
        'x-robots-tag': 'nofollow, noindex',
      },
    };
    mutate(path, result, options);
    return new Response(result.body, result);
  };
}

test('checks the preview marker, deep link, real 404 and every fingerprinted asset without credentials', async () => {
  const checked = new Set();
  const fetchImpl = fixture((path, result, options) => {
    checked.add(path);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.ok(options.signal instanceof AbortSignal);
  });
  const receipt = await smoke({ url: url + '/', manifest, fetchImpl });
  assert.equal(receipt.url, url);
  assert.equal(receipt.files, files.length);
  assert.equal(receipt.bytes, files.reduce((sum, file) => sum + file.bytes, 0));
  assert.deepEqual(checked, new Set(Object.keys(responses)));
});

test('accepts the stable Pages origin only for a production artifact, with no dependency on noindex', async () => {
  const fetchImpl = fixture((path, { headers }) => { delete headers['x-robots-tag']; });
  await assert.rejects(smoke({ url, manifest, fetchImpl }), /preview_indexable/);
  const result = await smoke({ url: stable, manifest: { ...manifest, branch: 'master' }, fetchImpl });
  assert.equal(result.url, stable);
});

test('rejects invalid or mutable preview destinations before making any request', async () => {
  let calls = 0;
  const fetchImpl = () => { calls++; };
  for (const address of [stable, url.replace('deadcafe', 'development'), url + '.example.org', url + ':443',
    url.replace('https:', 'http:'), url.replace('//', '//user@'), url + '#fragment', url + '/foo', url + '?redirect']) {
    await assert.rejects(smoke({ url: address, manifest, fetchImpl }), /smoke_origin/);
  }
  await assert.rejects(smoke({ url, manifest: { branch: 'master', files: [] }, fetchImpl }), /smoke_manifest/);
  assert.equal(calls, 0);
});

test('rejects redirects, SPA responses at missing assets and wrong bytes including overflow', async () => {
  for (const [path, fields, expected] of [
    ['/nodia-db-build.json', { status: 302 }, /smoke_status/],
    ['/nodia-db-build.json', { body: 'x'.repeat('nodia-db-build.json'.length) }, /smoke_digest/],
    ['/diagrams/db06-smoke', { status: 404 }, /smoke_status/],
    ['/assets/missing.js', { status: 200, body: 'index.html' }, /smoke_status/],
    ['/offline.js', { body: 'longer than offline.js' }, /smoke_size/],
    ['/assets/app-12345678.js', { body: 'changed' }, /smoke_digest/],
  ]) {
    const fetchImpl = fixture((route, result) => { if (path === route) Object.assign(result, fields); });
    await assert.rejects(smoke({ url, manifest, fetchImpl }), expected);
  }
});

test('rejects unsafe cache behavior, invalid MIME and missing controls on documents or workers', async () => {
  for (const [path, header, value, expected] of [
    ['/nodia-db-build.json', 'cache-control', 'no-cache', /smoke_cache/],
    ['/offline.js', 'cache-control', 'immutable', /smoke_cache/],
    ['/assets/app-12345678.css', 'cache-control', 'no-cache, immutable, max-age=31536000', /asset_cache/],
    ['/assets/inter-12345678.woff2', 'content-type', 'text/html', /smoke_mime/],
    ['/assets/app-12345678.js', 'content-type', 'text/plain', /smoke_mime/],
    ['/diagrams/db06-smoke', 'x-content-type-options', '', /smoke_nosniff/],
    ['/offline.js', 'content-security-policy', "default-src *", /smoke_csp/],
    ['/', 'x-frame-options', '', /smoke_document_policy/],
  ]) {
    const fetchImpl = fixture((route, { headers }) => { if (path === route) headers[header] = value; });
    await assert.rejects(smoke({ url, manifest, fetchImpl }), expected);
  }
});
