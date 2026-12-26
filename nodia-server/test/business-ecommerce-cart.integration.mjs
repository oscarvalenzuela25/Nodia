// EC-F1-10. Real HTTP DTOs, authority, publications, inventory and transactional receipts.
// The only override enables synthetic calculations and fixes the business calendar.
// Session, cart and quote lifetimes use the clock of the disposable PostgreSQL server.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  address, cartOf, configApi, destination, editProduct, intent, origin, pilot, prepareShop,
  privateBody, profile, publishConfig, selection, session, storefront, tag, waitForSku,
} from './fixtures/business-ecommerce-checkout.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { release, reserve } = await import('../dist/ecommerce/inventory/inventory.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { CartExpiryWorker } = await import('../dist/ecommerce/checkout/cart-expiry.worker.js');

async function checkConfiguration(a, b) {
  const delivery = configApi(a, 'delivery');
  const first = expectResponse(await delivery.get(), 200);
  assert.equal(first.version, '0');
  assert.equal(first.draft, null);
  assert.equal(first.publishedRevisionId, null);
  expectResponse(await delivery.get(b.actor), 404);
  const { businessId } = a.scope;
  const deliveryLocations = (shop, actor = shop.actor) => shop.send('GET',
    shop.path + '/delivery-config/locations?businessId=' + shop.scope.businessId, actor);
  const location = shop => ({ id: shop.delivery.locationId, code: profile.stores[shop.name].location,
    name: profile.stores[shop.name].location, isActive: true });
  await a.source.query(`INSERT INTO ecommerce_inventory_locations(id,business_id,code,name,is_active)
    VALUES ($1,$2,'inactive','Inactive',false)`, [randomUUID(), businessId]);
  const aLocations = await deliveryLocations(a);
  assert.deepEqual(expectResponse(aLocations, 200), { items: [location(a)] });
  assert.equal(aLocations.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(expectResponse(await deliveryLocations(b), 200), { items: [location(b)] });
  expectResponse(await deliveryLocations(a, b.actor), 404);
  await a.source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [businessId]);
  const grant = async capabilities => {
    const { version } = expectResponse(await a.current(), 200).store;
    expectResponse(await a.send('PUT', a.path + '/staff/4', a.actor,
      { businessId, expectedVersion: version, capabilities }, intent()), 200);
  };
  await grant(['store:read', 'store:manage']);
  assert.deepEqual(expectResponse(await delivery.get('4'), 200), first);
  assert.deepEqual(expectResponse(await deliveryLocations(a, '4'), 200), { items: [location(a)] });
  await grant(['store:read']);
  expectResponse(await delivery.get('4'), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await deliveryLocations(a, '4'), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await a.send('PUT', a.path + '/delivery-config', '4', {
    businessId, expectedVersion: '0', config: a.delivery,
  }, intent()), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await delivery.put('0', { ...a.delivery, locationId: b.delivery.locationId }), 400, 'CHECKOUT_CONFIG_SCOPE');
  expectResponse(await configApi(a, 'tax').put('0', b.tax), 400, 'CHECKOUT_CONFIG_SCOPE');
  const overlap = structuredClone(a.delivery);
  overlap.zones[1].communeCodes = overlap.zones[0].communeCodes;
  expectResponse(await delivery.put('0', overlap), 400);
  assert.deepEqual(expectResponse(await delivery.get(), 200), first);
  for (const shop of [a, b]) {
    const config = structuredClone(shop.delivery);
    if (shop === a) config.zones[0].carrierHandoff = { startTime: '07:00', endTime: '08:30' };
    const revision = await publishConfig(shop, 'delivery', config);
    const [published] = await shop.source.query('SELECT snapshot FROM ecommerce_checkout_config_revisions WHERE id=$1', [revision]);
    assert.deepEqual(published.snapshot, config);
    await assert.rejects(shop.source.query(
      "UPDATE ecommerce_checkout_config_revisions SET snapshot=snapshot||'{\"changed\":true}' WHERE id=$1", [revision]),
    /ecommerce:checkout_config_revision_immutable/);
    await publishConfig(shop, 'tax', shop.tax);
  }
}

