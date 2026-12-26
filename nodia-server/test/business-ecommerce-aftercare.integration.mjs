// EC-F1-15. Authenticated admin and guest HTTP, real workers and disposable PG. No external PSP.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { behindLock, contact, quoted } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import {
  address, intent, pilot, prepareShop, privateBody, publishConfig,
} from './fixtures/business-ecommerce-checkout.fixture.mjs';
// Never include a private response body in an assertion message.
function expectResponse(response, status, code) {
  assert.equal(response.status, status, response.body?.code);
  if (code) assert.equal(response.body.code, code);
  return response.body;
}

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { AttemptPilot, openFintocSession, syntheticDestination } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { AttemptWorker } = await import('../dist/ecommerce/checkout/attempt.worker.js');
const { FintocTestConnections, FintocHttp } = await import('../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');
const { FintocReconciliation } = await import('../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js');
const { FintocSettlement } = await import('../dist/ecommerce/checkout/fintoc/fintoc-settlement.js');

const { RefundWorker } = await import('../dist/ecommerce/aftercare/refund-worker.js');
const { setEnrollment } = await import('../dist/ecommerce/inventory/inventory.js');

const reason = 'Devolucion comercial QA';
const privileged = ['orders:read', 'refunds:manage', 'returns:manage'];
const lockOrder = 'SELECT pg_backend_pid() AS pid FROM ecommerce_orders WHERE id=$1 FOR UPDATE';

async function grant(shop, capabilities) {
  const { businessId } = shop.scope;
  const { version } = expectResponse(await shop.current(), 200).store;
  expectResponse(await shop.send('PUT', shop.path + '/staff/4', shop.actor, {
    businessId, expectedVersion: version, capabilities: ['store:read', ...capabilities],
  }, intent()), 200);
}

async function paid(app, { shop, account, connection }, sku, quantity, method, { cancelBeforePayment = false } = {}) {
  const { source, scope: { businessId } } = shop;
  const ctx = await quoted(shop, { [sku]: quantity });
  const { orderId, attemptId } = privateBody(await ctx.submit(), 202);
  await app.get(AttemptWorker).runBatch();
  const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [attemptId]);
  const session = openFintocSession(connection, attemptId, check.sealed_session);
  const path = '/orders/' + orderId;
  const detail = async (actor = shop.actor) =>
    expectResponse(await shop.send('GET', shop.path + path + '?businessId=' + businessId, actor), 200);
  const post = (suffix, expectedVersion, fields, actor = shop.actor, key = randomUUID()) =>
    shop.send('POST', shop.path + path + '/' + suffix, actor, { businessId, expectedVersion, ...fields }, intent(key));
  if (cancelBeforePayment) {
    const pending = expectResponse(await post('cancellation', (await detail()).version, { reason }), 202);
    assert.equal(pending.orderState, 'cancellation_pending');
  }
  const payment = account.startPayment(session, method);
  account.advancePayment(payment, 'pending');
  account.advancePayment(payment, 'succeeded');
  await source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()-interval '1 day' WHERE attempt_id=$1", [attemptId]);
  assert.equal(await app.get(FintocReconciliation).runOne(), 'observed');
  assert.equal(await app.get(FintocSettlement).runOne(), cancelBeforePayment ? 'review' : 'confirmed');
  account.finance(payment, { fee: 0, balance: 0, refundFee: 0 });
  const guest = async () => privateBody(await ctx.guest.send('GET', path));
  assert.equal((await guest()).paymentState, 'paid');
  const orderLineId = (await detail()).lines[0].orderLineId;
  const lines = count => count ? [{ orderLineId, quantity: count }] : [];
  const quote = (version, count, includeShipping = false, actor = shop.actor, extra = {}) =>
    post('refunds/quotes', version, { lines: lines(count), includeShipping,
      reason: count ? reason : 'shipping_adjustment', ...extra }, actor);
  const request = ({ orderVersion, refundQuoteId }, actor = shop.actor, key = randomUUID()) =>
    post('refunds', orderVersion, { refundQuoteId }, actor, key);
  const reconcile = ({ refundId, version }, actor = shop.actor, key = randomUUID()) =>
    shop.send('POST', shop.path + '/refunds/' + refundId + '/reconcile', actor,
      { businessId, expectedVersion: version, reason }, intent(key));
  const run = () => app.get(RefundWorker).runOne();
  const observe = async refundId => {
    await source.query('UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp() WHERE refund_id=$1', [refundId]);
    return run();
  };
  const now = async () => (await source.query('SELECT clock_timestamp() AS instant'))[0].instant.toISOString();
  return {
    source, shop, account, orderId, guest, detail, lines, post, quote, request, reconcile, run, observe, now,
    statement: () => account.statement(payment), totals: ctx.quote.totals,
  };
}

