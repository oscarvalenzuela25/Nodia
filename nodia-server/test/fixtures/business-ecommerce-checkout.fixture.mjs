// Shared EC-F1-10/11 lab. Set the synthetic environment before any compiled Server imports.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createShop, publishedProduct } from './business-ecommerce-cart-store.fixture.mjs';
import { expectResponse } from './business-ecommerce-public-catalog.fixture.mjs';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;

const { enroll, setEnrollment } = await import('../../dist/ecommerce/inventory/inventory.js');

const profile = JSON.parse(await readFile(new URL('../../../ops/lab/ecommerce/profile.fixture.json', import.meta.url), 'utf8'));
const shopTerms = new Map();
const pilot = {
  termsFor: ({ storeId }) => shopTerms.get(storeId),
  enabled: false, termsRevisionId: randomUUID(), businessNow: () => new Date('2026-12-11T14:00:00Z'),
};
// Keep a horizon of working dates on either side of the live browser clock.
export function rollingCheckoutDates(now = Date.now()) {
  return Array.from({ length: 16 }, (_, offset) => new Date(now + (offset - 1) * 86400000))
    .filter(date => ![0, 6].includes(date.getUTCDay()))
    .map(date => date.toISOString().slice(0, 10));
}

const destination = { countryCode: 'CL', regionCode: 'R1', communeCode: 'C1' };
const address = { ...destination, street: 'Calle Sintetica QA', houseNumber: '105', addressExtra: 'Patio demo' };
const storefront = '/ecommerce/storefront';
const intent = (key = randomUUID()) => ({ 'Idempotency-Key': key });
const origin = shop => 'https://' + shop.viewer['X-Nodia-Storefront-Host'];

async function prepareShop(source, send, actor, name, { publishSupport = false } = {}) {
  const data = profile.stores[name];
  const shop = await createShop(source, send, actor, name, rendererKey, publishSupport ? data.support : undefined);
  shopTerms.set(shop.scope.storeId, { termsText: profile.termsText, supportEmail: data.support, termsLocale: 'es' });
  const lines = {};
  for (const sku of data.skus) lines[sku.code] = await publishedProduct(shop, sku.code, sku);
  const locationId = randomUUID();
  const productIds = Object.values(lines).map(line => line.productId);
  await source.transaction(async tx => {
    await enroll(tx, shop.scope, { productIds, locationId, code: data.location, name: data.location });
    await setEnrollment(tx, shop.scope, { productIds, state: 'enabled' });
  });
  const delivery = {
    currency: profile.currency, timeZone: profile.timeZone, locationId, cutoff: '12:00',
    businessDates: [11, 14, 15, 16, 17, 18].map(day => '2026-12-' + day),
    zones: data.zones.map(zone => {
      const [countryCode, regionCode, communeCode] = zone.destination.split('/');
      return {
        id: randomUUID(), countryCode, regionCode, communeCodes: [communeCode],
        feeMinor: zone.fee, minDays: zone.days[0], maxDays: zone.days[1], startTime: '09:00', endTime: '18:00',
        excludedVariantIds: data.skus.filter(sku => sku.zones && !sku.zones.includes(zone.destination))
          .map(sku => lines[sku.code].variantId),
      };
    }),
    pickup: data.pickup && {
      id: randomUUID(), feeMinor: data.pickup.fee, minDays: data.pickup.days[0], maxDays: data.pickup.days[1],
      startTime: '10:00', endTime: '17:00', instructions: 'Retiro de prueba con aviso y codigo.',
    },
  };
  const tax = {
    currency: profile.currency, priceMode: 'included', rounding: 'half_up_per_line', validationRef: profile.revision,
    fiscalModel: data.fiscalModel, deliveryTaxBps: profile.taxBpsIncluded,
    classes: [{ code: 'normal', rateBps: profile.taxBpsIncluded, variantIds: Object.values(lines).map(line => line.variantId) }],
  };
  return { ...shop, lines, name, tax, delivery };
}

function configApi(shop, type) {
  const path = shop.path + '/' + type + '-config';
  const { businessId } = shop.scope;
  return {
    get: (as = shop.actor) => shop.send('GET', path + '?businessId=' + businessId, as),
    put: (expectedVersion, config, key) =>
      shop.send('PUT', path, shop.actor, { businessId, expectedVersion, config }, intent(key)),
    publish: (expectedVersion, key) =>
      shop.send('POST', path + '/publications', shop.actor, { businessId, expectedVersion }, intent(key)),
  };
}

