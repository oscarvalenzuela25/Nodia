// Disposable EC-F1-17 lab. Email and fiscal evidence never leave this process.
import assert from 'node:assert/strict';
import { labSender, mailbox } from './business-ecommerce-mail.fixture.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { contact, quoted } from './business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './business-ecommerce-cart-store.fixture.mjs';
import { intent, pilot, prepareShop, privateBody, publishConfig, rollingCheckoutDates } from './business-ecommerce-checkout.fixture.mjs';

const { withBusinessHttpLab } = await import('./business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../../dist/product/product.module.js');
const { CartPilot } = await import('../../dist/ecommerce/checkout/cart-pilot.js');
const { AttemptPilot, openFintocSession, syntheticDestination } = await import('../../dist/ecommerce/checkout/attempt-pilot.js');
const { AttemptWorker } = await import('../../dist/ecommerce/checkout/attempt.worker.js');
const { FintocTestConnections, FintocHttp } = await import('../../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');
const { FintocReconciliation } = await import('../../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js');
const { FintocSettlement } = await import('../../dist/ecommerce/checkout/fintoc/fintoc-settlement.js');
const { RefundWorker } = await import('../../dist/ecommerce/aftercare/refund-worker.js');
const { FiscalPilot } = await import('../../dist/ecommerce/fiscal/fiscal.js');
const { NotificationPilot } = await import('../../dist/ecommerce/notifications/notification-pilot.js');
const { NotificationWorker } = await import('../../dist/ecommerce/notifications/notification-worker.js');

export function response(result, status = 200, code) {
  assert.equal(result.status, status, result.body?.code);
  if (code) assert.equal(result.body.code, code);
  return result.body;
}

export async function instant(source) {
  return (await source.query('SELECT clock_timestamp() AS instant'))[0].instant.toISOString();
}

export function admin(shop, orderId) {
  const path = shop.path + '/orders/' + orderId;
  const { businessId } = shop.scope;
  return {
    read: (suffix = '', actor = shop.actor, query) =>
      shop.send('GET', path + suffix + '?' + new URLSearchParams({ businessId, ...query }), actor),
    write: (suffix, fields, actor = shop.actor, key = randomUUID()) =>
      shop.send('POST', path + suffix, actor, { businessId, ...fields }, intent(key)),
  };
}

// Actual checkout, capture and refund workers. Only the remote endpoints are simulated.
export async function purchase(store, sku, quantity, mode = 'shipping') {
  const { app, shop, account, connection } = store;
  const { source } = shop;
  const ctx = await quoted(shop, { [sku]: quantity }, mode === 'pickup' ? mode : 'shipping');
  const email = mode === 'late' ? contact.email : 'qa@' + shop.name + '.invalid';
  const { orderId, attemptId } = privateBody(await ctx.submit({ ...ctx.body, contact: { ...contact, email } }), 202);
  const api = admin(shop, orderId);
  const result = { store, shop, orderId, email, ...api, totals: ctx.quote.totals };
  const cancel = async status => response(await api.write('/cancellation', {
    expectedVersion: response(await api.read()).version, reason: 'Anulación de prueba',
  }), status).orderState;
  if (mode === 'cancel') {
    assert.equal(await cancel(200), 'cancelled');
    return result;
  }
  await app.get(AttemptWorker).runBatch();
  const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [attemptId]);
  const session = openFintocSession(connection, attemptId, check.sealed_session);
  if (mode === 'late') assert.equal(await cancel(202), 'cancellation_pending');
  const payment = account.startPayment(session, shop.name === 'bruma' ? 'bank_transfer' : 'card');
  account.advancePayment(payment, 'pending');
  account.advancePayment(payment, 'succeeded');
  await source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()-interval '1 day' WHERE attempt_id=$1", [attemptId]);
  assert.equal(await app.get(FintocReconciliation).runOne(), 'observed');
  assert.equal(await app.get(FintocSettlement).runOne(), mode === 'late' ? 'review' : 'confirmed');
  return { ...result, payment };
}