async function checkSessions(a, b) {
  const noCart = await a.send('GET', storefront + '/cart', null, undefined, a.viewer);
  assert.equal(privateBody(noCart).cart, null);
  assert.ok(!noCart.headers.has('set-cookie'));
  const blocked = await a.send('POST', storefront + '/cart', null, {}, {
    ...a.viewer, ...intent(), Origin: origin(a),
  });
  expectResponse(blocked, 409, 'CHECKOUT_UNAVAILABLE');
  assert.deepEqual(await a.source.query('SELECT id FROM ecommerce_guest_sessions'), []);
  pilot.enabled = true;
  expectResponse(await a.send('GET', storefront + '/cart', null), 403);
  const browser = await session(a);
  const other = await session(a);
  // Even with the same merchant, a guest secret and CSRF token are bound together.
  expectResponse(await browser.send('POST', '/cart', {}, { ...intent(), Origin: origin(b) }), 403);
  expectResponse(await browser.send('POST', '/cart', {}, { ...intent(), 'X-CSRF-Token': other.csrf }), 403);
  expectResponse(await a.send('POST', storefront + '/cart', null, {}, { ...a.viewer, ...intent(),
    Origin: origin(a), 'X-CSRF-Token': browser.csrf,
  }), 403, 'GUEST_SESSION_REQUIRED');
  expectResponse(await browser.send('POST', '/cart', {}, {}), 400);
  expectResponse(await browser.send('POST', '/cart', { storeId: b.scope.storeId }, intent()), 400);
  assert.deepEqual(await a.source.query('SELECT id FROM ecommerce_carts'), []);
  const key = randomUUID();
  const created = await Promise.all([browser.create(key), browser.create(key)]);
  const [first, replay] = created.sort((x, y) => y.status - x.status);
  let cart = cartOf(first, 201);
  assert.deepEqual(cartOf(replay), cart);
  assert.deepEqual(cartOf(await browser.create()), cart);
  const otherCart = cartOf(await other.create(key), 201);
  assert.notEqual(otherCart.cartId, cart.cartId);
  const foreign = await session(b, { Cookie: browser.cookie });
  assert.ok(foreign.cookie !== browser.cookie);
  const foreignCart = cartOf(await foreign.create(key), 201);
  assert.notEqual(foreignCart.cartId, cart.cartId);
  const bread = a.lines['pan-500g'].variantId;
  expectResponse(await browser.put(bread, 1), 428, 'PRECONDITION_REQUIRED');
  expectResponse(await browser.put(bread, 1, 'W/' + tag(cart)), 412, 'VERSION_CONFLICT');
  expectResponse(await browser.put(b.lines['cojin-arena'].variantId, 1, tag(cart)), 404, 'VARIANT_NOT_FOUND');
  expectResponse(await browser.put(a.lines['leche-500ml'].variantId, 1, tag(cart)), 409, 'INVENTORY_INSUFFICIENT');
  for (const invalid of [0, 0.5, '1', 100]) expectResponse(await browser.put(bread, invalid, tag(cart)), 400);
  assert.deepEqual(cartOf(await browser.get()), cart);
  const [sessionRow] = await a.source.query(`
    SELECT s.secret_hash,EXTRACT(EPOCH FROM s.expires_at-s.created_at)::int AS session_ttl,
      EXTRACT(EPOCH FROM c.expires_at-c.created_at)::int AS cart_ttl
    FROM ecommerce_guest_sessions s JOIN ecommerce_carts c ON c.session_id=s.id WHERE c.id=$1`, [cart.cartId]);
  assert.ok(sessionRow.secret_hash !== browser.cookie.split('=')[1]);
  assert.equal(sessionRow.session_ttl, 86400);
  assert.equal(sessionRow.cart_ttl, 43200);

  const changes = await Promise.all([browser.put(bread, 1, tag(cart)), browser.put(bread, 2, tag(cart))]);
  const [winner, stale] = changes.sort((x, y) => x.status - y.status);
  expectResponse(stale, 412, 'VERSION_CONFLICT');
  const edited = cartOf(winner);
  assert.equal(BigInt(edited.version), BigInt(cart.version) + 1n);
  assert.equal(edited.lines.length, 1);
  assert.deepEqual(cartOf(await browser.get()), edited);
  assert.deepEqual(cartOf(await browser.create(key)), cart);
  expectResponse(await browser.remove(bread, tag(cart)), 412, 'VERSION_CONFLICT');
  cart = cartOf(await browser.remove(bread, tag(edited)));
  assert.deepEqual(cart.lines, []);
  assert.equal(cart.subtotalMinor, '0');
  assert.deepEqual(cartOf(await other.get()), otherCart);
  assert.deepEqual(cartOf(await foreign.get()), foreignCart);
  return { browser, other, foreign };
}