async function publishConfig(shop, type, config) {
  const api = configApi(shop, type);
  const previous = expectResponse(await api.get(), 200);
  const key = randomUUID();
  const saved = expectResponse(await api.put(previous.version, config, key), 200);
  assert.deepEqual(saved.draft, config);
  assert.equal(saved.publishedRevisionId, previous.publishedRevisionId);
  assert.deepEqual(expectResponse(await api.put(previous.version, config, key), 200), saved);
  expectResponse(await api.put(previous.version, config), 409, 'VERSION_CONFLICT');
  const publicationKey = randomUUID();
  const published = expectResponse(await api.publish(saved.version, publicationKey), 200);
  assert.ok(published.publishedRevisionId);
  assert.notEqual(published.publishedRevisionId, previous.publishedRevisionId);
  assert.deepEqual(expectResponse(await api.publish(saved.version, publicationKey), 200), published);
  assert.deepEqual(expectResponse(await api.get(), 200), published);
  return published.publishedRevisionId;
}

// Browser-like cookie jars are local to this test. No authorization header is forwarded.
async function session(shop, extra = {}) {
  const response = await shop.send('GET', storefront + '/cart', null, undefined, { ...shop.viewer, ...extra });
  assert.equal(response.status, 200);
  assert.equal(response.body.cart, null);
  const set = response.headers.get('set-cookie');
  assert.ok(set?.startsWith('__Host-nodia-cart='));
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) {
    assert.ok(set.split(';').some(value => value.trim().toLowerCase() === flag.toLowerCase()), 'Missing ' + flag);
  }
  assert.ok(!/;\s*Domain=/i.test(set));
  const cookie = set.split(';')[0];
  const csrf = response.headers.get('x-csrf-token');
  assert.ok(csrf);
  const send = (method, path, body, headers) => shop.send(method, storefront + path, null, body, {
    ...shop.viewer, Cookie: cookie, Origin: origin(shop), 'X-CSRF-Token': csrf, ...headers,
  });
  return {
    cookie, csrf, send,
    get: () => send('GET', '/cart'),
    create: key => send('POST', '/cart', {}, intent(key)),
    put: (variantId, quantity, tag) => send('PUT', '/cart/items/' + variantId, { quantity }, tag && { 'If-Match': tag }),
    remove: (variantId, tag) => send('DELETE', '/cart/items/' + variantId, undefined, { 'If-Match': tag }),
    options: (cartVersion, destination) => send('POST', '/checkout/delivery-options', { cartVersion, destination }),
    quote: (payload, key) => send('POST', '/checkout/quotes', payload, intent(key)),
  };
}

function privateBody(response, status = 200) {
  assert.equal(response.status, status, response.body?.code);
  assert.match(response.headers.get('cache-control'), /\bno-store\b/);
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  return response.body;
}

function cartOf(response, status = 200) {
  const { cart } = privateBody(response, status);
  assert.equal(response.headers.get('etag'), tag(cart));
  assert.equal(cart.status, 'open');
  assert.equal(cart.activeAttemptId, null);
  assert.equal(cart.lastAttemptId, null);
  assert.equal(cart.currency, profile.currency);
  return cart;
}

const tag = cart => '"' + cart.version + '"';

function selection(option) {
  if (option.kind === 'shipping') return { kind: 'shipping', address };
  return { kind: 'pickup', pickupPointId: option.pickupPointId };
}

async function editProduct(shop, code, change) {
  const { productId } = shop.lines[code];
  const [{ version, publication_version }] = await shop.source.query(
    'SELECT version,publication_version FROM products WHERE id=$1', [productId]);
  const guard = 'is_publish' in change ? { expected_publication_version: publication_version } : {};
  expectResponse(await shop.send('PUT', '/products/' + productId, shop.actor,
    { expected_version: version, ...guard, ...change }), 200);
}

async function waitForSku(source, pid) {
  const deadline = performance.now() + 5000;
  for (;;) {
    const [{ waiting }] = await source.query(`
      SELECT EXISTS (SELECT FROM pg_stat_activity WHERE datname=current_database()
        AND $1::int=ANY(pg_blocking_pids(pid))) AS waiting`, [pid]);
    if (waiting) break;
    assert.ok(performance.now() < deadline, 'The quote must wait for the SKU');
    await delay(15);
  }
}

export {
  address, cartOf, configApi, destination, editProduct, intent, origin, pilot, prepareShop,
  privateBody, profile, publishConfig, selection, session, storefront, tag, waitForSku,
};