async function deliver({ post, detail, now }) {
  const preparing = expectResponse(await post('fulfillment/start', (await detail()).version, {}), 200);
  const dispatched = expectResponse(await post('fulfillment/dispatch', preparing.version, {
    carrier: 'Operador local', trackingCode: 'LAB-102',
  }), 200);
  expectResponse(await post('fulfillment/deliver', dispatched.version, {
    occurredAt: await now(), evidenceReference: 'LAB-RECEIPT-001',
  }), 200);
}

async function effects({ source, orderId }, amount, refunds, units, moves) {
  const [state] = await source.query(`
    SELECT
      (SELECT coalesce(sum(amount),0)::int FROM ecommerce_refund_ledger WHERE order_id=$1) AS amount,
      (SELECT count(*)::int FROM ecommerce_refund_ledger WHERE order_id=$1) AS refunds,
      (SELECT count(*)::int FROM ecommerce_refund_fiscal_jobs f JOIN ecommerce_refund_ledger l
        USING(refund_id) WHERE l.order_id=$1) AS fiscal,
      (SELECT count(*)::int FROM ecommerce_order_notices WHERE order_id=$1 AND kind='refund_confirmed') AS notices,
      coalesce(sum(delta_millis),0)::int AS stock, count(DISTINCT effect_id)::int AS moves
      FROM ecommerce_inventory_movements WHERE origin_id=$1 AND kind='restock'`, [orderId]);
  assert.deepEqual(state, { amount, refunds, fiscal: refunds, notices: refunds, stock: units * 1000, moves });
}

// The sequence survives transaction rollback. An unrelated error cannot satisfy this check.
async function fault({ source, detail }, submit) {
  const before = await detail();
  await source.query(`
    CREATE SEQUENCE fault_refund;
    CREATE FUNCTION fail_refund() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM nextval('fault_refund'); RAISE EXCEPTION 'synthetic_refund_fault'; END $$;
    CREATE TRIGGER fail_refund BEFORE INSERT ON ecommerce_refund_jobs FOR EACH ROW EXECUTE FUNCTION fail_refund()`);
  try {
    const failed = await submit();
    assert.equal(failed.status, 500);
    assert.doesNotMatch(JSON.stringify(failed.body), /synthetic_refund_fault/);
    const [state] = await source.query(`SELECT is_called,
      (SELECT count(*)::int FROM ecommerce_refunds) AS refunds,
      (SELECT count(*)::int FROM ecommerce_order_events WHERE kind='refund_requested') AS events FROM fault_refund`);
    assert.deepEqual(state, { is_called: true, refunds: 0, events: 0 });
    assert.equal((await detail()).version, before.version);
  } finally {
    await source.query('DROP TRIGGER fail_refund ON ecommerce_refund_jobs; DROP FUNCTION fail_refund(); DROP SEQUENCE fault_refund');
  }
}

async function submitAndApply(purchase, receipt, outcome = 'succeeded') {
  const { run, statement, account, observe } = purchase;
  assert.equal(receipt.status, 'requested');
  assert.equal(await run(), 'pending');
  const remote = statement().refunds.at(-1);
  assert.equal(remote.amount, Number(receipt.amount));
  assert.equal(account.advanceRefund(remote.id, outcome), outcome);
  assert.equal(await observe(receipt.refundId), outcome === 'succeeded' ? 'confirmed' : 'failed');
}

