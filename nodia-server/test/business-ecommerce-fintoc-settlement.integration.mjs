// EC-F1-12E. The same checkout outbox and Server transactions, with loopback transport only.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { quoted, attempts, launch } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import { origin, pilot, prepareShop, privateBody, publishConfig, storefront } from './fixtures/business-ecommerce-checkout.fixture.mjs';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { AttemptPilot, openFintocSession } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { setEnrollment } = await import('../dist/ecommerce/inventory/inventory.js');
const { issueOrderAccess } = await import('../dist/ecommerce/checkout/attempt-access.js');
const { AttemptWorker } = await import('../dist/ecommerce/checkout/attempt.worker.js');
const { FintocTestConnections, FintocHttp } = await import('../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');
const { FintocEndpoints, FintocInbox } = await import('../dist/ecommerce/checkout/fintoc/fintoc-inbox.js');
const { FintocDispatch } = await import('../dist/ecommerce/checkout/fintoc/fintoc-dispatch.js');
const { FintocReconciliation } = await import('../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js');
const { FintocSettlement } = await import('../dist/ecommerce/checkout/fintoc/fintoc-settlement.js');

async function facts(source, id) {
  const [row] = await source.query(`
    SELECT a.status AS attempt,o.status AS order_status,c.status AS cart,r.state AS hold,d.status,d.incident,
      (SELECT count(*)::int FROM ecommerce_fintoc_captures WHERE attempt_id=a.id) AS paid,
      (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE origin_id=o.id AND kind='checkout_capture') AS moves,
      ARRAY(SELECT kind FROM ecommerce_fintoc_effects WHERE effect_id=d.effect_id ORDER BY kind) AS effects,
      (SELECT state FROM ecommerce_inventory_reservations WHERE id=d.effect_id AND purpose='late_payment') AS late,
      a.sealed_token IS NULL AND a.launch_issued_at IS NULL AND a.destination IS NULL AS private
    FROM ecommerce_payment_attempts a JOIN ecommerce_orders o ON o.id=a.order_id
    JOIN ecommerce_carts c ON c.id=a.cart_id JOIN ecommerce_inventory_reservations r ON r.id=a.reservation_id
    JOIN ecommerce_fintoc_dispatches d ON d.attempt_id=a.id WHERE a.id=$1`, [id]);
  assert.equal(row.private, true);
  return row;
}

