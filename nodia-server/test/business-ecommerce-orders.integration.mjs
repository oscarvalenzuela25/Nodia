// EC-F1-14. Authenticated admin and guest HTTP, real workers and disposable PG. No external PSP.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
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

const cancellation = 'cancellation';
const start = 'fulfillment/start';
const dispatch = 'fulfillment/dispatch';
const deliver = 'fulfillment/deliver';
const ready = 'fulfillment/ready-for-pickup';
const collect = 'fulfillment/collect';
const tracking = {
  carrier: 'Operador local', trackingCode: 'LAB-102', trackingUrl: 'https://tracking.example.test/track/LAB-102',
};
const reason = 'Cambio solicitado por el comprador';
const evidenceReference = 'EVIDENCE-TEST-2026';
async function observedAt(purchase) {
  const [{ instant }] = await purchase.store.shop.source.query('SELECT clock_timestamp() AS instant');
  return instant.toISOString();
}

function admin(shop, actor = shop.actor) {
  const { businessId } = shop.scope;
  const path = shop.path + '/orders';
  const get = (suffix, filters = {}) =>
    shop.send('GET', path + suffix + '?' + new URLSearchParams({ businessId, ...filters }), actor);
  return {
    list: filters => get('', filters),
    detail: id => get('/' + id),
    change: (order, action, fields = {}, key = randomUUID()) =>
      shop.send('POST', path + '/' + order.orderId + '/' + action, actor,
        { businessId, expectedVersion: order.version, ...fields }, intent(key)),
  };
}

function read(response) {
  assert.match(response.headers.get('cache-control'), /no-store/);
  return expectResponse(response, 200);
}

function redacted(input) {
  const encoded = JSON.stringify(input);
  for (const value of [contact.phone, contact.name, contact.email, address.street, address.addressExtra, reason, evidenceReference]) {
    assert.ok(!encoded.includes(value), 'Private value outside of authorized detail');
  }
}

async function order(store, kind = 'shipping') {
  const { shop } = store;
  const sku = shop.name === 'naranjo' ? 'pan-500g' : 'cojin-oliva';
  const ctx = await quoted(shop, { [sku]: 1 }, kind);
  const { orderId, attemptId } = privateBody(await ctx.submit(), 202);
  const api = admin(shop);
  return {
    store, orderId, attemptId, api, quote: ctx.quote,
    detail: async () => read(await api.detail(orderId)),
    guest: async () => privateBody(await ctx.guest.send('GET', '/orders/' + orderId)),
  };
}

async function openSession(app, purchase) {
  await app.get(AttemptWorker).runBatch();
  const { store: { shop, connection }, attemptId } = purchase;
  const [check] = await shop.source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [attemptId]);
  return openFintocSession(connection, attemptId, check.sealed_session);
}

async function observe(app, purchase, session, outcome) {
  const { store: { account, shop }, attemptId } = purchase;
  const payment = account.startPayment(session, 'card');
  account.advancePayment(payment, 'pending');
  account.advancePayment(payment, outcome);
  await shop.source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()-interval '1 day' WHERE attempt_id=$1", [attemptId]);
  assert.equal(await app.get(FintocReconciliation).runOne(), 'observed');
}

async function paid(app, store, kind, beforeRead) {
  const purchase = await order(store, kind);
  const session = await openSession(app, purchase);
  await observe(app, purchase, session, 'succeeded');
  assert.equal(await app.get(FintocSettlement).runOne(), 'confirmed');
  if (beforeRead) await beforeRead(purchase);
  assert.equal((await purchase.guest()).paymentState, 'paid');
  return purchase;
}

async function grant(shop, capabilities) {
  const { businessId } = shop.scope;
  const { version } = expectResponse(await shop.current(), 200).store;
  expectResponse(await shop.send('PUT', shop.path + '/staff/4', shop.actor, {
    businessId, expectedVersion: version, capabilities: ['store:read', ...capabilities],
  }, intent()), 200);
}