async function partial(purchase, foreign, lab) {
  const { shop, source, account, detail, lines, quote, request, reconcile, post, run, statement, guest } = purchase;
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [shop.scope.businessId]);
  await grant(shop, ['orders:read']);
  const { version } = await detail();
  const calls = lab.counters.requests;
  const input = { lines: lines(1), reason, reasonKind: 'warranty' };
  expectResponse(await post('returns', version, input, '4'), 403);
  expectResponse(await quote(version, 1, false, '4'), 403);
  expectResponse(await quote(version, 1, false, foreign.shop.actor), 404);
  expectResponse(await foreign.shop.send('POST', foreign.shop.path + '/orders/' + purchase.orderId + '/returns',
    foreign.shop.actor, { businessId: foreign.shop.scope.businessId, expectedVersion: version, ...input }, intent()), 404);
  expectResponse(await quote(version, 4), 409, 'REFUND_LIMIT_EXCEEDED');
  expectResponse(await quote(version, 1, false, shop.actor, { lines: foreign.lines(1) }), 409, 'REFUND_LIMIT_EXCEEDED');
  expectResponse(await post('returns', version, { ...input, lines: foreign.lines(1) }), 409, 'RETURN_LIMIT_EXCEEDED');
  expectResponse(await quote(version, 1, false, shop.actor, { amount: '1' }), 400);
  expectResponse(await quote(version, 1, false, shop.actor, { lines: [lines(1)] }), 400);
  const first = expectResponse(await quote(version, 1), 201);
  assert.equal(first.amount, '1290');
  assert.equal(first.currency, 'CLP');
  assert.equal(first.orderVersion, version);
  assert.deepEqual(first.breakdown.lines[0].unitIndexes, [0]);
  assert.equal(first.breakdown.discountMinor, '200');
  const expired = randomUUID();
  await source.query(`INSERT INTO ecommerce_refund_quotes
    SELECT (jsonb_populate_record(NULL::ecommerce_refund_quotes, to_jsonb(q) ||
      jsonb_build_object('id',$1::uuid,'created_at',now()-interval '6 minutes','expires_at',now()-interval '1 minute'))).*
    FROM ecommerce_refund_quotes q WHERE id=$2`, [expired, first.refundQuoteId]);
  expectResponse(await request({ ...first, refundQuoteId: expired }), 409, 'REFUND_QUOTE_CHANGED');
  const key = randomUUID();
  const commit = () => request(first, shop.actor, key);
  await fault(purchase, commit);
  const accepted = expectResponse(await commit(), 202);
  assert.deepEqual(expectResponse(await commit(), 202), accepted);
  assert.equal(accepted.status, 'requested');
  assert.equal(lab.counters.requests, calls);
  assert.equal(statement().refunds.length, 0);
  assert.equal((await detail()).refunds.length, 1);
  await effects(purchase, 0, 0, 0, 0);

  account.loseNextResponse();
  assert.equal(await run(), 'uncertain');
  assert.equal(await run(), null);
  const uncertain = (await detail()).refunds[0];
  assert.equal(uncertain.status, 'uncertain');
  expectResponse(await foreign.reconcile(uncertain), 404, 'REFUND_NOT_FOUND');
  expectResponse(await quote((await detail()).version, 3), 409, 'REFUND_LIMIT_EXCEEDED');
  await grant(shop, privileged);
  expectResponse(await reconcile(uncertain, '4'), 403);
  const remote = statement().refunds[0];
  assert.equal(account.advanceRefund(remote.id, 'succeeded'), 'succeeded');
  await effects(purchase, 0, 0, 0, 0);
  const recoveryKey = randomUUID();
  const recover = () => reconcile(uncertain, shop.actor, recoveryKey);
  const admitted = expectResponse(await recover(), 202);
  assert.deepEqual(expectResponse(await recover(), 202), admitted);
  const replays = lab.counters.replayed;
  assert.equal(await run(), 'confirmed');
  assert.equal(lab.counters.replayed, replays + 1);
  assert.equal(statement().refunds.length, 1);
  assert.equal(statement().refunded, 1290);
  assert.equal((await guest()).paymentState, 'partially_refunded');
  assert.deepEqual(expectResponse(await commit(), 202), accepted);
  assert.equal((await detail()).returns.length, 0);
  await effects(purchase, 1290, 1, 0, 0);
  console.log('CLP 1290 partial refund. Rollback, rights, lost response, one remote effect, no restock.');
  return first;
}

