import assert from 'node:assert/strict';
import { test } from 'node:test';
import { marketRequestRouting } from './market-operations-routing.mjs';

const browser = 'http://127.0.0.1:5188';
const nest = 'http://127.0.0.1:5700/api/v1';
const hosted = 'https://api.example.invalid';

test('same-origin assets stay local and API requests reach only the isolated Nest fixture', () => {
  const plan = marketRequestRouting(browser, nest);
  assert.deepEqual(plan(browser + '/assets/main.js'), {});
  assert.deepEqual(plan(browser + '/api/v1/business?page=2'), {
    pathname: '/api/v1/business',
    target: nest + '/business?page=2',
    cors: null,
  });
  assert.equal(plan(hosted + '/api/v1/business'), null);
  assert.throws(() => marketRequestRouting(browser, hosted + '/api/v1'), /isolated Nest API/);
});

test('a compiled hosted base matches only API requests and still targets the isolated fixture', () => {
  const plan = marketRequestRouting(browser, nest, hosted + '/api/v1');
  const route = plan(hosted + '/api/v1/ecommerce/stores');
  assert.equal(route.target, nest + '/ecommerce/stores');
  assert.equal(route.cors['access-control-allow-origin'], browser);
  assert.equal(route.cors['access-control-allow-credentials'], 'true');
  assert.equal(plan(hosted + '/other'), null);
  assert.equal(plan('https://google.example.invalid/api/v1/business'), null);
  assert.equal(plan(hosted + '/api/v1/../../outside'), null);
  assert.throws(() => marketRequestRouting(browser, nest, 'https://foo:bar@api.example.invalid'), /Invalid compiled/);
});