async function storedQuote(source, quoteId) {
  const [row] = await source.query(`
    SELECT cart_id,cart_version,fingerprint,policy_revision_ids,snapshot,
      sealed_address IS NOT NULL AS sealed,
      EXTRACT(EPOCH FROM expires_at-created_at)::int AS ttl
    FROM ecommerce_checkout_quotes WHERE id=$1`, [quoteId]);
  return row;
}

async function verifyAmounts(shop, guest) {
  const expected = profile.quotes.filter(item => item.store === shop.name);
  let cart = cartOf(await guest.get());
  for (const [code, quantity] of Object.entries(expected[0].items)) {
    cart = cartOf(await guest.put(shop.lines[code].variantId, quantity, tag(cart)));
  }
  assert.equal(cart.subtotalMinor, expected[0].totals.subtotal);
  assert.equal(cart.discountMinor, expected[0].totals.discount);
  assert.ok(cart.lines.every(line => line.availability === 'available'));
  const local = privateBody(await guest.options(cart.version));
  assert.equal(local.shippingStatus, 'destination_required');
  assert.equal(local.options.length, shop.delivery.pickup ? 1 : 0);
  for (const communeCode of ['C2', 'C3']) {
    const result = privateBody(await guest.options(cart.version, { ...destination, communeCode }));
    const excluded = shop.name === 'naranjo' && communeCode === 'C2';
    assert.equal(result.shippingStatus, excluded ? 'restricted' : 'uncovered');
    assert.deepEqual(result.options, local.options);
  }
  const delivery = privateBody(await guest.options(cart.version, destination));
  assert.equal(delivery.shippingStatus, 'available');
  assert.equal(delivery.options.length, expected.length);
  assert.ok(delivery.options.every(option => !Object.hasOwn(option, 'carrierHandoff')));
  const attempts = [];
  for (const example of expected) {
    const kind = example.method === profile.stores[shop.name].location ? 'pickup' : 'shipping';
    const option = delivery.options.find(item => item.kind === kind);
    assert.equal(option.feeMinor, example.totals.shipping);
    assert.deepEqual([option.promise.startDate, option.promise.endDate], example.dates);
    const payload = { cartVersion: cart.version, deliveryOptionId: option.deliveryOptionId, delivery: selection(option) };
    const key = randomUUID();
    const quote = privateBody(await guest.quote(payload, key), 201);
    assert.equal(quote.cartVersion, cart.version);
    assert.match(quote.fingerprint, /^[a-f0-9]{64}$/);
    assert.deepEqual(quote.delivery.promise, option.promise);
    assert.equal(quote.totals.currency, profile.currency);
    for (const [field, value] of Object.entries(example.totals)) assert.equal(quote.totals[field + 'Minor'], value);
    assert.equal(quote.lines.length, cart.lines.length);
    const stored = await storedQuote(shop.source, quote.quoteId);
    assert.equal(stored.cart_id, cart.cartId);
    assert.equal(stored.cart_version, cart.version);
    assert.equal(stored.fingerprint, quote.fingerprint);
    assert.deepEqual(stored.policy_revision_ids, quote.policyRevisionIds);
    assert.equal(quote.policyRevisionIds.terms, pilot.termsRevisionId);
    assert.deepEqual(stored.snapshot.summary, quote);
    assert.deepEqual(stored.snapshot.source.lines.map(item => item.quantityMillis),
      quote.lines.map(item => String(item.quantity * 1000)));
    assert.equal(stored.ttl, 300);
    assert.equal(stored.sealed, kind === 'shipping');
    assert.ok(!JSON.stringify(stored.snapshot).includes(address.street));
    attempts.push({ key, payload, quote, stored });
  }
  assert.deepEqual(cartOf(await guest.get()), cart);
  return attempts;
}