async function receiveBatches(purchase) {
  const { source, orderId, shop, detail, post, now, lines } = purchase;
  const { version } = await detail();
  const body = { lines: lines(3), reasonKind: 'commercial', reason };
  const [created, conflict] = await behindLock(source, lockOrder, orderId,
    () => post('returns', version, body), () => post('returns', version, body, '4'));
  const opened = expectResponse(created, 201);
  expectResponse(conflict, 409, 'VERSION_CONFLICT');
  assert.equal(opened.state, 'open');
  assert.equal((await detail()).returns.length, 1);
  expectResponse(await post('returns', (await detail()).version, body), 409, 'RETURN_LIMIT_EXCEEDED');
  const { returnId, lines: [{ returnLineId }] } = opened;
  const receive = 'returns/' + returnId + '/receive';
  const resolve = 'returns/' + returnId + '/resolve';
  const unit = disposition => ({ returnLineId, quantity: 1, disposition });
  const batch = { occurredAt: await now(), lines: [unit('restock')] };
  expectResponse(await post(receive, opened.version, batch, '4'), 403);
  await grant(shop, [...privileged, 'inventory:restock']);
  const key = randomUUID();
  const restock = () => post(receive, opened.version, batch, '4', key);
  const received = expectResponse(await restock(), 200);
  assert.deepEqual(expectResponse(await restock(), 200), received);
  assert.equal(received.state, 'partially_received');
  assert.equal((await purchase.guest()).returnState, 'partially_received');
  await grant(shop, privileged);
  expectResponse(await restock(), 403);
  const enroll = state => source.transaction(tx => setEnrollment(tx, shop.scope, {
    productIds: [shop.lines['leche-1l'].productId], state,
  }));
  await enroll('suspended');
  const inspection = expectResponse(await post(receive, received.version, {
    occurredAt: await now(), lines: [unit('restock')],
  }), 200);
  assert.equal(inspection.lines[0].inspectionPending, 1);
  const resolveInspection = { reason, decision: 'resolve_inspection', lines: [unit('restock')] };
  const blockedRestock = expectResponse(await post(resolve, inspection.version, resolveInspection), 409, 'INVENTORY_NOT_ELIGIBLE');
  assert.equal(blockedRestock.message, 'business:ecommerce.aftercare_restock_suspended');
  await enroll('enabled');
  const written = expectResponse(await post(receive, inspection.version, {
    occurredAt: await now(), lines: [unit('write_off')],
  }), 200);
  const close = { reason, decision: 'close', lines: [] };
  expectResponse(await post(resolve, written.version, close), 409, 'INVALID_RETURN_TRANSITION');
  await effects(purchase, 1290, 1, 1, 1);
  const resolved = expectResponse(await post(resolve, written.version, resolveInspection), 200);
  assert.equal(resolved.state, 'received');
  const closed = expectResponse(await post(resolve, resolved.version, close), 200);
  assert.equal(closed.state, 'closed');
  assert.equal((await purchase.guest()).returnState, 'closed');
  const line = closed.lines[0];
  assert.deepEqual([line.received, line.restocked, line.writtenOff, line.inspectionPending], [3, 2, 1, 0]);
  await effects(purchase, 1290, 1, 2, 2);
  console.log('Concurrent return and three receipts. Two inventory effects, one write-off, unchanged ledger.');
  return returnId;
}

