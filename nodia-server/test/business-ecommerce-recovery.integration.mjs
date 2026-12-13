// EC-QA-22. Cold restore and scoped reconciliation for two stores in disposable PostgreSQL databases.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { quoted, attempts } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import { admin, instant, prepareCommunicationsLab, purchase, response } from './fixtures/business-ecommerce-communications.fixture.mjs';
import { intent, origin, pilot, privateBody, storefront } from './fixtures/business-ecommerce-checkout.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { RefundWorker } = await import('../dist/ecommerce/aftercare/refund-worker.js');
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

async function catalog({ send, viewer, lines }) {
  const config = response(await send('GET', storefront + '/bootstrap', null, undefined, viewer));
  assert.equal(config.acceptsNewOrders, false);
  const published = response(await send('GET', storefront + '/listings?page=1', null, undefined, viewer));
  assert.deepEqual(published.items.map(item => item.slug).sort(), Object.keys(lines).sort());
  return published;
}

async function stock(source, { businessId, storeId }) {
  return source.query(`
    SELECT p.id::text AS "productId", pos.location_id AS "locationId", pos.enrollment_state AS enrollment,
      (p.stock*1000)::bigint::text AS balance,
      (SELECT coalesce(sum(l.quantity_millis),0)::text
        FROM ecommerce_inventory_reservation_lines l JOIN ecommerce_inventory_reservations r ON r.id=l.reservation_id
        WHERE l.business_id=p.business_id AND l.store_id=$2 AND l.location_id=pos.location_id
          AND l.product_id=p.id AND r.state='held') AS held
    FROM products p JOIN ecommerce_inventory_positions pos ON pos.business_id=p.business_id AND pos.product_id=p.id
    WHERE p.business_id=$1 ORDER BY p.id`, [businessId, storeId]);
}

async function refundState(source, id) {
  const [row] = await source.query(`
    SELECT r.status, r.amount::text, r.provider_refund_id AS "providerId", l.amount::text AS credited,
      (SELECT count(*)::int FROM ecommerce_order_notices WHERE order_id=r.order_id AND kind='refund_confirmed') AS notices
    FROM ecommerce_refunds r LEFT JOIN ecommerce_refund_ledger l ON l.refund_id=r.id WHERE r.id=$1`, [id]);
  return row;
}