async function accessTests(purchase, other) {
  const { store: { shop }, api, orderId, attemptId, quote } = purchase;
  const foreign = admin(other.shop);
  const anon = admin(shop, null);
  expectResponse(await anon.list(), 401);
  expectResponse(await admin(shop, other.shop.actor).detail(orderId), 404);
  redacted(expectResponse(await foreign.detail(orderId), 404));
  const full = await purchase.detail();
  assert.deepEqual(full.totals, quote.totals);
  assert.equal(full.customer.contact.email, contact.email);
  assert.equal(full.customer.address.street, address.street);
  assert.equal(full.links.attemptId, attemptId);
  assert.equal(full.fulfillmentState, 'unfulfilled');
  assert.equal(full.delivery.kind, 'shipping');
  assert.equal(full.orderState, 'confirmed');
  assert.equal(read(await admin(shop, '3').detail(orderId)).orderId, orderId);
  redacted(expectResponse(await foreign.change(full, start), 404));

  await shop.source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [shop.scope.businessId]);
  const staff = admin(shop, '4');
  await grant(shop, ['store:manage']);
  expectResponse(await staff.list(), 403);
  await grant(shop, ['orders:read']);
  const limited = read(await staff.detail(orderId));
  redacted(limited);
  assert.equal(limited.customer, undefined);
  assert.equal(limited.links?.attemptId, undefined);
  expectResponse(await staff.list({ contactEmail: contact.email }), 403);
  expectResponse(await staff.change(full, start), 403);
  expectResponse(await staff.change(full, cancellation, { reason }), 403);
  await grant(shop, ['orders:read', 'orders:read_private']);
  const staffDetail = read(await staff.detail(orderId));
  assert.equal(staffDetail.customer.contact.email, contact.email);
  assert.equal(staffDetail.links?.attemptId, undefined);
  await grant(shop, ['orders:read', 'orders:fulfill']);
  redacted(read(await staff.detail(orderId)));

  const byEmail = read(await api.list({ contactEmail: 'buyer@EXAMPLE.INVALID' }));
  redacted(byEmail);
  assert.ok(byEmail.items.some(item => item.orderId === orderId));
  assert.deepEqual(read(await api.list({ contactEmail: 'other@example.invalid' })).items, []);
  assert.deepEqual(read(await api.list({ orderNumber: full.orderNumber })).items.map(x => x.orderId), [orderId]);
  for (const params of [{ limit: '101' }, { limit: '0' }, { cursor: 'bad' }, { unknown: 'x' }]) {
    expectResponse(await api.list(params), 400);
  }
  console.log('Scoped admin reads, exact email filter, staff revocation and independent privacy/payment permissions passed.');
}

async function trail(purchase, kinds) {
  const { store: { shop }, orderId } = purchase;
  const events = await shop.source.query(`
    SELECT e.kind,e.version,e.actor_id,e.actor_role,e.occurred_at,e.recorded_at,n.kind AS notice
    FROM ecommerce_order_events e LEFT JOIN ecommerce_order_notices n
      ON n.order_id=e.order_id AND n.version=e.version
    WHERE e.order_id=$1 ORDER BY e.version`, [orderId]);
  assert.deepEqual(events.map(e => e.kind), kinds);
  const seen = new Set();
  for (const event of events) {
    assert.equal(event.notice, event.kind);
    assert.ok(event.actor_id && event.actor_role);
    assert.ok(event.recorded_at >= event.occurred_at);
    seen.add(event.version);
  }
  assert.equal(seen.size, kinds.length);
  const data = await purchase.guest();
  redacted(data);
  assert.deepEqual(data.events.map(e => e.kind), ['created', 'payment_recorded', ...kinds]);
  assert.equal(data.fulfillmentState, kinds.at(-1));
  assert.equal(data.orderState, 'closed');
  assert.equal(data.paymentState, 'paid');
  const detail = await purchase.detail();
  assert.equal(detail.orderState, 'closed');
  assert.deepEqual(detail.timeline.map(e => e.kind).slice(-kinds.length), kinds);
  assert.equal(detail.timeline.at(-1).details?.evidenceReference, evidenceReference);
}

async function rollback(purchase, current) {
  const { store: { shop: { source } }, api } = purchase;
  await source.query(`
    CREATE SEQUENCE fault_order;
    CREATE FUNCTION fail_notice() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM nextval('fault_order'); RAISE EXCEPTION 'synthetic_notice_fault'; END $$;
    CREATE TRIGGER fail_notice BEFORE INSERT ON ecommerce_order_notices FOR EACH ROW EXECUTE FUNCTION fail_notice()`);
  try {
    const failed = await api.change(current, start);
    assert.equal(failed.status, 500);
    assert.doesNotMatch(JSON.stringify(failed.body), /synthetic_notice_fault/);
    const [result] = await source.query(`
      SELECT is_called,(SELECT count(*)::int FROM ecommerce_order_events WHERE order_id=$1) AS events
      FROM fault_order`, [current.orderId]);
    assert.deepEqual(result, { is_called: true, events: 0 });
    const restored = await purchase.detail();
    assert.equal(restored.fulfillmentState, 'unfulfilled');
    assert.equal(restored.version, current.version);
  } finally {
    await source.query('DROP TRIGGER fail_notice ON ecommerce_order_notices; DROP FUNCTION fail_notice(); DROP SEQUENCE fault_order');
  }
}