async function remainder(purchase, first, returnId) {
  const { source, orderId, shop, detail, quote, request, statement, guest, totals } = purchase;
  const { version } = await detail();
  const owner = expectResponse(await quote(version, 2, false, shop.actor, { returnId }), 201);
  const staff = expectResponse(await quote(version, 2, false, '4'), 201);
  assert.equal(owner.amount, '2580');
  assert.deepEqual(owner.breakdown.lines[0].unitIndexes, [1, 2]);
  expectResponse(await request(owner, '4'), 409, 'REFUND_QUOTE_CHANGED');
  const [accepted, conflict] = await behindLock(source, lockOrder, orderId,
    () => request(owner), () => request(staff, '4'));
  const receipt = expectResponse(accepted, 202);
  expectResponse(conflict, 409, 'REFUND_QUOTE_CHANGED');
  expectResponse(await quote((await detail()).version, 1), 409, 'REFUND_LIMIT_EXCEEDED');
  await submitAndApply(purchase, receipt);
  const remaining = (await detail()).version;
  expectResponse(await quote(remaining, 0, true, shop.actor, { reason }), 409, 'REFUND_LIMIT_EXCEEDED');
  const delivery = expectResponse(await quote(remaining, 0, true), 201);
  assert.equal(delivery.amount, '1990');
  for (const field of ['netMinor', 'taxMinor', 'discountMinor']) {
    const total = [first, owner, delivery].reduce((sum, part) => sum + BigInt(part.breakdown[field]), 0n);
    assert.equal(String(total), totals[field]);
  }
  await submitAndApply(purchase, expectResponse(await request(delivery), 202));
  assert.equal(statement().refunded, Number(totals.totalMinor));
  assert.equal((await guest()).paymentState, 'refunded');
  await effects(purchase, 5860, 3, 2, 2);
  await grant(shop, ['orders:read']);
  const limited = await detail('4');
  assert.equal(limited.returns, undefined);
  assert.equal(limited.refunds, undefined);
  console.log('Two actors raced for the final units. CLP 5860 total with separate shipping and exact original tax.');
}

async function cancellation(purchase) {
  const { detail, post, lines, now, quote, request, statement, guest, totals } = purchase;
  const pending = expectResponse(await post('cancellation', (await detail()).version, { reason }), 202);
  assert.equal(pending.orderState, 'cancellation_pending');
  const opened = expectResponse(await post('returns', pending.version, {
    reasonKind: 'cancellation', reason, lines: lines(2),
  }), 201);
  const path = 'returns/' + opened.returnId;
  const received = expectResponse(await post(path + '/receive', opened.version, {
    occurredAt: await now(), lines: [{ returnLineId: opened.lines[0].returnLineId, quantity: 2, disposition: 'restock' }],
  }), 200);
  assert.equal((await guest()).paymentState, 'paid');
  await effects(purchase, 0, 0, 2, 1);
  const refund = async () => {
    const full = expectResponse(await quote((await detail()).version, 2, true), 201);
    assert.equal(full.amount, totals.totalMinor);
    return expectResponse(await request(full), 202);
  };
  const failed = await refund();
  await submitAndApply(purchase, failed, 'failed');
  await effects(purchase, 0, 0, 2, 1);
  assert.equal((await guest()).orderState, 'cancellation_pending');
  const retry = await refund();
  assert.notEqual(retry.refundId, failed.refundId);
  await submitAndApply(purchase, retry);
  assert.equal(statement().refunded, Number(totals.totalMinor));
  assert.equal((await guest()).orderState, 'cancellation_pending');
  assert.equal(received.state, 'received');
  const closed = expectResponse(await post(path + '/resolve', (await detail()).version, {
    decision: 'close', reason, lines: [],
  }), 200);
  assert.equal(closed.state, 'closed');
  assert.equal((await guest()).orderState, 'cancelled');
  assert.equal((await guest()).paymentState, 'refunded');
  await effects(purchase, Number(totals.totalMinor), 1, 2, 1);
  console.log('Bank transfer cancellation. Restock, rejected refund, new refund confirmed, explicit closure.');
}

async function lateCapture(purchase) {
  const { source, orderId, detail, quote, post, lines, request, guest, totals } = purchase;
  const { version } = await detail();
  expectResponse(await post('returns', version, {
    reasonKind: 'cancellation', reason, lines: lines(1),
  }), 409, 'INVALID_RETURN_TRANSITION');
  const full = expectResponse(await quote(version, 1, true), 201);
  await submitAndApply(purchase, expectResponse(await request(full), 202));
  await effects(purchase, Number(totals.totalMinor), 1, 0, 0);
  const [state] = await source.query(`SELECT
    (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE origin_id=$1) AS moves,
    (SELECT state FROM ecommerce_inventory_reservations WHERE order_id=$1) AS hold,
    (SELECT count(*)::int FROM ecommerce_order_notices WHERE order_id=$1 AND kind='cancelled') AS notices`, [orderId]);
  assert.deepEqual(state, { moves: 0, hold: 'released', notices: 1 });
  assert.equal((await guest()).paymentState, 'refunded');
  assert.equal((await guest()).orderState, 'cancelled');
  console.log('Late capture after cancellation. Release only and one full refund without inventory movements.');
}

