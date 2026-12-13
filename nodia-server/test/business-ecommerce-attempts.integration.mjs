// EC-F1-11. Compiled HTTP endpoints + real PostgreSQL. Payment preparation is local only.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  attempts, behindLock, behindSku, checkRollback, contact, expireQuote, launch, quoted,
} from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import {
  address, cartOf, editProduct, intent, origin, pilot, prepareShop, privateBody, profile, publishConfig, storefront, tag, waitForSku,
} from './fixtures/business-ecommerce-checkout.fixture.mjs';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { SaleModule } = await import('../dist/sale/sale.module.js');
const { BusinessCashModule } = await import('../dist/business-cash/business-cash.module.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { csrfToken, rotateGuestSecret } = await import('../dist/ecommerce/checkout/guest-session.js');
const { AttemptPilot, openCustomer } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { AttemptWorker } = await import('../dist/ecommerce/checkout/attempt.worker.js');
const { issueOrderAccess } = await import('../dist/ecommerce/checkout/attempt-access.js');
const { convert, expire } = await import('../dist/ecommerce/inventory/inventory.js');

const connections = new Map();
const payment = { connection: ({ storeId }) => connections.get(storeId) ?? null };
const path = id => attempts + '/' + id;
const observe = (context, id) => context.guest.send('GET', path(id));

function connect(shop) {
  connections.set(shop.scope.storeId, {
    connectionId: randomUUID(), credentialGeneration: 1, key: randomBytes(32), destination: 'https://payments.invalid/launch',
  });
}

async function checkAdmission(shipping, pickup, foreign) {
  const { submit, body, cart, shop, guest } = shipping;
  expectResponse(await submit(), 409, 'CHECKOUT_UNAVAILABLE');
  connect(shop);
  connect(foreign.shop);
  expectResponse(await submit(body, {}), 400);
  expectResponse(await submit(body, { ...intent(), Origin: origin(foreign.shop) }), 403);
  expectResponse(await submit(body, { ...intent(), 'X-CSRF-Token': pickup.guest.csrf }), 403);
  expectResponse(await submit({ ...body, totalMinor: '1' }), 400);
  expectResponse(await submit({ ...body, contact: { ...contact, email: 'invalid' } }), 400);
  expectResponse(await submit({ ...body, acceptedPolicyRevisionIds: {
    ...body.acceptedPolicyRevisionIds, terms: randomUUID(),
  } }), 409);
  expectResponse(await pickup.submit(body), 409, 'QUOTE_EXPIRED');
  expectResponse(await foreign.submit(body), 409, 'QUOTE_EXPIRED');
  assert.deepEqual(cartOf(await guest.get()), cart);
}

async function checkChanges(shop) {
  const sku = 'leche-1l';
  const current = await quoted(shop, { [sku]: 1 });
  // Both use the real HTTP mutation path. The checkout statement waits on the pending price edit.
  const [, stale] = await behindSku(shop, sku,
    () => editProduct(shop, sku, { is_offer_enabled: false }), current.submit);
  const { quote } = expectResponse(stale, 409, 'QUOTE_CHANGED');
  assert.equal(quote.totals.totalMinor, '3480');
  assert.notEqual(quote.quoteId, current.quote.quoteId);
  assert.notEqual(quote.fingerprint, current.quote.fingerprint);
  const [saved] = await shop.source.query('SELECT status,snapshot FROM ecommerce_checkout_quotes WHERE id=$1', [quote.quoteId]);
  assert.equal(saved.status, 'open');
  assert.deepEqual(saved.snapshot.summary, quote);
  const expired = await expireQuote(current);
  expectResponse(await current.submit({ ...current.body, quoteId: expired.quoteId }, intent()), 409, 'QUOTE_CHANGED');
  assert.equal(cartOf(await current.guest.get()).status, 'open');
  assert.deepEqual(await shop.source.query('SELECT id FROM ecommerce_orders'), []);
  await editProduct(shop, sku, { is_offer_enabled: true });
}

async function checkReceipt(context, receipt) {
  const { guest, cart, shop, quote, key } = context;
  const { orderId, attemptId, reservationExpiresAt, status } = receipt;
  assert.equal(status, 'preparing_payment');
  assert.deepEqual(Object.keys(receipt).sort(), ['attemptId', 'orderId', 'reservationExpiresAt', 'status']);
  const locked = privateBody(await guest.get()).cart;
  assert.equal(locked.activeAttemptId, attemptId);
  assert.equal(locked.status, 'checkout_locked');
  expectResponse(await guest.remove(cart.lines[0].variantId, tag(locked)), 409, 'CART_LOCKED');
  const collision = expectResponse(await context.submit(context.body, intent()), 409, 'CART_LOCKED');
  assert.equal(collision.activeAttemptId, attemptId);
  assert.equal(privateBody(await observe(context, attemptId)).status, status);
  const rows = await shop.source.query(`
    SELECT o.order_number,o.total_minor,o.snapshot,o.sealed_customer,r.result,
      a.reservation_expires_at,extract(epoch FROM a.reservation_expires_at-a.created_at)::int AS ttl,
      extract(epoch FROM a.launch_deadline-a.created_at)::int AS launch_ttl
    FROM ecommerce_orders o JOIN ecommerce_payment_attempts a ON a.order_id=o.id AND a.cart_id=o.cart_id
    JOIN ecommerce_payment_outbox t ON t.attempt_id=a.id AND t.status='ready'
    JOIN ecommerce_checkout_receipts r ON r.attempt_id=a.id AND r.request_key=$1
    JOIN ecommerce_inventory_reservations h ON h.id=a.reservation_id AND h.checkout_attempt_id=a.id
      AND h.order_id=o.id AND h.state='held' AND h.expires_at=a.reservation_expires_at
    JOIN ecommerce_checkout_quotes q ON q.id=o.quote_id AND q.accepted_order_id=o.id AND q.status='accepted' AND q.sealed_address IS NULL
    JOIN ecommerce_carts c ON c.id=o.cart_id AND c.session_id=o.session_id AND c.active_attempt_id=a.id
    WHERE o.business_id=$2 AND o.store_id=$3 AND o.id=$4 AND a.id=$5 AND c.id=$6 AND q.id=$7
      AND o.status='pending_payment' AND a.status='queued'`,
  [key, shop.scope.businessId, shop.scope.storeId, orderId, attemptId, cart.cartId, quote.quoteId]);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.deepEqual(row.result, receipt);
  assert.equal(row.total_minor, quote.totals.totalMinor);
  assert.equal(row.reservation_expires_at.toISOString(), reservationExpiresAt);
  assert.equal(row.ttl, 720);
  assert.equal(row.launch_ttl, 30);
  assert.deepEqual(row.snapshot.summary, quote);
  assert.deepEqual(row.snapshot.acceptedPolicyRevisionIds, quote.policyRevisionIds);
  assert.equal(row.snapshot.seller.storeId, shop.scope.storeId);
  assert.ok(row.sealed_customer.length > 28);
  const connection = payment.connection(shop.scope);
  const buyer = openCustomer(connection, shop.scope, orderId, row.sealed_customer);
  assert.deepEqual(buyer.contact, contact);
  assert.deepEqual(buyer.address, quote.delivery.kind === 'shipping' ? address : undefined);
  assert.throws(() => openCustomer(connection, shop.scope, randomUUID(), row.sealed_customer));
  for (const personal of [...Object.values(contact), address.street]) {
    assert.ok(!JSON.stringify(row.snapshot).includes(personal));
    assert.ok(!row.sealed_customer.includes(personal));
  }
  const lines = await shop.source.query(`
    SELECT l.variant_id,l.product_id,l.quantity_millis FROM ecommerce_order_lines l
    JOIN ecommerce_inventory_reservations h ON h.order_id=l.order_id
    JOIN ecommerce_inventory_reservation_lines s ON s.reservation_id=h.id
      AND s.variant_id=l.variant_id AND s.product_id=l.product_id AND s.quantity_millis=l.quantity_millis
    WHERE l.order_id=$1 ORDER BY l.variant_id`, [orderId]);
  assert.deepEqual(lines, cart.lines.map(line => ({
    variant_id: line.variantId, product_id: Object.values(shop.lines).find(s => s.variantId === line.variantId).productId,
    quantity_millis: String(line.quantity * 1000),
  })));
  await assert.rejects(shop.source.query('UPDATE ecommerce_orders SET total_minor=total_minor+1 WHERE id=$1',
    [orderId]), /ecommerce:order_immutable/);
  await assert.rejects(shop.source.query("UPDATE ecommerce_order_lines SET snapshot='{}' WHERE order_id=$1",
    [orderId]), /ecommerce:order_immutable/);
  return row.order_number;
}

async function checkRotation(context, receipt) {
  const { shop, guest, key } = context;
  const scope = { ...shop.scope, host: shop.viewer['X-Nodia-Storefront-Host'] };
  const rotated = await shop.source.transaction(tx => rotateGuestSecret(tx, scope, guest.cookie));
  const Cookie = '__Host-nodia-cart=' + rotated.secret;
  const headers = { Cookie, 'X-CSRF-Token': csrfToken(rotated), ...intent(key) };
  expectResponse(await observe(context, receipt.attemptId), 404);
  expectResponse(await context.submit(), 403);
  const access = privateBody(await guest.send('GET', path(receipt.attemptId), undefined, { Cookie }));
  assert.equal(access.orderId, receipt.orderId);
  assert.deepEqual(privateBody(await context.submit(context.body, headers), 202), receipt);
}

async function checkGrant(base, shipping, foreign, { orderId, attemptId }, other) {
  const { shop } = shipping;
  const token = await shop.source.transaction(tx => issueOrderAccess(tx, shop.scope, orderId));
  const redeem = target => target.send('POST', storefront + '/order-access/redeem', null, { token },
    { ...target.viewer, Origin: origin(target) });
  expectResponse(await redeem(foreign.shop), 404, 'ORDER_ACCESS_INVALID');
  const [ok, denied] = (await Promise.all([redeem(shop), redeem(shop)])).sort((a, b) => a.status - b.status);
  expectResponse(denied, 404, 'ORDER_ACCESS_INVALID');
  assert.deepEqual(privateBody(ok), { orderId });
  const set = ok.headers.get('set-cookie');
  assert.ok(set?.startsWith('__Host-nodia-order=') && !set.includes(token));
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=900']) assert.ok(set.includes(flag));
  const Cookie = set.split(';')[0];
  const read = (target, id) => target.send('GET', storefront + path(id), null, undefined, { ...target.viewer, Cookie });
  const limited = privateBody(await read(shop, attemptId));
  assert.equal(limited.orderId, orderId);
  assert.equal(limited.continueUrl, undefined);
  expectResponse(await read(shop, other.attemptId), 404);
  expectResponse(await read(foreign.shop, attemptId), 404);
  assert.equal((await launch(base, shipping, attemptId, { Cookie })).status, 403);
  await shop.source.query(`UPDATE ecommerce_order_access SET redeemed_at=clock_timestamp()-interval '16 minutes',
    session_expires_at=clock_timestamp()-interval '1 minute' WHERE order_id=$1`, [orderId]);
  expectResponse(await read(shop, attemptId), 404);
}

async function checkLaunch(base, shipping, pickup, foreign, receipt, other, crossStore) {
  const { shop, guest } = shipping;
  const { attemptId, orderId } = receipt;
  const relative = '/api/v1' + storefront + path(attemptId);
  const ready = privateBody(await observe(shipping, attemptId));
  assert.equal(ready.status, 'payment_ready');
  assert.equal(ready.continueUrl, relative + '/launch');
  assert.equal(ready.orderId, orderId);
  const readLaunch = await fetch(base + ready.continueUrl, {
    redirect: 'manual', headers: { ...shop.viewer, Cookie: guest.cookie }, signal: AbortSignal.timeout(8000),
  });
  assert.equal(readLaunch.status, 404);
  assert.ok(!(await readLaunch.text()).includes('token_ws'));
  for (const stranger of [pickup, foreign]) {
    expectResponse(await observe(stranger, attemptId), 404, 'ATTEMPT_NOT_FOUND');
    assert.equal((await launch(base, stranger, attemptId)).status, 404);
  }
  const wrongReturn = path(crossStore.attemptId) + '?orderId=' + orderId + '&attemptId=' + attemptId;
  expectResponse(await guest.send('GET', wrongReturn), 404);
  assert.equal((await launch(base, shipping, attemptId, { Origin: origin(foreign.shop) })).status, 403);
  assert.equal((await launch(base, shipping, attemptId, { 'Sec-Fetch-Mode': 'cors' })).status, 400);
  await checkGrant(base, shipping, foreign, receipt, other);
  await shop.source.query('UPDATE ecommerce_payment_attempts SET conflict=true WHERE id=$1', [attemptId]);
  assert.equal((await launch(base, shipping, attemptId)).status, 409);
  assert.equal(privateBody(await observe(shipping, attemptId)).status, 'attention_required');
  await shop.source.query('UPDATE ecommerce_payment_attempts SET conflict=false WHERE id=$1', [attemptId]);
  await shop.source.query("UPDATE ecommerce_payment_attempts SET destination='https://other.invalid' WHERE id=$1", [attemptId]);
  assert.equal((await launch(base, shipping, attemptId)).status, 409);
  await shop.source.query('UPDATE ecommerce_payment_attempts SET destination=$2 WHERE id=$1',
    [attemptId, payment.connection(shop.scope).destination]);
  const connection = payment.connection(shop.scope);
  connections.delete(shop.scope.storeId);
  assert.deepEqual(privateBody(await shipping.submit(), 202), receipt);
  assert.equal((await launch(base, shipping, attemptId)).status, 409);
  assert.equal(privateBody(await observe(shipping, attemptId)).continueUrl, undefined);
  connections.set(shop.scope.storeId, connection);
  const [first, replay] = (await Promise.all([
    launch(base, shipping, attemptId), launch(base, shipping, attemptId),
  ])).sort((a, b) => a.status - b.status);
  const html = privateBody(first);
  assert.match(first.headers.get('content-type'), /^text\/html/);
  assert.ok(first.headers.get('content-security-policy')?.includes('form-action'));
  assert.ok(html.includes('name="token_ws"') && html.includes(connection.destination));
  assert.ok(!Object.values(contact).some(value => html.includes(value)));
  privateBody(replay, 303);
  assert.equal(replay.headers.get('location'), relative);
  assert.ok(!replay.body.includes('token_ws'));
  const after = privateBody(await observe(shipping, attemptId));
  assert.equal(after.status, 'verifying_payment');
  assert.equal(after.continueUrl, undefined);
  assert.deepEqual(privateBody(await shipping.submit(), 202), receipt);
  const [stored] = await shop.source.query(`SELECT launch_issued_at IS NOT NULL AS launched,
    (SELECT count(*)::int FROM ecommerce_payment_outbox WHERE attempt_id=$1) AS tasks
    FROM ecommerce_payment_attempts WHERE id=$1`, [attemptId]);
  assert.deepEqual(stored, { launched: true, tasks: 1 });
}

// Age the attempt and inventory clocks together in the isolated lab.
async function due(source, attemptId) {
  const [{ reservation_id }] = await source.query(`
    WITH aged AS (
      UPDATE ecommerce_payment_attempts SET launch_deadline=clock_timestamp()-interval '12 minutes',
        reservation_expires_at=clock_timestamp()-interval '1 minute'
      WHERE id=$1 RETURNING reservation_id,reservation_expires_at
    ), changed AS (
      UPDATE ecommerce_inventory_reservations r SET created_at=aged.reservation_expires_at-interval '12 minutes',
        expires_at=aged.reservation_expires_at FROM aged WHERE r.id=aged.reservation_id RETURNING r.id
    ) SELECT id AS reservation_id FROM changed`, [attemptId]);
  return reservation_id;
}

async function checkExpiry(worker, context, receipt, sent) {
  const { shop, guest } = context;
  const { source, scope } = shop;
  const { attemptId, orderId } = receipt;
  const reservationId = await due(source, attemptId);
  // This exercises the inventory conversion boundary, without calling a payment processor.
  const conversion = source.transaction(tx => convert(tx, scope, { orderId, reservationId, effectId: randomUUID() }));
  await Promise.all([
    worker.expireBatch(), worker.expireBatch(),
    source.transaction(tx => expire(tx, scope, reservationId)),
    assert.rejects(conversion, error => error.getResponse?.().code === 'RESERVATION_EXPIRED'),
  ]);
  await worker.expireBatch();
  // Replay the inventory worker's stale candidate after checkout has also completed.
  await source.transaction(tx => expire(tx, scope, reservationId));
  const [hold] = await source.query(`
    SELECT state,(SELECT count(*)::int FROM ecommerce_inventory_effects e WHERE e.result->>'reservationId'=r.id::text
      AND e.operation IN ('release','expire')) AS releases
    FROM ecommerce_inventory_reservations r WHERE id=$1`, [reservationId]);
  assert.deepEqual(hold, { state: 'expired', releases: 1 });
  const cart = privateBody(await guest.get()).cart;
  const view = privateBody(await observe(context, attemptId));
  assert.equal(view.continueUrl, undefined);
  if (!sent) {
    assert.equal(view.status, 'expired');
    assert.equal(cart.status, 'open');
    assert.equal(cart.lastAttemptId, attemptId);
    assert.equal(cart.activeAttemptId, null);
    expectResponse(await context.submit(context.body, intent()), 409);
  } else {
    assert.equal(cart.status, 'checkout_locked');
    assert.equal(cart.activeAttemptId, attemptId);
    expectResponse(await context.submit(context.body, intent()), 409, 'CART_LOCKED');
    assert.equal(view.status, 'verifying_payment');
    await source.query("UPDATE ecommerce_payment_attempts SET observe_until=clock_timestamp()-interval '1 second' WHERE id=$1", [attemptId]);
    await worker.expireBatch();
    assert.equal(privateBody(await observe(context, attemptId)).status, 'attention_required');
  }
}

async function checkLease(worker, context) {
  const { source } = context.shop;
  const { attemptId } = privateBody(await context.submit(), 202);
  // The first worker has committed its claim and waits on the cart. The second
  // reclaims that same job while the first is still alive. Only the new lease may send.
  await behindLock(source, 'SELECT pg_backend_pid() AS pid FROM ecommerce_carts WHERE id=$1 FOR UPDATE',
    context.cart.cartId, () => worker.runBatch(), async () => {
      const [{ claimed }] = await source.query(`WITH lost AS (
        UPDATE ecommerce_payment_outbox SET lease_until=clock_timestamp()-interval '1 second'
        WHERE attempt_id=$1 AND status='leased' AND generation=1 AND dispatched_at IS NULL RETURNING id
      ) SELECT count(*)::int AS claimed FROM lost`, [attemptId]);
      assert.equal(claimed, 1);
      await worker.runBatch();
    });
  await worker.runBatch();
  const audit = await source.query(`
    SELECT j.generation,j.result FROM ecommerce_payment_job_attempts j
    JOIN ecommerce_payment_outbox t ON t.id=j.outbox_id AND t.status='completed'
    WHERE t.attempt_id=$1 AND j.finished_at IS NOT NULL ORDER BY j.generation`, [attemptId]);
  assert.deepEqual(audit, [{ generation: 1, result: 'lease_expired' }, { generation: 2, result: 'completed' }]);
  assert.equal(privateBody(await observe(context, attemptId)).status, 'payment_ready');
}

async function checkUnknown(worker, context) {
  const { source } = context.shop;
  const receipt = privateBody(await context.submit(), 202);
  await source.query(`WITH dispatched AS (UPDATE ecommerce_payment_outbox SET status='leased',generation=1,
    dispatched_at=clock_timestamp()-interval '1 minute',lease_until=clock_timestamp()-interval '1 second'
    WHERE attempt_id=$1 RETURNING id,generation
  ) INSERT INTO ecommerce_payment_job_attempts(outbox_id,generation) SELECT id,generation FROM dispatched`, [receipt.attemptId]);
  await Promise.all([worker.runBatch(), worker.runBatch()]);
  await worker.runBatch();
  const [row] = await source.query(`
    SELECT t.status,t.generation,a.sealed_token IS NULL AS missing
    FROM ecommerce_payment_outbox t JOIN ecommerce_payment_attempts a ON a.id=t.attempt_id
    JOIN ecommerce_payment_job_attempts j ON j.outbox_id=t.id AND j.result='uncertain' AND j.finished_at IS NOT NULL
    WHERE t.attempt_id=$1`, [receipt.attemptId]);
  assert.deepEqual(row, { status: 'uncertain', generation: 1, missing: true });
  const view = privateBody(await observe(context, receipt.attemptId));
  assert.equal(view.continueUrl, undefined);
  assert.equal(view.status, 'attention_required');
  expectResponse(await context.submit(context.body, intent()), 409, 'CART_LOCKED');
}

async function checkLastUnit(shop, worker) {
  const { source, scope: { businessId } } = shop;
  const sku = 'bandeja';
  const { productId, variantId } = shop.lines[sku];
  const read = async () => {
    const [row] = await source.query(`
      SELECT (p.stock*1000)::int AS stock,
        (SELECT coalesce(sum(l.quantity_millis),0)::int FROM ecommerce_inventory_reservation_lines l
          JOIN ecommerce_inventory_reservations r ON r.id=l.reservation_id AND r.state='held'
          WHERE l.product_id=p.id) AS held,
        (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE product_id=p.id AND kind='pos_sale') AS sales
      FROM products p WHERE p.business_id=$1 AND p.id=$2`, [businessId, productId]);
    return row;
  };
  const one = await quoted(shop, { [sku]: 1 });
  const two = await quoted(shop, { [sku]: 1, 'cojin-oliva': 1 });
  const [winner, loser] = await behindSku(shop, sku, one.submit, two.submit);
  const first = privateBody(winner, 202);
  assert.deepEqual(expectResponse(loser, 409, 'INVENTORY_UNAVAILABLE').variantIds, [variantId]);
  assert.deepEqual(await read(), { stock: 1000, held: 1000, sales: 0 });
  assert.deepEqual(await source.query('SELECT id FROM ecommerce_orders WHERE cart_id=$1', [two.cart.cartId]), []);
  await checkExpiry(worker, one, first, false);
  assert.deepEqual(await read(), { stock: 1000, held: 0, sales: 0 });

  const [{ version }] = await source.query('SELECT version FROM products WHERE id=$1', [productId]);
  const sale = {
    request_key: randomUUID(), payment_method: 'cash',
    items: [{ product_id: productId, quantity: 1, expected_product_version: version, expected_unit_price: '24990' }],
  };
  const pos = () => shop.send('POST', '/businesses/' + businessId + '/sales/checkout', shop.actor, sale);
  const [webFirst, denied] = await behindSku(shop, sku, two.submit, pos);
  assert.equal(expectResponse(denied, 409).message, 'business:sale_stock_reserved');
  assert.deepEqual(await read(), { stock: 1000, held: 1000, sales: 0 });
  await checkExpiry(worker, two, privateBody(webFirst, 202), false);
  const three = await quoted(shop, { [sku]: 1 });
  const [posFirst, unavailable] = await behindSku(shop, sku, pos, three.submit);
  assert.equal(expectResponse(posFirst, 201).status, 'completed');
  assert.deepEqual(expectResponse(unavailable, 409, 'INVENTORY_UNAVAILABLE').variantIds, [variantId]);
  assert.deepEqual(await read(), { stock: 0, held: 0, sales: 1 });
  assert.deepEqual(await source.query('SELECT id FROM ecommerce_orders WHERE cart_id=$1', [three.cart.cartId]), []);
}

// The synthetic confirmation is restricted to this transaction. Simulate a competing
// writer that owns the locks before the expiry worker and converts a still-valid hold.
async function checkConversion(context, receipt, worker) {
  const { shop, cart, guest } = context;
  const { source, scope } = shop;
  const { orderId, attemptId } = receipt;
  await source.query("UPDATE ecommerce_payment_attempts SET launch_deadline=clock_timestamp()-interval '1 second' WHERE id=$1",
    [attemptId]);
  let expiration;
  try {
    await source.transaction(async tx => {
      const [{ pid }] = await tx.query('SELECT pg_backend_pid() AS pid FROM ecommerce_carts WHERE id=$1 FOR UPDATE', [cart.cartId]);
      await tx.query('SELECT id FROM ecommerce_orders WHERE id=$1 FOR UPDATE', [orderId]);
      const [{ reservation_id }] = await tx.query('SELECT reservation_id FROM ecommerce_payment_attempts WHERE id=$1 FOR UPDATE',
        [attemptId]);
      expiration = worker.expireBatch();
      expiration.catch(() => {});
      await waitForSku(source, pid);
      await convert(tx, scope, { orderId, reservationId: reservation_id, effectId: randomUUID() });
      await tx.query("UPDATE ecommerce_payment_attempts SET status='confirmed' WHERE id=$1", [attemptId]);
      await tx.query("UPDATE ecommerce_orders SET status='confirmed' WHERE id=$1", [orderId]);
      await tx.query(`UPDATE ecommerce_carts SET status='converted',active_attempt_id=NULL,last_attempt_id=$2
        WHERE id=$1`, [cart.cartId, attemptId]);
    });
  } finally {
    await expiration;
  }
  await worker.expireBatch();
  assert.equal(privateBody(await observe(context, attemptId)).status, 'confirmed');
  const positions = await source.query(`
    SELECT r.state,m.product_id,m.delta_millis,m.after_millis FROM ecommerce_inventory_reservations r
    JOIN ecommerce_inventory_movements m ON m.origin_id=r.order_id AND m.kind='checkout_capture'
    WHERE r.order_id=$1`, [orderId]);
  assert.deepEqual(positions, [{
    state: 'converted', product_id: shop.lines['cojin-arena'].productId, delta_millis: '-3000', after_millis: '0',
  }]);
  const replacement = cartOf(await guest.create(), 201);
  assert.notEqual(replacement.cartId, cart.cartId);
  assert.equal(privateBody(await observe(context, attemptId)).status, 'confirmed');
  await source.query(`UPDATE ecommerce_guest_sessions SET created_at=clock_timestamp()-interval '25 hours',
    expires_at=clock_timestamp()-interval '1 hour' WHERE id=(SELECT session_id FROM ecommerce_orders WHERE id=$1)`, [orderId]);
  expectResponse(await observe(context, attemptId), 404);
  expectResponse(await context.submit(), 403);
}

await withBusinessHttpLab({
  database: 'ecommerce_attempts_test', seedAuthority: false, modules: [EcommerceModule, ProductModule, SaleModule, BusinessCashModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  // Exercise this migration's rollback before installing any subsequent foreign keys.
  const migrations = source.migrations;
  source.migrations = migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794440000000);
  await source.runMigrations({ transaction: 'all' });
  const migration = source.migrations.find(m => m.name === 'CreateEcommerceOrders1794440000000');
  await source.transaction(async tx => {
    await migration.down(tx.queryRunner);
    await migration.up(tx.queryRunner);
  });
  assert.deepEqual(await source.runMigrations({ transaction: 'all' }), []);
  // Exercise the current application against the expanded order schema after the historical rollback check.
  source.migrations = migrations;
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  let app;
  pilot.enabled = true;
  const send = await startHttp({
    overrides: [[CartPilot, pilot], [AttemptPilot, payment]],
    configureApp: instance => { app = instance; },
  });
  const worker = app.get(AttemptWorker);
  const a = await prepareShop(source, send, '1', 'naranjo');
  const b = await prepareShop(source, send, '2', 'bruma');
  for (const shop of [a, b]) {
    await publishConfig(shop, 'delivery', shop.delivery);
    await publishConfig(shop, 'tax', shop.tax);
    assert.equal(new AttemptPilot().connection(shop.scope), null);
    connect(shop);
  }
  await checkChanges(a);
  connections.clear();
  const key = randomUUID();
  const shipping = await quoted(a, profile.quotes[0].items, 'shipping', key);
  const pickup = await quoted(a, profile.quotes[1].items, 'pickup', key);
  const foreign = await quoted(b, profile.quotes[2].items, 'shipping', key);
  await checkAdmission(shipping, pickup, foreign);
  await checkRollback(shipping);
  console.log('Verified authority, price race, expired quote, rollback before reservation and at commit.');

  // Discard the first body after the server commits. A retry must recover these same IDs.
  const lost = await fetch(await app.getUrl() + '/api/v1' + storefront + attempts, {
    method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify(foreign.body),
    headers: { ...b.viewer, Origin: origin(b), Cookie: foreign.guest.cookie, 'X-CSRF-Token': foreign.guest.csrf,
      ...intent(key), 'Content-Type': 'application/json' },
  });
  assert.equal(lost.status, 202);
  await lost.body.cancel();
  const committed = await source.query('SELECT id,order_id FROM ecommerce_payment_attempts WHERE cart_id=$1', [foreign.cart.cartId]);
  const created = await Promise.all([shipping.submit(), shipping.submit(), pickup.submit(), foreign.submit()]);
  const [first, replay, second, third] = created.map(response => privateBody(response, 202));
  assert.deepEqual(committed, [{ id: third.attemptId, order_id: third.orderId }]);
  assert.deepEqual(replay, first);
  assert.deepEqual(privateBody(await shipping.submit(), 202), first);
  expectResponse(await shipping.submit({ ...shipping.body, contact: { ...contact, name: 'Different Buyer' } }),
    409, 'IDEMPOTENCY_KEY_REUSED');
  const numbers = await Promise.all([
    checkReceipt(shipping, first), checkReceipt(pickup, second), checkReceipt(foreign, third),
  ]);
  assert.notEqual(numbers[0], numbers[1]);
  const [counts] = await source.query(`SELECT
    (SELECT count(*)::int FROM ecommerce_orders) AS orders,
    (SELECT count(*)::int FROM ecommerce_payment_attempts) AS attempts,
    (SELECT count(*)::int FROM ecommerce_payment_outbox) AS tasks,
    (SELECT count(*)::int FROM ecommerce_checkout_receipts) AS receipts,
    (SELECT count(*)::int FROM ecommerce_inventory_reservations) AS holds`);
  assert.deepEqual(counts, { orders: 3, attempts: 3, tasks: 3, receipts: 3, holds: 3 });
  console.log('Verified duplicate and lost responses, independent sessions and stores, itemized holds and encrypted data.');
  // A reference from the other store cannot be substituted, even by a direct SQL write.
  await assert.rejects(source.query('UPDATE ecommerce_carts SET last_attempt_id=$2 WHERE id=$1',
    [shipping.cart.cartId, third.attemptId]), error => error.constraint === 'ecommerce_cart_last_attempt');
  await assert.rejects(source.query('UPDATE ecommerce_inventory_reservations SET order_id=$2 WHERE checkout_attempt_id=$1',
    [first.attemptId, third.orderId]), error => error.constraint === 'ecommerce_hold_attempt');
  await Promise.all([worker.runBatch(), worker.runBatch()]);
  await worker.runBatch();
  await checkLaunch(await app.getUrl(), shipping, pickup, foreign, first, second, third);
  await checkRotation(pickup, second);
  await checkConversion(foreign, third, worker);
  await checkExpiry(worker, shipping, first, true);
  console.log('Verified exclusive launch, observation-only access, session loss, conversion and expiry.');
  await checkLastUnit(b, worker);
  await checkLease(worker, await quoted(b, { 'cojin-oliva': 1 }));
  await checkUnknown(worker, await quoted(b, { 'cojin-oliva': 1 }));
  console.log('Verified last unit with web/web and both web/POS lock orders, expired leases before and after dispatch.');
  for (const shop of [a, b]) {
    const bootstrap = expectResponse(await send('GET', storefront + '/bootstrap', null, undefined, shop.viewer), 200);
    assert.equal(bootstrap.acceptsNewOrders, false);
  }
  await assert.rejects(source.transaction(tx => migration.down(tx.queryRunner)), /ecommerce:orders_not_empty/);
});