async function checkPrivateOrder(source, shop, foreign, purchase, other) {
  const { orderId, context: { guest, quote } } = purchase;
  const [facts] = await source.query(`
    SELECT o.order_number::text AS number,o.created_at,p.recorded_at FROM ecommerce_orders o
    JOIN ecommerce_payment_attempts a ON a.order_id=o.id
    JOIN ecommerce_fintoc_captures p ON p.attempt_id=a.id WHERE o.id=$1`, [orderId]);
  const { startsAt, endsAt, timeZone } = quote.delivery.promise;
  const expected = {
    orderId, orderNumber: facts.number, orderState: 'confirmed', paymentState: 'paid',
    fulfillmentState: 'unfulfilled', returnState: 'none',
    lines: quote.lines.map(({ variantId, title, quantity, unitEffectiveMinor, totalMinor }) =>
      ({ variantId, title, quantity, unitEffectiveMinor, totalMinor })),
    totals: quote.totals, deliverySummary: { kind: 'shipping', promise: { startsAt, endsAt, timeZone } },
    events: [
      { kind: 'created', occurredAt: facts.created_at.toISOString() },
      { kind: 'payment_recorded', occurredAt: facts.recorded_at.toISOString() },
    ],
  };
  assert.deepEqual(await purchase.detail(), expected);
  const get = (target, id, Cookie) => target.send('GET', storefront + '/orders/' + id, null, undefined,
    { ...target.viewer, ...(Cookie && { Cookie }) });
  expectResponse(await get(shop, orderId), 404, 'ORDER_NOT_FOUND');
  expectResponse(await get(shop, orderId, other.context.guest.cookie), 404, 'ORDER_NOT_FOUND');
  expectResponse(await get(foreign, orderId, guest.cookie), 404, 'ORDER_NOT_FOUND');
  expectResponse(await guest.send('GET', '/orders/' + orderId, undefined, { Origin: origin(foreign) }), 403);
  const token = await source.transaction(tx => issueOrderAccess(tx, shop.scope, orderId));
  const redeem = () => shop.send('POST', storefront + '/order-access/redeem', null, { token },
    { ...shop.viewer, Origin: origin(shop) });
  const redeemed = await redeem();
  assert.deepEqual(privateBody(redeemed), { orderId });
  expectResponse(await redeem(), 404, 'ORDER_ACCESS_INVALID');
  const cookie = redeemed.headers.get('set-cookie').split(';')[0];
  assert.deepEqual(privateBody(await get(shop, orderId, cookie)), expected);
  expectResponse(await get(shop, other.orderId, cookie), 404, 'ORDER_NOT_FOUND');
  expectResponse(await get(foreign, orderId, cookie), 404, 'ORDER_NOT_FOUND');
  await source.query(`UPDATE ecommerce_order_access SET redeemed_at=clock_timestamp()-interval '16 minutes',
    session_expires_at=clock_timestamp()-interval '1 minute' WHERE order_id=$1`, [orderId]);
  expectResponse(await get(shop, orderId, cookie), 404, 'ORDER_NOT_FOUND');
  assert.deepEqual(await purchase.detail(), expected);
  await source.query(`UPDATE ecommerce_guest_sessions g SET created_at=clock_timestamp()-interval '2 minutes',
    expires_at=clock_timestamp()-interval '1 minute' FROM ecommerce_orders o WHERE o.id=$1 AND o.session_id=g.id`,
  [other.orderId]);
  expectResponse(await get(shop, other.orderId, other.context.guest.cookie), 404, 'ORDER_NOT_FOUND');
  console.log('Private order snapshot, scoped one-use redemption, both cookie expiries and cross-store denial verified.');
}

