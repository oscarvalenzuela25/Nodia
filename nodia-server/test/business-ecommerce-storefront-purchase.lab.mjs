// EC-F1-13. Run with Node after building Server and the storefront. Only this Nest test module
// accepts synthetic orders. No environment configuration enables its pilots in production.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import { editProduct, origin, pilot, prepareShop, publishConfig, rollingCheckoutDates } from './fixtures/business-ecommerce-checkout.fixture.mjs';
import { labSender, mailbox } from './fixtures/business-ecommerce-mail.fixture.mjs';
import { servePurchaseLab } from './fixtures/business-ecommerce-purchase-http.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { RefundWorker } = await import('../dist/ecommerce/aftercare/refund-worker.js');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { NotificationPilot } = await import('../dist/ecommerce/notifications/notification-pilot.js');
const { NotificationWorker } = await import('../dist/ecommerce/notifications/notification-worker.js');
const { AttemptPilot, openFintocSession, syntheticDestination } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { AttemptWorker } = await import('../dist/ecommerce/checkout/attempt.worker.js');
const { FintocTestConnections, FintocHttp } = await import('../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');
const { FintocReconciliation } = await import('../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js');
const { FintocSettlement } = await import('../dist/ecommerce/checkout/fintoc/fintoc-settlement.js');

function describe(shop) {
  const products = Object.fromEntries(Object.entries(shop.lines).map(([code, { variantId }]) =>
    [code, { path: '/productos/' + code, variantId }]));
  return { origin: origin(shop), products };
}

async function inspect(source, id) {
  return source.query(`
    SELECT a.id AS "attemptId",a.store_id AS "storeId",o.id AS "orderId",a.status,o.status AS "orderStatus",
      c.status AS "cartStatus",o.total_minor::text AS "totalMinor",r.state AS hold,d.incident,
      (SELECT count(*)::int FROM ecommerce_fintoc_captures WHERE attempt_id=a.id) AS captures,
      (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE origin_id=o.id AND kind='checkout_capture') AS moves
    FROM ecommerce_payment_attempts a JOIN ecommerce_orders o ON o.id=a.order_id
    JOIN ecommerce_carts c ON c.id=a.cart_id JOIN ecommerce_inventory_reservations r ON r.id=a.reservation_id
    LEFT JOIN ecommerce_fintoc_dispatches d ON d.attempt_id=a.id
    WHERE $1::uuid IS NULL OR a.id=$1 ORDER BY a.created_at,a.id`, [id ?? null]);
}

// Drive the simulator and real consumers. Never write a desired payment/order status into PG.
async function advance(source, app, store, id, action) {
  const { account, connection, binding, payments } = store;
  assert.equal(connection.provider, 'fintoc');
  const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [id]);
  const session = openFintocSession(connection, id, check.sealed_session);
  if (action === 'expire') {
    account.elapse(session);
  } else if (action !== 'review') {
    if (!payments.has(id)) {
      const payment = account.startPayment(session, 'card');
      account.advancePayment(payment, 'pending');
      payments.set(id, payment);
    }
    if (action !== 'pending') account.advancePayment(payments.get(id), action === 'confirm' ? 'succeeded' : 'rejected');
  }
  // Move just this check to the front. A stale connection exercises the review path without a payment.
  await source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()-interval '1 day' WHERE attempt_id=$1", [id]);
  if (action === 'review') binding.credentialGeneration++;
  try {
    await app.get(FintocReconciliation).runOne();
    await app.get(FintocSettlement).runOne();
  } finally {
    if (action === 'review') binding.credentialGeneration--;
  }
}