async function checkChanges(a, browser, shipping, pickup) {
  const { payload, key, quote, stored } = shipping;
  expectResponse(await browser.quote({ ...payload, delivery: { kind: 'shipping', address: {
    ...address, street: 'Calle Nueva QA',
  } } }, key), 409, 'IDEMPOTENCY_KEY_REUSED');
  expectResponse(await browser.quote({ ...payload, delivery: { kind: 'shipping', address: {
    ...address, communeCode: 'C2',
  } } }), 409, 'DELIVERY_OPTION_UNAVAILABLE');
  expectResponse(await browser.quote({ ...pickup.payload, delivery: { kind: 'pickup', pickupPointId: randomUUID() } }),
    409, 'DELIVERY_OPTION_UNAVAILABLE');
  expectResponse(await browser.quote({ ...payload, delivery: { ...payload.delivery, pickupPointId: randomUUID() } }), 400);
  expectResponse(await browser.quote({ ...payload, totalMinor: '1' }), 400);
  await assert.rejects(a.source.query("UPDATE ecommerce_checkout_quotes SET snapshot='{}' WHERE id=$1", [quote.quoteId]),
    /ecommerce:quote_immutable/);

  const sku = 'leche-1l';
  await editProduct(a, sku, { is_offer_enabled: false });
  const repriced = cartOf(await browser.get());
  assert.equal(repriced.discountMinor, '0');
  const regular = privateBody(await browser.quote(payload), 201);
  assert.equal(regular.totals.totalMinor, '8750');
  assert.notEqual(regular.fingerprint, quote.fingerprint);
  const next = structuredClone(a.delivery);
  next.zones[0].feeMinor = '2990';
  const revisionId = await publishConfig(a, 'delivery', next);
  expectResponse(await browser.quote(payload), 409, 'DELIVERY_OPTION_UNAVAILABLE');
  const changed = privateBody(await browser.options(repriced.version, destination)).options.find(o => o.kind === 'shipping');
  assert.notEqual(changed.deliveryOptionId, payload.deliveryOptionId);
  const amended = { ...payload, deliveryOptionId: changed.deliveryOptionId };
  const newRate = privateBody(await browser.quote(amended), 201);
  assert.equal(newRate.totals.totalMinor, '9750');
  assert.ok(Object.values(newRate.policyRevisionIds).includes(revisionId));

  const exempt = structuredClone(a.tax);
  exempt.classes[0].rateBps = 0;
  exempt.deliveryTaxBps = 0;
  const taxId = await publishConfig(a, 'tax', exempt);
  const zero = privateBody(await browser.quote(amended), 201);
  assert.equal(zero.totals.netMinor, zero.totals.totalMinor);
  assert.equal(zero.totals.taxMinor, '0');
  assert.ok(Object.values(zero.policyRevisionIds).includes(taxId));
  assert.deepEqual(await storedQuote(a.source, quote.quoteId), stored);
  assert.deepEqual(privateBody(await browser.quote(payload, key), 201), quote);

  await editProduct(a, sku, { stock: 2 });
  const current = cartOf(await browser.get());
  const milkLine = cart => cart.lines.find(line => line.variantId === a.lines[sku].variantId);
  assert.equal(milkLine(current).availability, 'insufficient');
  expectResponse(await browser.quote(amended), 409);
  await editProduct(a, sku, { is_publish: false });
  const withdrawn = cartOf(await browser.get());
  assert.equal(milkLine(withdrawn).availability, 'unavailable');
  assert.equal(milkLine(withdrawn).title, null);
  expectResponse(await browser.quote(amended), 409);
  const reduced = cartOf(await browser.remove(a.lines[sku].variantId, tag(withdrawn)));
  assert.equal(reduced.lines.length, 1);
  assert.equal(reduced.subtotalMinor, '2290');
  assert.deepEqual(privateBody(await browser.quote(payload, key), 201), quote);
  expectResponse(await browser.quote(amended), 412, 'VERSION_CONFLICT');
}