export async function refund({ shop, store: { app, account }, payment, read, write }) {
  account.finance(payment, { fee: 0, balance: 0, refundFee: 0 });
  const detail = response(await read());
  const quote = response(await write('/refunds/quotes', {
    expectedVersion: detail.version, lines: [{ orderLineId: detail.lines[0].orderLineId, quantity: 1 }],
    includeShipping: false, reason: 'Devolución parcial',
  }), 201);
  const { refundId } = response(await write('/refunds', {
    expectedVersion: quote.orderVersion, refundQuoteId: quote.refundQuoteId,
  }), 202);
  const worker = app.get(RefundWorker);
  assert.equal(await worker.runOne(), 'pending');
  const [remote] = account.statement(payment).refunds;
  assert.equal(remote.amount, Number(quote.amount));
  account.advanceRefund(remote.id, 'succeeded');
  await shop.source.query('UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp() WHERE refund_id=$1', [refundId]);
  assert.equal(await worker.runOne(), 'confirmed');
  return { refundId, amount: quote.amount };
}

export async function prepareCommunicationsLab(source, startHttp, lab, { overrides = [], onReady, liveCalendar = false } = {}) {
  const stores = new Map();
  const cart = { ...pilot, enabled: true };
  if (liveCalendar) cart.businessNow = now => now;
  const { state, transport } = mailbox(stores);
  const evidence = new Map();
  let app;
  const send = await startHttp({
    overrides: [
      ...overrides,
      [CartPilot, cart],
      [AttemptPilot, { connection: scope => stores.get(scope.storeId)?.connection ?? null }],
      [FintocTestConnections, { find: scope => stores.get(scope.storeId)?.binding ?? null }],
      [FintocHttp, { send: lab.transport }],
      [NotificationPilot, transport],
      [FiscalPilot, {
        profile: scope => stores.get(scope.storeId)?.issuer ?? null,
        evidence: (_scope, reference) => evidence.get(reference) ?? null,
      }],
    ],
    configureApp: instance => { app = instance; },
    onReady,
  });
  for (const [actor, name] of [['1', 'naranjo'], ['2', 'bruma']]) {
    const shop = await prepareShop(source, send, actor, name, { publishSupport: true });
    if (liveCalendar) shop.delivery.businessDates = rollingCheckoutDates();
    await publishConfig(shop, 'delivery', shop.delivery);
    await publishConfig(shop, 'tax', shop.tax);
    const account = lab.account();
    const connectionId = randomUUID();
    stores.set(shop.scope.storeId, {
      app, shop, account, evidence,
      binding: { ...shop.scope, connectionId, credentialGeneration: 1, mode: 'test', secret: account.secret },
      connection: { connectionId, credentialGeneration: 1, key: randomBytes(32),
        destination: syntheticDestination, provider: 'fintoc' },
      issuer: { ...shop.scope, model: shop.tax.fiscalModel, revision: shop.tax.validationRef,
        issuerTaxId: name === 'naranjo' ? 'LAB-A' : 'LAB-B', deadlineHours: 24 },
      sender: labSender(shop),
    });
  }
  const [a, b] = stores.values();
  return { a, b, cart, mail: state, source, worker: app.get(NotificationWorker), counters: lab.counters };
}

export function withCommunicationsLab(run) {
  return withBusinessHttpLab({
    database: 'ecommerce_communications_test', seedAuthority: false, modules: [EcommerceModule, ProductModule],
    migrations: [fileURLToPath(new URL('../../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
  }, async ({ source, startHttp }) => {
    source.migrations = source.migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794530000000);
    for (const id of ['1794520000000', '1794530000000']) {
      assert.ok(source.migrations.some(m => (m.name ?? m.constructor.name).endsWith(id)));
    }
    await source.runMigrations({ transaction: 'all' });
    await source.undoLastMigration({ transaction: 'all' });
    await source.undoLastMigration({ transaction: 'all' });
    await source.runMigrations({ transaction: 'all' });
    await seedActors(source);
    const lab = await startCheckoutLab();
    try {
      await run(await prepareCommunicationsLab(source, startHttp, lab));
      await assert.rejects(source.undoLastMigration({ transaction: 'all' }), /notification_rollback_would_lose_evidence/);
      // The notification guard blocks TypeORM from rolling back the preceding migration.
      const fiscal = source.migrations.find(m => (m.name ?? m.constructor.name).endsWith('1794520000000'));
      await assert.rejects(source.transaction(tx => fiscal.down(tx.queryRunner)), /fiscal_rollback_would_lose_evidence/);
    } finally {
      await lab.close();
    }
  });
}