const compete = (purchase, ...actions) => behindLock(purchase.store.shop.source,
  'SELECT pg_backend_pid() AS pid FROM ecommerce_orders WHERE id=$1 FOR UPDATE', purchase.orderId, ...actions);

async function shipping(purchase) {
  const { store: { shop }, api } = purchase;
  const current = await purchase.detail();
  expectResponse(await api.change(current, dispatch, tracking), 409);
  await rollback(purchase, current);
  const staff = admin(shop, '4');
  expectResponse(await api.change(current, start, { expectedVersion: 1 }), 400);
  expectResponse(await api.change(current, start, {}, 'invalid'), 400);
  const key = randomUUID();
  const replay = () => staff.change(current, start, {}, key);
  const [first, second] = await compete(purchase, replay, replay);
  const preparing = read(first);
  assert.deepEqual(read(second), preparing);
  assert.equal(preparing.fulfillmentState, 'preparing');
  assert.equal(BigInt(preparing.version), BigInt(current.version) + 1n);
  expectResponse(await staff.change(preparing, start, {}, key), 409, 'IDEMPOTENCY_KEY_REUSED');
  await grant(shop, ['orders:read']);
  expectResponse(await replay(), 403);
  expectResponse(await api.change(current, dispatch, tracking), 409, 'VERSION_CONFLICT');
  expectResponse(await api.change(preparing, ready), 409);
  expectResponse(await api.change(preparing, dispatch, { ...tracking, trackingUrl: 'https://foreign.invalid/track/LAB-102' }), 400);
  const dispatched = read(await api.change(preparing, dispatch, tracking));
  assert.equal(dispatched.fulfillmentState, 'dispatched');
  const details = await purchase.detail();
  assert.equal(details.delivery.trackingCode, tracking.trackingCode);
  assert.equal(details.delivery.trackingUrl, tracking.trackingUrl);
  const shipment = await purchase.guest();
  redacted(shipment);
  assert.equal(shipment.deliverySummary.trackingUrl, tracking.trackingUrl);
  assert.equal(shipment.deliverySummary.trackingCode, tracking.trackingCode);
  assert.equal(shipment.deliverySummary.carrier, tracking.carrier);
  assert.equal(shipment.deliverySummary.locationId, undefined);
  expectResponse(await api.change(dispatched, cancellation, { reason }), 409, 'FULFILLMENT_ALREADY_HANDOFF');
  for (const occurredAt of ['2001-01-01T00:00:00.000Z', '2099-01-01T00:00:00.000Z']) {
    expectResponse(await api.change(dispatched, deliver, { occurredAt }), 400);
  }
  const delivery = { occurredAt: await observedAt(purchase), evidenceReference };
  const handoffKey = randomUUID();
  const delivered = read(await api.change(dispatched, deliver, delivery, handoffKey));
  assert.deepEqual(read(await api.change(dispatched, deliver, delivery, handoffKey)), delivered);
  await trail(purchase, ['preparing', 'dispatched', 'delivered']);
  redacted(read(await staff.detail(purchase.orderId)));
  console.log('Shipping, notice rollback, replay, revoked permission, tracking policy, timestamps and final handoff passed.');
}

async function pickup(purchase) {
  const { api } = purchase;
  const current = await purchase.detail();
  assert.equal(current.delivery.kind, 'pickup');
  assert.ok(!current.customer.address);
  const preparing = read(await api.change(current, start));
  expectResponse(await api.change(preparing, dispatch, tracking), 409);
  const waiting = read(await api.change(preparing, ready));
  assert.equal(waiting.fulfillmentState, 'ready_for_pickup');
  const occurredAt = await observedAt(purchase);
  const verification = { kind: 'manual', evidenceReference };
  expectResponse(await api.change(waiting, collect, { occurredAt, verification: { kind: 'manual' } }), 400);
  expectResponse(await api.change(waiting, collect, { occurredAt, verification: { kind: 'pickup_code', code: '123456' } }), 400);
  const closed = read(await api.change(waiting, collect, { occurredAt, verification }));
  expectResponse(await api.change(closed, cancellation, { reason }), 409, 'FULFILLMENT_ALREADY_HANDOFF');
  await trail(purchase, ['preparing', 'ready_for_pickup', 'collected']);
  redacted(read(await admin(purchase.store.shop, '4').detail(purchase.orderId)));
  console.log('Pickup, manual evidence, restricted timeline, cancellation after handoff and guest status passed.');
}