async function checkBudget(source, browser, other, cart) {
  const [{ session_id }] = await source.query('SELECT session_id FROM ecommerce_carts WHERE id=$1', [cart.cartId]);
  const bucket = createHash('sha256').update('session:' + session_id).digest('hex');
  // Avoid flooding the real HTTP server. Retry setup only if PostgreSQL rolled its minute during the request.
  for (let attempt = 0; ; attempt++) {
    const [{ start }] = await source.query(`
      WITH spent AS (
        UPDATE ecommerce_guest_budgets SET uses=120,window_start=date_trunc('minute',clock_timestamp())
        WHERE bucket=$1 RETURNING window_start
      ) SELECT window_start AS start FROM spent`, [bucket]);
    const response = await browser.get();
    if (response.status === 200 && !attempt) {
      const [{ advanced }] = await source.query('SELECT window_start>$2 AS advanced FROM ecommerce_guest_budgets WHERE bucket=$1',
        [bucket, start]);
      assert.ok(advanced);
      continue;
    }
    expectResponse(response, 429, 'CART_RATE_LIMIT');
    break;
  }
  assert.notEqual(cartOf(await other.get()).cartId, cart.cartId);
  await source.query("UPDATE ecommerce_guest_budgets SET window_start=window_start-interval '1 minute' WHERE bucket=$1", [bucket]);
  assert.deepEqual(cartOf(await browser.get()), cart);
}

async function checkExpiry(source, browser, other, shipping, pickup) {
  const { key, payload, quote } = shipping;
  const keeper = pickup.quote.quoteId;
  const old = cartOf(await browser.get());
  await checkBudget(source, browser, other, old);
  // Simulate the next slice's accepted state. Only the disposable test schema can age
  // immutable rows; restore enforcement before any HTTP request or worker runs.
  await source.transaction(async tx => {
    await tx.query(`UPDATE ecommerce_checkout_quotes SET status='accepted',accepted_order_id=$2 WHERE id=$1`,
      [keeper, randomUUID()]);
    await tx.query('ALTER TABLE ecommerce_checkout_quotes DISABLE TRIGGER ecommerce_quote_immutable');
    await tx.query(`UPDATE ecommerce_checkout_quotes SET created_at=clock_timestamp()-interval '6 minutes',
      expires_at=clock_timestamp()-interval '1 minute' WHERE id IN ($1,$2)`, [quote.quoteId, keeper]);
    await tx.query('ALTER TABLE ecommerce_checkout_quotes ENABLE TRIGGER ecommerce_quote_immutable');
  });
  await assert.rejects(source.query('DELETE FROM ecommerce_checkout_quotes WHERE id=$1', [keeper]),
    /ecommerce:quote_immutable/);
  const previous = cartOf(await other.get());
  const request = randomUUID();
  await source.query(`UPDATE ecommerce_carts SET status='checkout_locked',active_attempt_id=$2 WHERE id=$1`,
    [previous.cartId, request]);
  const locked = privateBody(await other.get()).cart;
  assert.equal(locked.activeAttemptId, request);
  expectResponse(await other.remove(randomUUID(), tag(locked)), 409, 'CART_LOCKED');
  await source.query(`UPDATE ecommerce_carts SET created_at=clock_timestamp()-interval '13 hours',
    expires_at=clock_timestamp()-interval '1 hour' WHERE id IN ($1,$2)`, [previous.cartId, shipping.stored.cart_id]);
  await Promise.all([new CartExpiryWorker(source, pilot).runBatch(), new CartExpiryWorker(source, pilot).runBatch()]);
  assert.equal(await storedQuote(source, quote.quoteId), undefined);
  assert.ok(await storedQuote(source, keeper));
  const [expired] = await source.query('SELECT status FROM ecommerce_carts WHERE id=$1', [shipping.stored.cart_id]);
  assert.equal(expired.status, 'expired');
  assert.equal(privateBody(await browser.get()).cart, null);
  assert.equal(privateBody(await other.get()).cart.activeAttemptId, request);
  expectResponse(await browser.quote(payload, key), 409, 'QUOTE_EXPIRED');
  const replacement = cartOf(await browser.create(), 201);
  assert.ok(BigInt(replacement.version) > BigInt(old.version));
  expectResponse(await browser.put(old.lines[0].variantId, 1, tag(old)), 412, 'VERSION_CONFLICT');
  assert.notEqual(replacement.cartId, shipping.stored.cart_id);
  assert.deepEqual(replacement.lines, []);
  await source.query(`UPDATE ecommerce_guest_sessions SET created_at=clock_timestamp()-interval '25 hours',
    expires_at=clock_timestamp()-interval '1 hour' WHERE id=(SELECT session_id FROM ecommerce_carts WHERE id=$1)`,
  [replacement.cartId]);
  expectResponse(await browser.create(), 403, 'GUEST_SESSION_REQUIRED');
  const fresh = await browser.get();
  assert.equal(privateBody(fresh).cart, null);
  assert.ok(fresh.headers.get('set-cookie')?.startsWith('__Host-nodia-cart='));
}