await withBusinessHttpLab({
  database: 'ecommerce_fintoc_settlement_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  const migrations = source.migrations;
  source.migrations = migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794470000000);
  await source.runMigrations({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  const applied = await source.runMigrations({ transaction: 'all' });
  assert.deepEqual(applied.map(m => m.name), ['CreateEcommerceFintocSettlement1794470000000']);
  // Exercise the current application against the expanded order schema after the historical rollback check.
  source.migrations = migrations;
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  const lab = await startCheckoutLab();
  try {
    const stores = new Map();
    let app;
    let captureLostHostedSession = false;
    let lostHostedSession;
    const lookup = scope => stores.get(scope.storeId);
    const send = await startHttp({
      overrides: [
        [CartPilot, { ...pilot, enabled: true }],
        [AttemptPilot, { connection: scope => lookup(scope)?.connection ?? null }],
        [FintocTestConnections, { find: scope => lookup(scope)?.binding ?? null }],
        [FintocEndpoints, { find: ref => stores.get(ref)?.endpoint ?? null }],
        [FintocHttp, { send: async (url, init) => {
          const response = await lab.transport(url, init);
          if (!captureLostHostedSession || init.method !== 'POST' || !url.endsWith('/checkout_sessions')) return response;
          captureLostHostedSession = false;
          const session = await response.json();
          lostHostedSession = session.id;
          throw new Error('Simulated loss of hosted checkout receipt');
        } }],
      ],
      configureApp: instance => { app = instance; },
    });
    for (const [actor, name] of [['1', 'naranjo'], ['2', 'bruma']]) {
      const shop = await prepareShop(source, send, actor, name);
      await publishConfig(shop, 'delivery', shop.delivery);
      await publishConfig(shop, 'tax', shop.tax);
      const { businessId, storeId } = shop.scope;
      const account = lab.account();
      const scope = { businessId, storeId, connectionId: randomUUID(), credentialGeneration: 1, mode: 'test' };
      stores.set(storeId, { shop, account, binding: { ...scope, secret: account.secret },
        endpoint: { ...scope, webhookSecret: account.webhookSecret },
        connection: { connectionId: scope.connectionId, credentialGeneration: 1, key: randomBytes(32),
          destination: 'https://payments.invalid/launch', provider: 'fintoc' } });
    }
    const [a, b] = stores.values();
    const worker = app.get(AttemptWorker);
    const read = () => app.get(FintocReconciliation).runOne();
    const apply = () => app.get(FintocSettlement).runOne();

    async function order(store, lines, lost = false) {
      const { shop, account, connection } = store;
      const context = await quoted(shop, lines);
      const receipt = privateBody(await context.submit(), 202);
      assert.deepEqual(privateBody(await context.submit(), 202), receipt);
      const { attemptId: id, orderId } = receipt;
      const detail = async () => privateBody(await context.guest.send('GET', '/orders/' + orderId));
      const publicState = async expected => {
        const view = privateBody(await context.guest.send('GET', attempts + '/' + id));
        assert.equal(view.continueUrl, undefined);
        assert.equal(view.status, expected);
      };
      const before = lab.counters.created;
      if (lost) account.loseNextResponse();
      await Promise.all([worker.runBatch(), worker.runBatch()]);
      await worker.runBatch();
      assert.equal(lab.counters.created, before + 1);
      const state = () => facts(source, id);
      if (lost) {
        await publicState('attention_required');
        assert.equal((await state()).incident, 'CREATION_UNKNOWN');
        return;
      }
      const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [id]);
      const session = openFintocSession(connection, id, check.sealed_session);
      await publicState('verifying_payment');
      const notify = async (resource, type) => {
        const { body, signature } = account.webhook(resource, { type });
        assert.equal(await app.get(FintocInbox).receive(shop.scope.storeId, body, signature), 'accepted');
      };
      return { id, orderId, context, detail, publicState, state, session, notify,
        start: () => account.startPayment(session, store === a ? 'card' : 'bank_transfer'),
        due: () => source.query('UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp() WHERE attempt_id=$1', [id]),
        expire: () => source.query(`UPDATE ecommerce_inventory_reservations SET
          created_at=clock_timestamp()-interval '13 minutes',expires_at=clock_timestamp()-interval '1 minute'
          WHERE checkout_attempt_id=$1 AND purpose='initial'`, [id]),
      };
    }

    const purchase = await order(a, { 'pan-500g': 1, 'leche-1l': 1 });
    const card = purchase.start();
    a.account.advancePayment(card, 'pending');
    a.account.failNextRead();
    assert.equal(await read(), 'scheduled');
    assert.equal(await apply(), 'waiting');
    await purchase.due();
    assert.equal(await read(), 'scheduled');
    assert.equal(await apply(), 'waiting');
    assert.equal((await purchase.state()).paid, 0);
    a.account.advancePayment(card, 'succeeded');
    await purchase.notify(card);
    assert.equal(await read(), 'observed');
    // A database failure after the stock write must undo the ledger, cart and notifications as well.
    await source.query(`CREATE FUNCTION fail_effect() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'synthetic_effect_failure'; END; $$;
      CREATE TRIGGER fail_effect BEFORE INSERT ON ecommerce_fintoc_effects FOR EACH ROW EXECUTE FUNCTION fail_effect()`);
    await assert.rejects(apply(), /synthetic_effect_failure/);
    await source.query('DROP TRIGGER fail_effect ON ecommerce_fintoc_effects; DROP FUNCTION fail_effect()');
    const rolledBack = await purchase.state();
    assert.equal(rolledBack.paid, 0);
    assert.equal(rolledBack.moves, 0);
    assert.equal(rolledBack.hold, 'held');
    const pending = await purchase.detail();
    assert.equal(pending.orderState, 'pending_payment');
    assert.equal(pending.paymentState, 'uncertain');
    assert.deepEqual(pending.events.map(event => event.kind), ['created']);
    const requests = lab.counters.requests;
    assert.deepEqual((await Promise.all([apply(), apply()])).sort(), ['confirmed', 'idle']);
    assert.equal(lab.counters.requests, requests);
    const confirmed = await purchase.state();
    assert.deepEqual(confirmed, { attempt: 'confirmed', order_status: 'confirmed', cart: 'converted', hold: 'converted',
      status: 'paid', incident: null, paid: 1, moves: 2, effects: ['fiscal_review', 'order_notice'], late: null, private: true });
    await purchase.publicState('confirmed');
    await purchase.notify(card);
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'duplicate');
    assert.deepEqual(await purchase.state(), confirmed);
    await assert.rejects(source.query('DELETE FROM ecommerce_fintoc_captures WHERE attempt_id=$1', [purchase.id]),
      /immutable_fintoc_capture/);
    console.log('Confirmed once after outage, pending, SQL rollback, concurrent consumers and duplicate success.');

    const rejected = await order(b, { 'cojin-oliva': 1 });
    const transfer = rejected.start();
    b.account.advancePayment(transfer, 'pending');
    b.account.advancePayment(transfer, 'rejected');
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'declined');
    await rejected.publicState('payment_failed');
    const declined = await rejected.detail();
    assert.equal(declined.paymentState, 'declined');
    assert.equal(declined.orderState, 'cancelled');
    assert.equal(declined.fulfillmentState, 'cancelled');
    assert.equal((await rejected.state()).cart, 'open');
    assert.equal((await rejected.state()).hold, 'released');

    const abandoned = await order(b, { 'cojin-oliva': 1 });
    const left = abandoned.start();
    b.account.advancePayment(left, 'failed', 'widget_closed');
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'waiting');
    assert.equal((await abandoned.state()).hold, 'held');
    b.account.expireFailedSession(abandoned.session);
    await abandoned.notify(abandoned.session);
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'declined');
    await abandoned.publicState('payment_failed');

    const empty = await order(a, { 'pan-500g': 1 });
    a.account.elapse(empty.session);
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'expired');
    await empty.publicState('expired');
    assert.equal((await empty.state()).paid, 0);
    assert.equal((await empty.detail()).paymentState, 'expired');
    const reads = lab.counters.requests;
    await checkPrivateOrder(source, a.shop, b.shop, purchase, empty);
    assert.equal(lab.counters.requests, reads);
    console.log('Confirmed rejection, abandonment with a still open session, and expiration without payment.');

    const late = await order(b, { 'cojin-arena': 1 });
    const lateId = late.start();
    await late.expire();
    b.account.advancePayment(lateId, 'succeeded');
    assert.equal(await read(), 'observed');
    await Promise.all([apply(), worker.expireBatch()]);
    await late.publicState('confirmed');
    const lateState = await late.state();
    assert.equal(lateState.late, 'converted');
    assert.equal(lateState.hold, 'expired');
    assert.equal(lateState.moves, 1);
    assert.equal((await late.detail()).orderState, 'confirmed');

    const oversold = await order(b, { bandeja: 1 });
    const oversoldId = oversold.start();
    await oversold.expire();
    await worker.expireBatch();
    const competing = await order(b, { bandeja: 1 });
    b.account.elapse(competing.session);
    // Observe the older paid order first, while another buyer still holds the only unit.
    await source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()+interval '1 hour' WHERE attempt_id=$1",
      [competing.id]);
    b.account.advancePayment(oversoldId, 'succeeded');
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'review');
    await oversold.publicState('attention_required');
    const shortage = await oversold.state();
    assert.equal(shortage.incident, 'PAID_WITHOUT_STOCK');
    assert.equal(shortage.paid, 1);
    const blocked = await oversold.detail();
    assert.equal(blocked.paymentState, 'paid');
    assert.equal(blocked.orderState, 'attention_required');
    assert.equal(blocked.fulfillmentState, 'unfulfilled');
    assert.equal(shortage.moves, 0);
    assert.equal(shortage.late, null);
    assert.deepEqual(shortage.effects, []);
    await competing.due();
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'expired');
    console.log('Late payment with reassignment and paid-without-stock incident verified.');

    const cancelled = await order(a, { 'leche-1l': 1 });
    const cancelledId = cancelled.start();
    a.account.advancePayment(cancelledId, 'succeeded');
    assert.equal(await read(), 'observed');
    await source.query("UPDATE ecommerce_orders SET status='cancelled' WHERE id=$1", [cancelled.orderId]);
    assert.equal(await apply(), 'review');
    const exception = await cancelled.state();
    assert.equal(exception.incident, 'PAID_AFTER_CANCELLATION');
    assert.equal(exception.paid, 1);
    assert.equal(exception.moves, 0);
    assert.deepEqual(exception.effects, ['refund_review']);
    await purchase.notify(card, 'payment_intent.failed');
    assert.equal(await read(), 'review');
    assert.equal(await apply(), 'review');
    await purchase.publicState('attention_required');
    assert.equal((await purchase.state()).moves, 2);

    const suspended = await order(b, { 'cojin-oliva': 1 });
    const changed = suspended.start();
    await suspended.expire();
    await worker.expireBatch();
    await source.transaction(tx => setEnrollment(tx, b.shop.scope, {
      productIds: [b.shop.lines['cojin-oliva'].productId], state: 'suspended',
    }));
    b.account.advancePayment(changed, 'succeeded');
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'review');
    const mismatch = await suspended.state();
    assert.equal(mismatch.incident, 'INVENTORY_MISMATCH');
    assert.equal(mismatch.paid, 1);
    assert.equal(mismatch.moves, 0);

    const rotated = await order(a, { 'leche-1l': 1 });
    a.binding.credentialGeneration++;
    const calls = lab.counters.requests;
    assert.equal(await read(), 'review');
    assert.equal(lab.counters.requests, calls);
    assert.equal(await apply(), 'review');
    await rotated.publicState('attention_required');
    a.binding.credentialGeneration--;

    const afterExpiry = await order(a, { 'leche-1l': 1 });
    await afterExpiry.expire();
    await worker.expireBatch();
    a.account.elapse(afterExpiry.session);
    assert.equal(await read(), 'observed');
    assert.equal(await apply(), 'expired');
    const [{ closures }] = await source.query(`SELECT count(*)::int AS closures FROM ecommerce_inventory_effects e
      JOIN ecommerce_payment_attempts a ON e.result->>'reservationId'=a.reservation_id::text
      WHERE a.id=$1 AND operation IN ('release','expire')`, [afterExpiry.id]);
    assert.equal(closures, 1);
    console.log('Suspended SKU, rotated credentials and one close after prior inventory expiry verified.');
    await order(a, { 'pan-500g': 1 }, true);
    assert.equal(await apply(), 'idle');
    for (const { shop } of stores.values()) {
      const bootstrap = expectResponse(await send('GET', storefront + '/bootstrap', null, undefined, shop.viewer), 200);
      assert.equal(bootstrap.acceptsNewOrders, false);
    }
    // One hosted checkout with one unit, two launches and no webhook or trusted return fields.
    a.connection.destination = 'https://test.pay.fintoc.com';
    const address = await app.getUrl();
    const context = await quoted(a.shop, { 'pan-500g': 1 });
    const orderCount = async () => (await source.query('SELECT count(*)::int AS total FROM ecommerce_orders'))[0].total;
    const ordersBeforeCheckout = await orderCount();
    const initial = privateBody(await context.submit(), 202);
    const ordersBeforeReplay = await orderCount();
    assert.equal(ordersBeforeReplay, ordersBeforeCheckout + 1);
    assert.deepEqual(privateBody(await context.submit(), 202), initial);
    assert.deepEqual(await orderCount(), ordersBeforeReplay);
    const stock = async () => Number((await source.query('SELECT stock FROM products WHERE id=$1',
      [a.shop.lines['pan-500g'].productId]))[0].stock);
    const stockBefore = await stock();
    const sessionsBefore = lab.counters.created;
    captureLostHostedSession = true;
    await worker.runBatch();
    assert.equal(lab.counters.created, sessionsBefore + 1);
    const path = attempts + '/' + initial.attemptId;
    const observe = () => context.guest.send('GET', path);
    assert.equal(privateBody(await observe()).status, 'attention_required');
    const dispatch = app.get(FintocDispatch);
    assert.equal(await dispatch.recoverHosted(initial.attemptId, 'cs_wrong_session'), false);
    assert.equal(await dispatch.recoverHosted(initial.attemptId, lostHostedSession), true);
    assert.equal(await dispatch.recoverHosted(initial.attemptId, lostHostedSession), false);
    assert.equal(lab.counters.created, sessionsBefore + 1);
    assert.equal(privateBody(await observe()).status, 'payment_ready');
    const callsBefore = lab.counters.requests;
    const impostor = await quoted(a.shop, { 'pan-500g': 1 });
    assert.equal((await launch(address, impostor, initial.attemptId)).status, 404);
    const launches = await Promise.all(Array.from({ length: 2 }, () => launch(address, context, initial.attemptId)));
    assert.ok(launches.every(result => result.status === 303 && /no-store/.test(result.headers.get('cache-control'))));
    const redirects = launches.map(result => result.headers.get('location'));
    const original = redirects.filter(url => url.startsWith('https://test.pay.fintoc.com/'));
    assert.equal(original.length, 1);
    assert.ok(redirects.includes('/api/v1' + storefront + path));
    assert.equal(lab.counters.requests, callsBefore);
    assert.equal(privateBody(await observe()).status, 'verifying_payment');
    assert.equal(await stock(), stockBefore);
    const checkout = a.account.startPayment(new URL(original[0]).pathname.slice(1), 'bank_transfer');
    a.account.advancePayment(checkout, 'succeeded');
    const workerScope = { ...a.binding };
    await source.query('UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp() WHERE attempt_id=$1',
      [initial.attemptId]);
    assert.equal(await app.get(FintocReconciliation).runOne(workerScope), 'observed');
    const settle = () => app.get(FintocSettlement).runOne(workerScope);
    assert.deepEqual((await Promise.all([settle(), settle()])).sort(), ['confirmed', 'idle']);
    assert.equal(privateBody(await observe()).status, 'confirmed');
    assert.equal(await stock(), stockBefore - 1);
    assert.deepEqual(await orderCount(), ordersBeforeReplay);
    const [hosted] = await source.query(`
      SELECT count(DISTINCT p.attempt_id)::int AS captures,count(m.id)::int AS moves
      FROM ecommerce_fintoc_captures p JOIN ecommerce_payment_attempts a ON a.id=p.attempt_id
      JOIN ecommerce_inventory_movements m ON m.origin_id=a.order_id AND m.kind='checkout_capture'
      WHERE a.id=$1`, [initial.attemptId]);
    assert.deepEqual(hosted, { captures: 1, moves: 1 });
    console.log('Recovered one hosted session without replay. Redirect issued once, one order, one capture and one debit.');
    await assert.rejects(source.transaction(tx =>
      migrations.find(m => m.name === applied[0].name).down(tx.queryRunner)), /settlement_rollback_would_lose_evidence/);
    console.log('Cancellation, contradiction, lost creation, rollback guard and closed storefronts verified.');
  } finally {
    await lab.close();
  }
});
