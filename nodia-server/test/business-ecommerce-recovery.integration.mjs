// EC-F1-19. A cold restore of an in-flight checkout in two disposable PostgreSQL databases.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { quoted, attempts } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import { admin, prepareCommunicationsLab, purchase, response } from './fixtures/business-ecommerce-communications.fixture.mjs';
import { intent, origin, pilot, privateBody, storefront } from './fixtures/business-ecommerce-checkout.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { AttemptWorker } = await import('../dist/ecommerce/checkout/attempt.worker.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { AttemptPilot, openFintocSession } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { FintocHttp, FintocTestConnections } = await import('../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');
const { FintocReconciliation } = await import('../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js');
const { FintocSettlement } = await import('../dist/ecommerce/checkout/fintoc/fintoc-settlement.js');

const fixture = database => ({
  database, seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
});

function postgres(container, database, executable, options, input) {
  // Use only the two disposable Docker databases created by this regression.
  assert.ok(database === 'ecommerce_recovery_source' || database === 'ecommerce_recovery_target');
  assert.ok(typeof container === 'string'
    && container.startsWith('template_nodia_' + database + '_')
    && /_[a-f0-9]{32}$/.test(container));
  // Raw archive bytes go through pipes, including on Windows. No backup file or connection string leaves the lab.
  if (input === undefined) {
    return execFileSync('docker', ['exec', container, executable, '--username', database, '--dbname', database, ...options],
      { maxBuffer: 32 * 1024 * 1024, timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  return execFileSync('docker', ['exec', '-i', container, executable, '--username', database, '--dbname', database, ...options],
    { input, maxBuffer: 32 * 1024 * 1024, timeout: 30_000, stdio: ['pipe', 'pipe', 'pipe'] });
}

async function state(source, orderId) {
  const [row] = await source.query(SQL_FACTS, [orderId]);
  assert.ok(row);
  return row;
}

const SQL_FACTS = `
  SELECT o.status AS order, a.status AS attempt, r.state AS reservation,
    (SELECT count(*)::int FROM ecommerce_fintoc_dispatches WHERE attempt_id=a.id) AS dispatches,
    (SELECT coalesce(sum(amount_minor), 0)::text FROM ecommerce_fintoc_captures WHERE attempt_id=a.id) AS captured,
    (SELECT count(*)::int FROM ecommerce_fintoc_captures WHERE attempt_id=a.id) AS captures,
    (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE origin_id=o.id AND kind='checkout_capture') AS stock_writes,
    (SELECT count(*)::int FROM ecommerce_notifications WHERE order_id=o.id AND kind='order_confirmed') AS messages
  FROM ecommerce_orders o
  JOIN ecommerce_payment_attempts a ON a.order_id=o.id
  JOIN ecommerce_inventory_reservations r ON r.id=a.reservation_id
  WHERE o.id=$1`;

async function due(source, id) {
  // Advance only the local observation timer. The simulator and the reservation keep their actual clocks.
  await source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp() WHERE attempt_id=$1", [id]);
}

const lab = await startCheckoutLab();
let snapshot;
let saved;
try {
  await withBusinessHttpLab(fixture('ecommerce_recovery_source'), async ({ source, container, startHttp }) => {
    await source.runMigrations({ transaction: 'all' });
    await seedActors(source);
    const { a, b, cart } = await prepareCommunicationsLab(source, startHttp, lab);
    const independent = await purchase(b, 'cojin-arena', 1);

    const checkout = await quoted(a.shop, { 'leche-1l': 2 });
    const receipt = privateBody(await checkout.submit(), 202);
    const { orderId, attemptId } = receipt;
    await a.app.get(AttemptWorker).runBatch();
    const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [attemptId]);
    const session = openFintocSession(a.connection, attemptId, check.sealed_session);
    const payment = a.account.startPayment(session, 'card');
    a.account.advancePayment(payment, 'pending');
    await due(source, attemptId);
    assert.equal(await a.app.get(FintocReconciliation).runOne(), 'scheduled');

    const before = await state(source, orderId);
    assert.equal(before.order, 'pending_payment');
    assert.equal(before.reservation, 'held');
    assert.equal(before.dispatches, 1);
    assert.equal(before.captures + before.stock_writes + before.messages, 0);
    const other = await state(source, independent.orderId);
    assert.equal(other.captures, 1);
    assert.equal(other.reservation, 'converted');
    const migrationCount = (await source.query('SELECT count(*)::int AS count FROM migrations'))[0].count;
    const [history] = await source.query('SELECT count(*)::int AS reads FROM ecommerce_fintoc_reads WHERE attempt_id=$1', [attemptId]);
    assert.equal(history.reads, 1);
    cart.enabled = false;
    await due(source, attemptId);
    snapshot = postgres(container, 'ecommerce_recovery_source', 'pg_dump', ['--format=custom', '--no-owner', '--no-privileges']);
    assert.equal(snapshot.subarray(0, 5).toString('ascii'), 'PGDMP');
    saved = { a, b, receipt, otherId: independent.orderId, payment, before, other, migrationCount,
      guestCookie: checkout.guest.cookie, csrf: checkout.guest.csrf, amount: checkout.quote.totals.totalMinor,
      requestKey: checkout.key, requestBody: checkout.body };
  });

  // The first Nest runtime and its database have already closed. The external result changes during that outage.
  const { a, b, receipt, otherId, payment, before, other, guestCookie, csrf, migrationCount, amount,
    requestKey, requestBody } = saved;
  const { orderId, attemptId } = receipt;
  const originalCreations = lab.counters.created;
  a.account.advancePayment(payment, 'succeeded');
  await withBusinessHttpLab(fixture('ecommerce_recovery_target'), async ({ source, container, startHttp }) => {
    postgres(container, 'ecommerce_recovery_target', 'pg_restore', ['--no-owner', '--no-privileges', '--single-transaction', '--exit-on-error'], snapshot);
    assert.deepEqual(await source.runMigrations({ transaction: 'all' }), []);
    assert.equal((await source.query('SELECT count(*)::int AS count FROM migrations'))[0].count, migrationCount);
    assert.deepEqual(await state(source, orderId), before);
    assert.deepEqual(await state(source, otherId), other);

    const stores = new Map([a, b].map(store => [store.shop.scope.storeId, store]));
    let app;
    const send = await startHttp({
      overrides: [
        [CartPilot, { ...pilot, enabled: false }],
        [AttemptPilot, { connection: scope => stores.get(scope.storeId)?.connection ?? null }],
        [FintocTestConnections, { find: scope => stores.get(scope.storeId)?.binding ?? null }],
        [FintocHttp, { send: lab.transport }],
      ],
      configureApp: instance => { app = instance; },
    });
    const shop = { ...a.shop, source, send };
    for (const store of [a, b]) {
      const config = response(await send('GET', storefront + '/bootstrap', null, undefined, store.shop.viewer));
      assert.equal(config.acceptsNewOrders, false);
    }
    const guest = (method, path, body, headers) => send(method, storefront + path, null, body,
      { ...shop.viewer, Cookie: guestCookie, Origin: origin(shop), 'X-CSRF-Token': csrf, ...headers });
    const detail = () => guest('GET', '/orders/' + orderId);
    assert.equal(privateBody(await detail()).orderState, 'pending_payment');
    assert.equal(privateBody(await guest('GET', attempts + '/' + attemptId)).status, 'verifying_payment');
    response(await guest('POST', '/cart', {}, intent()), 409, 'CHECKOUT_UNAVAILABLE');
    assert.deepEqual(privateBody(await guest('POST', attempts, requestBody, intent(requestKey)), 202), receipt);
    response(await guest('POST', attempts, requestBody, intent()), 409, 'CHECKOUT_UNAVAILABLE');

    const read = app.get(FintocReconciliation);
    const settle = app.get(FintocSettlement);
    a.account.failNextRead();
    assert.equal(await read.runOne(), 'scheduled');
    assert.equal(await settle.runOne(), 'waiting');
    assert.deepEqual(await state(source, orderId), before);

    await due(source, attemptId);
    assert.deepEqual((await Promise.all([read.runOne(), read.runOne()])).sort(), ['idle', 'observed']);
    assert.deepEqual((await Promise.all([settle.runOne(), settle.runOne()])).sort(), ['confirmed', 'idle']);
    assert.equal(await settle.runOne(), 'idle');
    assert.deepEqual(await state(source, orderId), {
      order: 'confirmed', attempt: 'confirmed', reservation: 'converted', dispatches: 1,
      captured: amount, captures: 1, stock_writes: 1, messages: 1,
    });
    assert.equal(lab.counters.created, originalCreations);
    assert.deepEqual(await state(source, otherId), other);
    const customer = privateBody(await detail());
    assert.equal(customer.orderState, 'confirmed');
    assert.equal(customer.totals.totalMinor, amount);
    response(await send('GET', storefront + '/orders/' + orderId, null, undefined,
      { ...b.shop.viewer, Cookie: guestCookie }), 404, 'ORDER_NOT_FOUND');
    const operator = response(await admin(shop, orderId).read('', '3'));
    assert.equal(operator.paymentState, 'paid');
    assert.equal(operator.totals.totalMinor, amount);
    console.log(JSON.stringify({ case: 'EC-QA-22', postgresMajor: 16, migrationCount,
      archiveBytes: snapshot.length, checkoutSessionsCreatedAfterRestore: 0,
      captures: 1, inventoryDebits: 1, confirmationNotices: 1,
      originalReceiptReplayed: true, scopedGuestAndMarketReads: true, unavailableReadRecovered: true, purchasesDisabled: true }));
  });
} finally {
  await lab.close();
}