async function startRefund(order) {
  const { shop, payment, store: { account, app }, read, write } = order;
  const advance = async (step, current, fields = {}) =>
    response(await write('/fulfillment/' + step, { ...fields, expectedVersion: current.version }));
  const preparing = await advance('start', response(await read()));
  const dispatched = await advance('dispatch', preparing, { carrier: 'Operador local', trackingCode: 'LAB-022' });
  await advance('deliver', dispatched, { occurredAt: await instant(shop.source) });

  account.finance(payment, { fee: 0, balance: 0, refundFee: 0 });
  const detail = response(await read());
  const quote = response(await write('/refunds/quotes', {
    expectedVersion: detail.version, lines: [{ orderLineId: detail.lines[0].orderLineId, quantity: 1 }],
    includeShipping: false, reason: 'Reembolso sintético de recuperación',
  }), 201);
  const { refundId } = response(await write('/refunds', {
    expectedVersion: quote.orderVersion, refundQuoteId: quote.refundQuoteId,
  }), 202);
  assert.equal(await app.get(RefundWorker).runOne(), 'pending');
  const remote = account.statement(payment).refunds;
  assert.equal(remote.length, 1);
  assert.equal(remote[0].amount, Number(quote.amount));
  return { id: refundId, amount: quote.amount, providerId: remote[0].id };
}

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
    const refund = await startRefund(independent);
    const pendingRefund = { status: 'pending', amount: refund.amount, providerId: refund.providerId, credited: null, notices: 0 };
    assert.deepEqual(await refundState(source, refund.id), pendingRefund);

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
    const readHistorySql = 'SELECT count(*)::int AS reads FROM ecommerce_fintoc_reads WHERE attempt_id=$1';
    assert.deepEqual(await source.query(readHistorySql, [attemptId]), [{ reads: 1 }]);
    cart.enabled = false;
    await due(source, attemptId);
    await source.query('UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp() WHERE refund_id=$1', [refund.id]);
    const catalogs = await Promise.all([catalog(a.shop), catalog(b.shop)]);
    const balances = await Promise.all([stock(source, a.shop.scope), stock(source, b.shop.scope)]);
    const productId = a.shop.lines['leche-1l'].productId;
    assert.equal(balances[0].find(row => row.productId === productId).held, '2000');

    const dumpStartedAt = performance.now();
    snapshot = postgres(container, 'ecommerce_recovery_source', 'pg_dump', ['--format=custom', '--no-owner', '--no-privileges']);
    const dumpFinishedAt = performance.now();
    assert.equal(snapshot.subarray(0, 5).toString('ascii'), 'PGDMP');
    saved = { a, b, receipt, otherId: independent.orderId, payment, before, other, migrationCount,
      balances, catalogs, productId, refund, pendingRefund, refundPayment: independent.payment,
      guestCookie: checkout.guest.cookie, csrf: checkout.guest.csrf, amount: checkout.quote.totals.totalMinor,
      requestKey: checkout.key, requestBody: checkout.body, dumpStartedAt, dumpFinishedAt, readHistorySql,
      outageStartedAt: performance.now() };
  });

  // The first Nest runtime and its database have already closed. Both provider outcomes change during the outage.
  const sourceOfflineAt = performance.now();
  const { a, b, receipt, otherId, payment, before, other, guestCookie, csrf, migrationCount, amount, balances,
    catalogs, refund, pendingRefund, refundPayment, productId, dumpStartedAt, dumpFinishedAt, outageStartedAt,
    readHistorySql, requestKey, requestBody } = saved;
  const { orderId, attemptId } = receipt;
  const originalCreations = lab.counters.created;
  a.account.advancePayment(payment, 'succeeded');
  assert.equal(b.account.advanceRefund(refund.providerId, 'succeeded'), 'succeeded');
  await withBusinessHttpLab(fixture('ecommerce_recovery_target'), async ({ source, container, startHttp }) => {
    const restoreStartedAt = performance.now();
    postgres(container, 'ecommerce_recovery_target', 'pg_restore', ['--no-owner', '--no-privileges', '--single-transaction', '--exit-on-error'], snapshot);
    const restoreFinishedAt = performance.now();
    assert.deepEqual(await source.runMigrations({ transaction: 'all' }), []);
    assert.equal((await source.query('SELECT count(*)::int AS count FROM migrations'))[0].count, migrationCount);
    assert.deepEqual(await state(source, orderId), before);
    assert.deepEqual(await state(source, otherId), other);
    assert.deepEqual(await source.query(readHistorySql, [attemptId]), [{ reads: 1 }]);
    assert.deepEqual(await refundState(source, refund.id), pendingRefund);
    assert.deepEqual(await Promise.all([stock(source, a.shop.scope), stock(source, b.shop.scope)]), balances);

    const stores = new Map([a, b].map(store => [store.shop.scope.storeId, store]));
    let app;
    const providerMethods = [];
    const send = await startHttp({
      overrides: [
        [CartPilot, { ...pilot, enabled: false }],
        [AttemptPilot, { connection: scope => stores.get(scope.storeId)?.connection ?? null }],
        [FintocTestConnections, { find: scope => stores.get(scope.storeId)?.binding ?? null }],
        [FintocHttp, { send(input, init) {
          providerMethods.push(init.method);
          assert.equal(init.method, 'GET');
          return lab.transport(input, init);
        } }],
      ],
      configureApp: instance => { app = instance; },
    });
    const shop = { ...a.shop, source, send };
    const otherShop = { ...b.shop, source, send };
    assert.deepEqual(await Promise.all([catalog(shop), catalog(otherShop)]), catalogs);
    const guest = (method, path, body, headers) => send(method, storefront + path, null, body,
      { ...shop.viewer, Cookie: guestCookie, Origin: origin(shop), 'X-CSRF-Token': csrf, ...headers });
    const detail = () => guest('GET', '/orders/' + orderId);
    assert.equal(privateBody(await detail()).orderState, 'pending_payment');
    assert.equal(privateBody(await guest('GET', attempts + '/' + attemptId)).status, 'verifying_payment');
    assert.equal(response(await admin(otherShop, otherId).read()).paymentState, 'paid');
    const pausedReadsRecoveredAt = performance.now();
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
    const refundWorker = app.get(RefundWorker);
    assert.equal(await refundWorker.runOne(), 'confirmed');
    assert.equal(await refundWorker.runOne(), null);
    assert.deepEqual(await refundState(source, refund.id), {
      ...pendingRefund, status: 'confirmed', credited: refund.amount, notices: 1,
    });
    assert.deepEqual(b.account.statement(refundPayment).refunds.map(entry => entry.id), [refund.providerId]);
    assert.ok(providerMethods.length > 0);
    assert.ok(providerMethods.every(method => method === 'GET'));
    assert.equal(lab.counters.created, originalCreations);
    assert.deepEqual(await state(source, otherId), other);
    assert.deepEqual(await stock(source, a.shop.scope), balances[0].map(row =>
      row.productId === productId ? { ...row, balance: (BigInt(row.balance) - 2000n).toString(), held: '0' } : row));
    assert.deepEqual(await stock(source, b.shop.scope), balances[1]);
    const customer = privateBody(await detail());
    assert.equal(customer.orderState, 'confirmed');
    assert.equal(customer.totals.totalMinor, amount);
    response(await send('GET', storefront + '/orders/' + orderId, null, undefined,
      { ...b.shop.viewer, Cookie: guestCookie }), 404, 'ORDER_NOT_FOUND');
    const operator = response(await admin(shop, orderId).read('', '3'));
    assert.equal(operator.paymentState, 'paid');
    assert.equal(operator.totals.totalMinor, amount);
    assert.equal(response(await admin(otherShop, otherId).read()).paymentState, 'partially_refunded');

    // The dump starts the conservative backup age interval. Both recovery milestones start at source shutdown.
    const timingsMs = {
      dump: Math.round(dumpFinishedAt - dumpStartedAt),
      backupAgeAtSourceOffline: Math.round(sourceOfflineAt - dumpStartedAt),
      restore: Math.round(restoreFinishedAt - restoreStartedAt),
      outageToPausedReads: Math.round(pausedReadsRecoveredAt - outageStartedAt),
      outageToReconciliation: Math.round(performance.now() - outageStartedAt),
    };
    console.log(JSON.stringify({ case: 'EC-QA-22', postgresMajor: 16, migrationCount,
      archiveBytes: snapshot.length, timingsMs, checkoutSessionsCreatedAfterRestore: 0,
      captures: 1, inventoryDebits: 1, confirmationNotices: 1, reconciledRefunds: 1,
      catalogAndStockMatchedBeforeReconciliation: true, providerReadsAfterRestore: providerMethods.length,
      originalReceiptReplayed: true, scopedGuestAndMarketReads: true, unavailableReadRecovered: true, purchasesDisabled: true }));
  });
} finally {
  await lab.close();
}