async function discrepancy(purchase, probe) {
  const { detail, quote, request, run, statement, account, observe, reconcile, source, totals } = purchase;
  const opened = expectResponse(await purchase.post('returns', (await detail()).version, {
    reasonKind: 'commercial', reason, lines: purchase.lines(1),
  }), 201);
  const full = expectResponse(await quote(opened.version, 1, true, purchase.shop.actor, { returnId: opened.returnId }), 201);
  const { refundId } = expectResponse(await request(full), 202);
  const reserved = await detail();
  expectResponse(await purchase.post('returns/' + opened.returnId + '/resolve', reserved.version, {
    reason, decision: 'reject_remaining',
    lines: [{ returnLineId: opened.lines[0].returnLineId, quantity: 1, disposition: 'write_off' }],
  }), 409, 'REFUND_LIMIT_EXCEEDED');
  assert.equal((await detail()).returns[0].lines[0].rejected, 0);
  assert.equal(await run(), 'pending');
  const remote = statement().refunds[0];
  assert.equal(account.advanceRefund(remote.id, 'succeeded'), 'succeeded');
  const offset = probe.requests.length;
  probe.alterAmount = true;
  assert.equal(await observe(refundId), 'uncertain');
  const [mismatch] = await source.query(`SELECT status,amount,observed_amount,incident,provider_refund_id
    FROM ecommerce_refunds WHERE id=$1`, [refundId]);
  assert.deepEqual(mismatch, {
    status: 'uncertain', amount: totals.totalMinor, observed_amount: String(remote.amount + 1),
    incident: 'AMOUNT_MISMATCH', provider_refund_id: remote.id,
  });
  await effects(purchase, 0, 0, 0, 0);
  expectResponse(await quote((await detail()).version, 1), 409, 'REFUND_UNAVAILABLE');
  expectResponse(await reconcile((await detail()).refunds[0]), 202);
  // Simulate interruption after the adapter journal commit and before the fiscal outbox commit.
  await source.query(`
    CREATE FUNCTION fail_fiscal() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'synthetic_fiscal_fault'; END $$;
    CREATE TRIGGER fail_fiscal BEFORE INSERT ON ecommerce_refund_fiscal_jobs FOR EACH ROW EXECUTE FUNCTION fail_fiscal()`);
  try {
    await assert.rejects(run(), /synthetic_fiscal_fault/);
    await effects(purchase, 0, 0, 0, 0);
    assert.equal((await purchase.guest()).paymentState, 'paid');
    assert.equal((await detail()).paymentState, 'paid');
    assert.equal(await run(), null);
  } finally {
    await source.query('DROP TRIGGER fail_fiscal ON ecommerce_refund_fiscal_jobs; DROP FUNCTION fail_fiscal()');
  }
  await source.query('UPDATE ecommerce_refund_jobs SET lease_until=clock_timestamp() WHERE refund_id=$1', [refundId]);
  assert.equal(await run(), 'confirmed');
  assert.deepEqual(probe.requests.slice(offset), ['GET', 'GET']);
  assert.equal((await purchase.guest()).paymentState, 'refunded');
  await effects(purchase, Number(totals.totalMinor), 1, 0, 0);
  console.log('Amount mismatch quarantined. Reconciliation by GET only, no second POST or stock effect.');
}

function providerProbe(lab) {
  const probe = {
    requests: [], alterAmount: false,
    async send(url, init) {
      const response = await lab.transport(url, init);
      if (!new URL(url).pathname.startsWith('/v1/refunds')) return response;
      probe.requests.push(init.method);
      if (!probe.alterAmount || init.method !== 'GET') return response;
      probe.alterAmount = false;
      const body = await response.json();
      return Response.json({ ...body, amount: body.amount + 1 });
    },
  };
  return probe;
}