async function facts({ orderId, store: { shop: { source } } }) {
  const [row] = await source.query(`
    SELECT o.status AS state,a.status AS attempt,r.state AS hold,c.status AS cart,
      q.status AS outbox,q.dispatched_at,
      (SELECT count(*)::int FROM ecommerce_inventory_movements m WHERE m.origin_id=o.id) AS moves,
      (SELECT count(*)::int FROM ecommerce_fintoc_captures t WHERE t.attempt_id=a.id) AS captures,
      (SELECT count(*)::int FROM ecommerce_fintoc_refunds f WHERE f.attempt_id=a.id) AS refunds,
      (SELECT count(*)::int FROM ecommerce_fintoc_effects e JOIN ecommerce_fintoc_captures t ON t.effect_id=e.effect_id
        WHERE t.attempt_id=a.id AND e.kind='refund_review') AS reviews
    FROM ecommerce_orders o JOIN ecommerce_payment_attempts a ON a.order_id=o.id
    JOIN ecommerce_carts c ON c.id=o.cart_id
    JOIN ecommerce_inventory_reservations r ON r.id=a.reservation_id
    JOIN ecommerce_payment_outbox q ON q.attempt_id=a.id
    WHERE o.id=$1`, [orderId]);
  return row;
}

async function cancelTests(app, store, lab) {
  const fresh = await order(store);
  const { api } = fresh;
  const initial = await fresh.detail();
  expectResponse(await api.change(initial, start), 409);
  const key = randomUUID();
  const cancel = () => api.change(initial, cancellation, { reason }, key);
  const [one, two] = await compete(fresh, cancel, cancel);
  assert.deepEqual(read(one), read(two));
  assert.equal(one.body.orderState, 'cancelled');
  const count = lab.counters.created;
  await app.get(AttemptWorker).runBatch();
  assert.equal(lab.counters.created, count);
  assert.deepEqual(await facts(fresh), {
    state: 'cancelled', attempt: 'expired', hold: 'released', cart: 'open', outbox: 'cancelled',
    dispatched_at: null, moves: 0, captures: 0, refunds: 0, reviews: 0,
  });
  redacted(await fresh.guest());

  for (const outcome of ['rejected', 'succeeded']) {
    const exposed = await order(store);
    const session = await openSession(app, exposed);
    const before = await exposed.detail();
    const submit = () => api.change(before, cancellation, { reason });
    const apply = () => app.get(FintocSettlement).runOne();
    if (outcome === 'succeeded') {
      // The PSP result is already durable. Race the merchant against the consumer applying it.
      await observe(app, exposed, session, outcome);
      const [response, result] = await compete(exposed, submit, apply);
      assert.equal(expectResponse(response, 202).orderState, 'cancellation_pending');
      assert.equal(result, 'review');
    } else {
      const pending = expectResponse(await submit(), 202);
      assert.equal(pending.orderState, 'cancellation_pending');
      expectResponse(await api.change(pending, start), 409);
      const held = await facts(exposed);
      assert.equal(held.hold, 'held');
      assert.equal(held.cart, 'checkout_locked');
      await observe(app, exposed, session, outcome);
      assert.equal(await apply(), 'declined');
    }
    const settled = await facts(exposed);
    assert.equal(settled.moves, 0);
    assert.equal(settled.refunds, 0);
    assert.equal(settled.captures, outcome === 'succeeded' ? 1 : 0);
    assert.equal(settled.state, outcome === 'succeeded' ? 'cancellation_pending' : 'cancelled');
    assert.equal(settled.hold, 'released');
    assert.equal(settled.reviews, settled.captures);
    assert.equal(settled.cart, outcome === 'rejected' ? 'open' : 'checkout_locked');
    const visible = await exposed.guest();
    assert.equal(visible.orderState, settled.state);
    redacted(visible);
  }
  const confirmed = await paid(app, store);
  const preparing = read(await api.change(await confirmed.detail(), start));
  const keyPaid = randomUUID();
  const cancelPaid = () => api.change(preparing, cancellation, { reason }, keyPaid);
  const [accepted, concurrent] = await compete(confirmed, cancelPaid, () => api.change(preparing, dispatch, tracking));
  const pending = expectResponse(accepted, 202);
  expectResponse(concurrent, 409, 'VERSION_CONFLICT');
  assert.deepEqual(expectResponse(await cancelPaid(), 202), pending);
  assert.equal(pending.orderState, 'cancellation_pending');
  expectResponse(await api.change(pending, dispatch, tracking), 409);
  const final = await facts(confirmed);
  assert.equal(final.hold, 'converted');
  assert.equal(final.moves, 1);
  assert.equal(final.captures, 1);
  assert.equal(final.refunds, 0);
  assert.equal(final.reviews, 1);
  redacted(await confirmed.guest());
  console.log('Cancellation before exposure, rejection, late payment and paid cancellation racing dispatch passed.');
}