// The only reservation in this test belongs to an independent simulated order.
// Start a real quote before that transaction commits, while Product is locked.
async function checkCompetingHold(shop, guest, { payload, quote }) {
  const { source, scope } = shop;
  const holding = source.createQueryRunner();
  const reservationId = randomUUID();
  const key = randomUUID();
  let request;
  try {
    await holding.connect();
    await holding.startTransaction('READ COMMITTED');
    const [{ pid }] = await holding.query('SELECT pg_backend_pid() AS pid');
    await reserve(holding.manager, scope, {
      orderId: randomUUID(), checkoutAttemptId: randomUUID(), reservationId,
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      lines: [{ ...shop.lines['cojin-arena'], quantityMillis: '1000' }],
    });
    request = guest.quote(payload, key);
    request.catch(() => {});
    await waitForSku(source, pid);
    await holding.commitTransaction();
    expectResponse(await request, 409, 'INVENTORY_INSUFFICIENT');
  } finally {
    if (holding.isTransactionActive) await holding.rollbackTransaction();
    await holding.release();
    await request?.catch(() => {});
  }
  assert.equal(cartOf(await guest.get()).lines[0].availability, 'insufficient');
  await source.transaction(tx => release(tx, scope, { reservationId, reason: 'cancel', effectId: randomUUID() }));
  assert.deepEqual(privateBody(await guest.quote(payload, key), 201).totals, quote.totals);
  assert.deepEqual(await source.query('SELECT id,state FROM ecommerce_inventory_reservations'),
    [{ id: reservationId, state: 'released' }]);
}

// Expiry must be checked after waiting on inventory as well as when loading the cart.
async function checkClockAfterLock(shop, guest, { payload, stored }) {
  const { source } = shop;
  const holding = source.createQueryRunner();
  const key = randomUUID();
  let pending;
  try {
    await holding.connect();
    await holding.startTransaction('READ COMMITTED');
    const [{ pid }] = await holding.query('SELECT pg_backend_pid() AS pid FROM products WHERE id=$1 FOR UPDATE',
      [shop.lines['cojin-arena'].productId]);
    await source.query(`UPDATE ecommerce_carts SET expires_at=clock_timestamp()+interval '1.5 seconds'
      WHERE id=$1`, [stored.cart_id]);
    pending = guest.quote(payload, key);
    pending.catch(() => {});
    await waitForSku(source, pid);
    await source.query(`SELECT pg_sleep(greatest(0,extract(epoch FROM expires_at-clock_timestamp())))
      FROM ecommerce_carts WHERE id=$1`, [stored.cart_id]);
    await holding.commitTransaction();
    expectResponse(await pending, 409, 'CART_EXPIRED');
  } finally {
    if (holding.isTransactionActive) await holding.rollbackTransaction();
    await holding.release();
    await pending?.catch(() => {});
  }
  assert.equal(privateBody(await guest.get()).cart, null);
  assert.deepEqual(await source.query('SELECT cart_id FROM ecommerce_cart_receipts WHERE request_key=$1', [key]), []);
}