function controls(source, app, stores, cart, mail) {
  return async ({ action, attemptId: id, enabled, store: name, sku, amount }) => {
    if (action === 'pause') {
      assert.equal(typeof enabled, 'boolean');
      cart.enabled = !enabled;
      return { paused: enabled };
    }
    if (action === 'price') {
      const { shop } = [...stores.values()].find(item => item.shop.name === name);
      assert.ok(Object.hasOwn(shop.lines, sku) && Number.isSafeInteger(amount) && amount > 0);
      await editProduct(shop, sku, { sale_price: amount });
      return { sku, amount };
    }
    if (action === 'inspect' && !id) return { attempts: await inspect(source) };
    assert.equal(typeof id, 'string');
    const [row] = await inspect(source, id);
    const store = stores.get(row.storeId);
    if (action === 'inspect') return row;
    if (['ship', 'deliver', 'collect', 'return', 'refund'].includes(action)) {
      const { shop } = store;
      const { businessId } = shop.scope;
      const base = shop.path + '/orders/' + row.orderId;
      const detail = await shop.send('GET', base + '?businessId=' + businessId, shop.actor);
      assert.equal(detail.status, 200);
      let version = detail.body.version;
      if (action === 'return' || action === 'refund') {
        const post = async (path, fields, status) => {
          const response = await shop.send('POST', base + '/' + path, shop.actor,
            { businessId, expectedVersion: version, ...fields }, { 'Idempotency-Key': randomUUID() });
          assert.equal(response.status, status, response.body?.code);
          return response.body;
        };
        const lines = [{ orderLineId: detail.body.lines[0].orderLineId, quantity: 1 }];
        const reason = 'Prueba de seguimiento';
        if (action === 'return') {
          const opened = await post('returns', { lines, reason, reasonKind: 'commercial' }, 201);
          version = opened.version;
          const [{ instant }] = await source.query('SELECT clock_timestamp() AS instant');
          const received = await post('returns/' + opened.returnId + '/receive', {
            occurredAt: instant.toISOString(), lines: [{ returnLineId: opened.lines[0].returnLineId, quantity: 1,
              disposition: 'inspection_pending' }],
          }, 200);
          return { state: received.state };
        }
        const payment = store.payments.get(id);
        store.account.finance(payment, { fee: 0, balance: 0, refundFee: 0 });
        const quote = await post('refunds/quotes', { lines, reason, includeShipping: false,
          returnId: detail.body.returns[0].returnId }, 201);
        const refund = await post('refunds', { refundQuoteId: quote.refundQuoteId }, 202);
        const worker = app.get(RefundWorker);
        assert.equal(await worker.runOne(), 'pending');
        store.account.advanceRefund(store.account.statement(payment).refunds[0].id, 'succeeded');
        await source.query('UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp() WHERE refund_id=$1',
          [refund.refundId]);
        return { state: await worker.runOne() };
      }
      const apply = async (path, fields = {}) => {
        const result = await shop.send('POST', base + '/fulfillment/' + path, shop.actor,
          { businessId, expectedVersion: version, ...fields }, { 'Idempotency-Key': randomUUID() });
        assert.equal(result.status, 200);
        version = result.body.version;
        return { state: result.body.fulfillmentState };
      };
      if (action !== 'deliver') await apply('start');
      if (action === 'ship') return apply('dispatch', {
        carrier: 'Operador de prueba', trackingCode: 'LAB-102', trackingUrl: 'https://tracking.example.test/track/LAB-102',
      });
      if (action === 'collect') await apply('ready-for-pickup');
      const [{ instant }] = await source.query('SELECT clock_timestamp() AS instant');
      return apply(action, { occurredAt: instant.toISOString(), ...(action === 'collect' &&
        { verification: { kind: 'manual', evidenceReference: 'LAB-MANUAL' } }) });
    }
    if (action === 'access') {
      assert.equal(await app.get(NotificationWorker).runOne(), 'submitted');
      const message = mail.state.sent.pop();
      const [notice] = await source.query(`SELECT job_id AS id FROM ecommerce_notifications
        WHERE order_id=$1 AND kind='order_confirmed'`, [row.orderId]);
      assert.equal(message.reference, notice.id);
      assert.equal(message.to, 'qa@' + store.shop.name + '.invalid');
      assert.ok(message.text.includes('Copia del contrato'));
      const link = new URL(message.text.split('\n').at(-1));
      assert.ok(link.origin === origin(store.shop) && link.pathname === '/pedido/acceso' && !link.search);
      return { token: link.hash.slice('#token='.length) };
    }
    if (action === 'expireAccess') {
      await source.query(`UPDATE ecommerce_order_access SET expires_at=clock_timestamp(),
        session_expires_at=CASE WHEN redeemed_at IS NOT NULL THEN clock_timestamp() END WHERE order_id=$1`, [row.orderId]);
      return { expired: true };
    }
    assert.ok(['ready', 'confirm', 'reject', 'pending', 'expire', 'review'].includes(action));
    if (row.status === 'queued') await app.get(AttemptWorker).runBatch();
    if (action !== 'ready') await advance(source, app, store, id, action);
    return (await inspect(source, id))[0];
  };
}

await withBusinessHttpLab({
  database: 'ecommerce_storefront_purchase_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  const lab = await startCheckoutLab();
  try {
    const cart = { ...pilot, enabled: true };
    const stores = new Map();
    const mail = mailbox(stores);
    let app;
    const send = await startHttp({
      overrides: [
        [CartPilot, cart],
        [NotificationPilot, mail.transport],
        [AttemptPilot, { connection: scope => stores.get(scope.storeId)?.connection ?? null }],
        [FintocTestConnections, { find: scope => stores.get(scope.storeId)?.binding ?? null }],
        [FintocHttp, { send: lab.transport }],
      ],
      configureApp: instance => { app = instance; },
    });
    for (const [actor, name] of [['1', 'naranjo'], ['2', 'bruma']]) {
      const shop = await prepareShop(source, send, actor, name, { publishSupport: true });
      // Unlike the historical quote fixtures, the browser checks a live clock.
      shop.delivery.businessDates = rollingCheckoutDates();
      await publishConfig(shop, 'delivery', shop.delivery);
      await publishConfig(shop, 'tax', shop.tax);
      const connection = { connectionId: randomUUID(), credentialGeneration: 1, key: randomBytes(32),
        destination: syntheticDestination };
      const store = { shop, connection, sender: labSender(shop) };
      if (name === 'naranjo') {
        connection.provider = 'fintoc';
        store.account = lab.account();
        store.payments = new Map();
        store.binding = { ...shop.scope, connectionId: connection.connectionId, credentialGeneration: 1,
          mode: 'test', secret: store.account.secret };
      }
      stores.set(shop.scope.storeId, store);
    }
    const info = Object.fromEntries([...stores.values()].map(({ shop }) => [shop.name, describe(shop)]));
    await servePurchaseLab(info, await app.getUrl(), controls(source, app, stores, cart, mail));
  } finally {
    await lab.close();
  }
});