async function checkBackfill(purchase, migration) {
  // Recreate pre-index orders inside a transaction rolled back before any HTTP assertions.
  const source = purchase.store.shop.source;
  const runner = source.createQueryRunner();
  await runner.connect();
  try {
    await runner.startTransaction();
    const [existing] = await runner.query('SELECT * FROM ecommerce_fulfillments WHERE order_id=$1', [purchase.orderId]);
    assert.equal(existing.source, 'checkout');
    await runner.query('ALTER TABLE ecommerce_orders DISABLE TRIGGER ecommerce_order_history');
    await runner.query('UPDATE ecommerce_orders SET contact_email_digest=NULL,contact_email_key=NULL');
    await runner.query('ALTER TABLE ecommerce_orders ENABLE TRIGGER ecommerce_order_history');
    await migration.down(runner);
    await migration.up(runner);
    const [rebuilt] = await runner.query('SELECT * FROM ecommerce_fulfillments WHERE order_id=$1', [purchase.orderId]);
    assert.deepEqual(rebuilt, { ...existing, source: 'backfill' });
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.release();
  }
  console.log('Rollback/reapply reconstructed delivery from the accepted snapshot and labelled its origin.');
}

async function listTests(shipment, collection, app) {
  const { api, store } = shipment;
  const first = read(await api.list({ limit: '1' }));
  assert.equal(first.items.length, 1);
  assert.equal(first.items[0].orderId, collection.orderId);
  assert.ok(first.nextCursor);
  expectResponse(await api.list({ cursor: first.nextCursor, orderState: 'confirmed' }), 400);
  const last = read(await api.list({ limit: '1', cursor: first.nextCursor }));
  assert.equal(last.items[0].orderId, shipment.orderId);
  assert.equal(last.nextCursor, null);
  const delivered = read(await api.list({
    orderState: 'closed', fulfillmentState: 'delivered', paymentState: 'paid',
    from: '2020-01-01T00:00:00Z', to: '2099-01-01T00:00:00Z',
  }));
  assert.deepEqual(delivered.items.map(x => x.orderId), [shipment.orderId]);
  const original = store.connection.key;
  try {
    store.connection.key = randomBytes(32);
    expectResponse(await api.list({ contactEmail: contact.email }), 503, 'ORDER_SEARCH_UNAVAILABLE');
    const degraded = await shipment.detail();
    assert.equal(degraded.customer, undefined);
    assert.equal(degraded.customerStatus, 'unavailable');
    assert.equal(read(await api.list()).items.length, 2);
  } finally {
    store.connection.key = original;
  }
  const db = app.get(DataSource);
  const logger = db.logger;
  const originalLog = logger.logQuery;
  const queries = [];
  try {
    logger.logQuery = (sql, values) => {
      if (sql.includes('/* ecommerce_order_list */')) queries.push({ sql, values });
    };
    assert.equal(read(await api.list()).items.length, 2);
  } finally {
    logger.logQuery = originalLog;
  }
  assert.equal(queries.length, 1);
  await explain(store.shop.source, shipment.orderId, queries[0]);
}

