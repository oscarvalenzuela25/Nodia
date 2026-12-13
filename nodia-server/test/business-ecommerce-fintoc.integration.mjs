// EC-F1-12A/B/C/D. No Fintoc account. Only the disposable HTTP listener receives session requests.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { checkRefunds } from './fixtures/business-ecommerce-fintoc-refunds.fixture.mjs';
import { signalLab } from './fixtures/business-ecommerce-fintoc-signals.fixture.mjs';
import { quoted } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import {
  pilot, prepareShop, privateBody, profile, publishConfig, storefront,
} from './fixtures/business-ecommerce-checkout.fixture.mjs';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { AttemptPilot } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { FintocCheckoutSessions, FintocTestConnections, FintocHttp } =
  await import('../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');

// Read a committed synthetic intent. Keep the EC-F1-11 job and its synthetic launch path untouched.
async function readIntent(source, scope, receipt) {
  const [row] = await source.query(`
    SELECT a.business_id AS "businessId",a.store_id AS "storeId",a.connection_id AS "connectionId",
      a.credential_generation AS "credentialGeneration",a.id AS "attemptId",a.session_reference AS "sessionReference",
      a.created_at AS "createdAt",a.launch_deadline AS "launchDeadline",a.reservation_expires_at AS "reservationExpiresAt",
      o.total_minor::text AS "amountMinor",o.currency
    FROM ecommerce_payment_attempts a
    JOIN ecommerce_orders o ON o.id=a.order_id
    JOIN ecommerce_payment_outbox j ON j.attempt_id=a.id AND j.status='ready' AND j.dispatched_at IS NULL
    JOIN ecommerce_inventory_reservations r ON r.id=a.reservation_id AND r.state='held'
    WHERE a.business_id=$1 AND a.store_id=$2 AND a.id=$3 AND a.order_id=$4
      AND a.mode='synthetic' AND a.environment='lab' AND a.status='queued' AND a.sealed_token IS NULL
      AND a.launch_issued_at IS NULL AND o.status='pending_payment'`,
  [scope.businessId, scope.storeId, receipt.attemptId, receipt.orderId]);
  return row;
}

async function checkPayments(source, checkout, { shop, account }, paymentType, skus) {
  const inventory = () => source.query(`
    SELECT p.id, p.stock, (SELECT count(*) FROM ecommerce_inventory_movements WHERE product_id=p.id) AS movements
    FROM products p WHERE p.business_id=$1 ORDER BY p.id`, [shop.scope.businessId]);
  const before = await inventory();
  const cases = {};
  const transfer = paymentType === 'bank_transfer';
  const scenarios = ['success', 'rejection', 'failure', 'left_before', 'left_during'];
  for (const [index, scenario] of scenarios.entries()) {
    const order = await quoted(shop, { [skus[index]]: 1 });
    const receipt = privateBody(await order.submit(), 202);
    const intent = await readIntent(source, shop.scope, receipt);
    const session = await checkout.createHostedSession(intent);
    assert.equal(session.kind, 'prepared');
    const { sessionId } = session;
    cases[scenario] = { intent, sessionId };
    const base = { kind: 'observed', sessionId };
    if (scenario === 'left_before') {
      account.abandon(sessionId);
      assert.deepEqual(await checkout.observePayment(intent, sessionId),
        { ...base, status: 'created', payment: 'unobserved' });
      account.elapse(sessionId);
      assert.deepEqual(await checkout.observePayment(intent, sessionId),
        { ...base, status: 'expired', payment: 'unobserved' });
    } else {
      const paymentId = account.startPayment(sessionId, paymentType);
      cases[scenario].paymentId = paymentId;
      const link = { paymentId, paymentType };
      const check = async (status, paymentStatus, payment) => {
        assert.deepEqual(await checkout.observePayment(intent, sessionId, link),
          { ...base, ...link, status, paymentStatus, payment });
      };
      await check('in_progress', 'in_progress', 'pending');
      if (scenario === 'success') {
        account.advancePayment(paymentId, 'requires_action');
        await check('finished', 'requires_action', 'pending');
        account.advancePayment(paymentId, 'succeeded');
        await check('finished', 'succeeded', 'succeeded');
        await check('finished', 'succeeded', 'succeeded');
      } else if (scenario === 'rejection') {
        account.advancePayment(paymentId, 'pending');
        await check('finished', 'pending', 'pending');
        account.advancePayment(paymentId, 'rejected', transfer ? 'insufficient_funds' : 'card_declined');
        await check('finished', 'rejected', 'rejected');
      } else if (scenario === 'failure') {
        account.advancePayment(paymentId, 'failed', transfer ? 'widget_closed' : 'authentication_failed');
        await check('in_progress', 'failed', transfer ? 'abandoned' : 'failed');
      } else {
        account.abandon(sessionId);
        await check('in_progress', 'in_progress', 'pending');
        account.elapse(sessionId);
        await check('expired', 'expired', 'expired');
      }
    }
    cases[scenario].check = async () => assert.deepEqual(await readIntent(source, shop.scope, receipt), intent);
    await cases[scenario].check();
  }
  assert.deepEqual(await inventory(), before);
  const bootstrap = expectResponse(await shop.send('GET', storefront + '/bootstrap', null, undefined, shop.viewer), 200);
  assert.equal(bootstrap.acceptsNewOrders, false);
  console.log(paymentType, 'verified across five simulated checkouts. Stock and movement counts unchanged.');
  return { ...cases, account, unchanged: async () => assert.deepEqual(await inventory(), before) };
}