async function checkNoPurchase(source, shop, expectedAdjustments) {
  const bootstrap = expectResponse(await shop.send('GET', storefront + '/bootstrap', null, undefined, shop.viewer), 200);
  assert.equal(bootstrap.acceptsNewOrders, false);
  const [counts] = await source.query(`SELECT
    (SELECT count(*)::int FROM ecommerce_inventory_reservations) AS reservations,
    (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE kind NOT IN ('opening','manual_adjust')) AS movements,
    (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE kind='manual_adjust') AS adjustments,
    (SELECT count(*)::int FROM sales) AS sales,
    (SELECT count(*)::int FROM ecommerce_cart_receipts WHERE result::text LIKE $1) AS leaked`,
  ['%' + address.street + '%']);
  assert.deepEqual(counts, { reservations: 0, movements: 0, adjustments: expectedAdjustments, sales: 0, leaked: 0 });
}

await withBusinessHttpLab({
  database: 'ecommerce_cart_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  assert.equal(new CartPilot().enabled, false);
  // Historical lab uses stand-in order IDs before the order/attempt FKs. The attempts suite runs the full chain.
  source.migrations = source.migrations.filter(migration => Number((migration.name ?? migration.constructor.name).slice(-13)) <= 1794430000000);
  await source.runMigrations({ transaction: 'all' });
  const configMigration = source.migrations.find(entry => entry.name === 'CreateEcommerceCheckoutConfig1794420000000');
  const cartMigration = source.migrations.find(entry => entry.name === 'CreateEcommerceCarts1794430000000');
  await source.transaction(async tx => {
    await cartMigration.down(tx.queryRunner);
    await configMigration.down(tx.queryRunner);
    await configMigration.up(tx.queryRunner);
    await cartMigration.up(tx.queryRunner);
  });
  assert.deepEqual(await source.runMigrations({ transaction: 'all' }), []);
  await seedActors(source);
  const send = await startHttp({ overrides: [[CartPilot, pilot]] });
  const a = await prepareShop(source, send, '1', 'naranjo');
  const b = await prepareShop(source, send, '2', 'bruma');
  await checkConfiguration(a, b);
  console.log('Draft and published delivery and tax revisions isolated by store.');
  const { browser, other, foreign } = await checkSessions(a, b);
  console.log('Guest authority, replay, strong ETags and concurrent edits verified.');
  const [shipping, pickup] = await verifyAmounts(a, browser);
  const [bruma] = await verifyAmounts(b, foreign);
  console.log('Profile quotes matched for shipping A, pickup A, shipping B.');
  const [{ count }] = await source.query('SELECT count(*)::int AS count FROM ecommerce_checkout_quotes');
  assert.equal(count, profile.quotes.length);
  await checkNoPurchase(source, a, 0);
  await checkChanges(a, browser, shipping, pickup);
  await checkNoPurchase(source, a, 1); // The explicit stock adjustment in checkChanges.
  await checkCompetingHold(b, foreign, bruma);
  await checkClockAfterLock(b, foreign, bruma);
  await checkExpiry(source, browser, other, shipping, pickup);
  pilot.enabled = false;
  expectResponse(await browser.quote(shipping.payload), 409, 'CHECKOUT_UNAVAILABLE');
  await assert.rejects(source.transaction(tx => cartMigration.down(tx.queryRunner)), /cart_rollback_would_lose_data/);
  await assert.rejects(source.transaction(tx => configMigration.down(tx.queryRunner)), /config_rollback_would_lose_data/);
  console.log('Repricing, immutable snapshots, encrypted addresses, expiry and disabled purchase gate verified.');
});