async function explain(source, orderId, { sql, values }) {
  // Keep real indexes and the exact HTTP query. Temporary relations shadow only this PG connection.
  await source.transaction(async tx => {
    await tx.query('SET LOCAL search_path = pg_temp, public');
    await tx.query(`
      CREATE TEMP TABLE ids ON COMMIT DROP AS
        SELECT g,gen_random_uuid() AS oid,gen_random_uuid() AS aid,gen_random_uuid() AS cart
        FROM generate_series(1,5000) g;
      CREATE TEMP TABLE ecommerce_orders (LIKE public.ecommerce_orders INCLUDING INDEXES) ON COMMIT DROP;
      CREATE TEMP TABLE ecommerce_payment_attempts (LIKE public.ecommerce_payment_attempts INCLUDING INDEXES) ON COMMIT DROP;
      CREATE TEMP TABLE ecommerce_fulfillments (LIKE public.ecommerce_fulfillments INCLUDING INDEXES) ON COMMIT DROP;`);
    await tx.query(`
      INSERT INTO ecommerce_orders
      SELECT (jsonb_populate_record(NULL::ecommerce_orders,to_jsonb(o)||jsonb_build_object(
        'id',i.oid,'order_number',i.g,'cart_id',i.cart,'quote_id',gen_random_uuid(),
        'created_at',o.created_at-i.g*interval '1 minute'))).*
      FROM public.ecommerce_orders o CROSS JOIN ids i WHERE o.id=$1`, [orderId]);
    await tx.query(`
      INSERT INTO ecommerce_payment_attempts
      SELECT (jsonb_populate_record(NULL::ecommerce_payment_attempts,to_jsonb(a)||jsonb_build_object(
        'id',i.aid,'order_id',i.oid,'cart_id',i.cart,'reservation_id',gen_random_uuid(),
        'session_reference',gen_random_uuid(),'external_reference',left(md5(i.aid::text),26)))).*
      FROM public.ecommerce_payment_attempts a CROSS JOIN ids i WHERE a.order_id=$1`, [orderId]);
    await tx.query(`
      INSERT INTO ecommerce_fulfillments
      SELECT (jsonb_populate_record(NULL::ecommerce_fulfillments,to_jsonb(f)||jsonb_build_object('order_id',i.oid))).*
      FROM public.ecommerce_fulfillments f CROSS JOIN ids i WHERE f.order_id=$1`, [orderId]);
    await tx.query('ANALYZE ecommerce_orders; ANALYZE ecommerce_payment_attempts; ANALYZE ecommerce_fulfillments');
    const [row] = await tx.query('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + sql, values);
    const [{ Plan: plan, 'Execution Time': ms }] = row['QUERY PLAN'];
    assert.equal(plan['Actual Rows'], 26);
    function scans(node) {
      const here = node['Relation Name'] ? [node['Relation Name'] + ':' + node['Node Type']] : [];
      return here.concat((node.Plans ?? []).flatMap(scans));
    }
    console.log('Administrative first page, 5000 synthetic orders, 25+1 rows, ' + ms + ' ms. ' + scans(plan).join(', '));
  });
}

await withBusinessHttpLab({
  database: 'ecommerce_orders_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  const migrations = source.migrations;
  source.migrations = migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794480000000);
  const migration = source.migrations.find(m => m.name === 'CreateEcommerceFulfillments1794480000000');
  assert.ok(migration);
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  const lab = await startCheckoutLab();
  try {
    const cart = { ...pilot, enabled: true };
    const stores = new Map();
    let app;
    const send = await startHttp({
      overrides: [
        [CartPilot, cart],
        [AttemptPilot, { connection: scope => stores.get(scope.storeId)?.connection ?? null }],
        [FintocTestConnections, { find: scope => stores.get(scope.storeId)?.binding ?? null }],
        [FintocHttp, { send: lab.transport }],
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
    const shipment = await paid(app, a, 'shipping', async purchase => {
      await checkBackfill(purchase, migration);
      source.migrations = migrations;
      await source.runMigrations({ transaction: 'all' });
    });
    const collection = await paid(app, a, 'pickup');
    await accessTests(shipment, b);
    cart.enabled = false;
    await shipping(shipment);
    await pickup(collection);
    await listTests(shipment, collection, app);
    cart.enabled = true;
    await cancelTests(app, b, lab);
    const receipts = await source.query("SELECT result FROM ecommerce_admin_receipts WHERE result ? 'orderId'");
    const audit = await source.query("SELECT * FROM ecommerce_store_audit WHERE resource_type='order' OR action='search_order_email'");
    const jobs = await source.query('SELECT * FROM ecommerce_order_notices');
    assert.ok(receipts.length && jobs.length);
    assert.ok(audit.some(row => row.action === 'search_order_email'));
    assert.ok(audit.some(row => row.action === 'read_private_order' && row.actor_id === '4'));
    redacted({ receipts, audit, jobs });
    await assert.rejects(source.transaction(tx => migration.down(tx.queryRunner)), /fulfillment_rollback_would_lose_evidence/);
    console.log('Rollback guard verified. No customer contact or restricted evidence in audit, receipts or notice jobs.');
  } finally {
    await lab.close();
  }
});