await withBusinessHttpLab({
  database: 'ecommerce_fintoc_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  // Exercise this migration's rollback before installing any subsequent foreign keys.
  const migrations = source.migrations;
  source.migrations = migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794450000000);
  await source.runMigrations({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  const applied = await source.runMigrations({ transaction: 'all' });
  assert.deepEqual(applied.map(m => m.name), ['CreateEcommerceFintocSignals1794450000000']);
  source.migrations = migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794460000000);
  await source.runMigrations({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  const refunds = await source.runMigrations({ transaction: 'all' });
  assert.deepEqual(refunds.map(m => m.name), ['CreateEcommerceFintocRefunds1794460000000']);
  // Exercise the current application against the expanded order schema after the historical rollback check.
  source.migrations = migrations;
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  const lab = await startCheckoutLab();
  try {
    const connections = new Map();
    const bindings = new Map();
    const signals = signalLab(source, lab);
    let app;
    const send = await startHttp({
      controllers: [signals.controller],
      overrides: [
        signals.endpointOverride,
        [CartPilot, { ...pilot, enabled: true }],
        [AttemptPilot, { connection: scope => connections.get(scope.storeId) ?? null }],
        [FintocTestConnections, { find: scope => bindings.get(scope.storeId) ?? null }],
        [FintocHttp, { send: signals.transport }],
      ],
      configureApp: instance => { app = instance; signals.configure(app); },
    });
    const checkout = app.get(FintocCheckoutSessions);
    const stores = new Map();
    for (const [actor, name] of [['1', 'naranjo'], ['2', 'bruma']]) {
      const shop = await prepareShop(source, send, actor, name);
      await publishConfig(shop, 'delivery', shop.delivery);
      await publishConfig(shop, 'tax', shop.tax);
      const { businessId, storeId } = shop.scope;
      const connectionId = randomUUID();
      connections.set(storeId, { connectionId, credentialGeneration: 1, key: randomBytes(32),
        destination: 'https://payments.invalid/launch' });
      const account = lab.account();
      bindings.set(storeId, { businessId, storeId, connectionId, credentialGeneration: 1, mode: 'test',
        secret: account.secret });
      signals.register(bindings.get(storeId), account);
      stores.set(name, { shop, account });
    }

    let first;
    for (const [index, example] of profile.quotes.entries()) {
      const { shop, account } = stores.get(example.store);
      const order = await quoted(shop, example.items, example.method === 'A-01' ? 'pickup' : 'shipping');
      const receipt = privateBody(await order.submit(), 202);
      const current = () => readIntent(source, shop.scope, receipt);
      const intent = await current();
      assert.equal(intent.amountMinor, example.totals.total);
      assert.equal(new FintocTestConnections().find(intent), null);
      if (index === 0) {
        account.loseNextResponse();
        assert.deepEqual(await checkout.createHostedSession(intent), { kind: 'uncertain', reason: 'transport' });
        assert.equal(lab.counters.created, 1);
      }
      // Recover the same operation from the database, including its original absolute expiry.
      const session = await checkout.createHostedSession(await current());
      assert.equal(session.kind, 'prepared');
      assert.equal(lab.counters.created, index + 1);
      assert.deepEqual(Object.keys(session).sort(), ['expiresAt', 'kind', 'redirectUrl', 'sessionId']);
      const id = session.sessionId;
      const view = await checkout.observeSession(intent, id);
      assert.deepEqual(view, { kind: 'observed', status: 'created', sessionId: id, payment: 'unobserved' });
      if (first) {
        const mismatch = await checkout.expireSession(intent, first);
        assert.equal(mismatch.kind, 'uncertain');
        assert.equal(mismatch.httpStatus, index === 2 ? 404 : undefined);
      } else first = id;
      const closed = await checkout.expireSession(intent, id);
      assert.equal(closed.status, 'expired');
      assert.deepEqual(await checkout.expireSession(intent, id), closed);
      // The provider returns its original creation receipt. The fresh read must override it.
      assert.deepEqual(await checkout.createHostedSession(await current()),
        { kind: 'uncertain', reason: 'session_changed' });
      assert.deepEqual(await current(), intent);
      const bootstrap = expectResponse(await send('GET', storefront + '/bootstrap', null, undefined, shop.viewer), 200);
      assert.equal(bootstrap.acceptsNewOrders, false);
    }
    assert.equal(lab.counters.expired, 3);
    assert.equal(lab.counters.replayed, 4);
    assert.equal(lab.counters.created, 3);
    console.log('Local Fintoc v2 contract. Two stores, three CLP sessions, one recovery, three expirations.');
    const card = await checkPayments(source, checkout, stores.get('naranjo'), 'card',
      ['pan-500g', 'pan-500g', 'pan-500g', 'leche-1l', 'leche-1l']);
    const bank = await checkPayments(source, checkout, stores.get('bruma'), 'bank_transfer',
      ['cojin-oliva', 'cojin-oliva', 'cojin-oliva', 'cojin-oliva', 'bandeja']);
    await checkRefunds({ source, app, card, bank, lab });
    await assert.rejects(source.transaction(tx => source.migrations.find(m => m.name === refunds[0].name).down(tx.queryRunner)),
      /fintoc_refund_rollback_would_lose_evidence/);
    await signals.verify(app, card, bank);
    await assert.rejects(source.transaction(tx => source.migrations.find(m => m.name === applied[0].name).down(tx.queryRunner)),
      /fintoc_rollback_would_lose_evidence/);
    assert.equal(lab.counters.created, 13);
    assert.equal(lab.counters.expired, 7);
    console.log('No checkout launch, payment, job dispatch or reservation conversion. Both storefronts closed.');
  } finally {
    await lab.close();
  }
});