async function privacy(source, purchases) {
  const audit = await source.query('SELECT * FROM ecommerce_store_audit');
  const jobs = await source.query('SELECT * FROM ecommerce_order_notices');
  const receipts = await source.query('SELECT result FROM ecommerce_admin_receipts');
  const guests = await Promise.all(purchases.map(p => p.guest()));
  const payload = JSON.stringify({ audit, jobs, receipts, guests });
  for (const value of [reason, contact.phone, contact.name, contact.email, address.street, address.addressExtra]) {
    assert.ok(!payload.includes(value), 'Private data exposed');
  }
  assert.ok(!/sk_test_|ref_[a-z0-9]{32}/.test(payload), 'Provider reference or secret exposed');
  assert.ok(audit.some(item => item.action === 'return_received' && item.actor_id === '4'));
  assert.equal(audit.filter(item => item.action === 'refund_observe').length, 2);
  for (const guest of guests) {
    assert.equal(guest.refunds, undefined);
    assert.equal(guest.returns, undefined);
  }
}

await withBusinessHttpLab({
  database: 'ecommerce_aftercare_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  source.migrations = source.migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794500000000);
  const migration = source.migrations.find(m => m.name === 'CreateEcommerceRefunds1794500000000');
  assert.ok(migration);
  await source.runMigrations({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  const lab = await startCheckoutLab();
  try {
    const cart = { ...pilot, enabled: true };
    const stores = new Map();
    const probe = providerProbe(lab);
    let app;
    const send = await startHttp({
      overrides: [
        [CartPilot, cart],
        [AttemptPilot, { connection: scope => stores.get(scope.storeId)?.connection ?? null }],
        [FintocTestConnections, { find: scope => stores.get(scope.storeId)?.binding ?? null }],
        [FintocHttp, probe],
      ],
      configureApp: instance => { app = instance; },
    });
    for (const [actor, name] of [['1', 'naranjo'], ['2', 'bruma']]) {
      const shop = await prepareShop(source, send, actor, name);
      await publishConfig(shop, 'delivery', shop.delivery);
      await publishConfig(shop, 'tax', shop.tax);
      const account = lab.account();
      const connectionId = randomUUID();
      stores.set(shop.scope.storeId, { shop, account,
        binding: { ...shop.scope, connectionId, credentialGeneration: 1, mode: 'test', secret: account.secret },
        connection: { connectionId, credentialGeneration: 1, key: randomBytes(32),
          destination: syntheticDestination, provider: 'fintoc' },
      });
    }
    const [a, b] = stores.values();
    const milk = await paid(app, a, 'leche-1l', 3, 'card');
    const cushions = await paid(app, b, 'cojin-oliva', 2, 'bank_transfer');
    a.connection.destination = 'https://test.pay.fintoc.com';
    const bread = await paid(app, a, 'pan-500g', 1, 'bank_transfer');
    const tray = await paid(app, b, 'bandeja', 1, 'card', { cancelBeforePayment: true });
    cart.enabled = false;
    await deliver(milk);
    const first = await partial(milk, cushions, lab);
    const returnId = await receiveBatches(milk);
    await remainder(milk, first, returnId);
    await cancellation(cushions);
    await lateCapture(tray);
    await deliver(bread);
    await discrepancy(bread, probe);
    await privacy(source, [milk, cushions, bread, tray]);
    assert.equal(await app.get(RefundWorker).runOne(), null);
    const [outstanding] = await source.query(`SELECT count(*)::int AS count FROM ecommerce_refund_jobs j
      JOIN ecommerce_refunds r ON r.id=j.refund_id WHERE r.status NOT IN ('confirmed','failed')
        OR j.lease_until IS NOT NULL OR j.next_observation_at IS NOT NULL`);
    assert.equal(outstanding.count, 0);
    await assert.rejects(source.undoLastMigration({ transaction: 'all' }), /refund_rollback_would_lose_evidence/);
    console.log('Two stores, guest privacy, no outstanding refund jobs and protected history.');
  } finally {
    await lab.close();
  }
});
