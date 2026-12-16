// EC-F1-16. Exercise multipart admission, worker recovery and financial reporting on the compiled API.
// Only the simulator transport may see the per-test payment account. No external credentials or calls.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startCheckoutLab } from '../../ops/lab/ecommerce/fintoc.fixture.mjs';
import { contact, quoted } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';
import { address, intent, pilot, prepareShop, privateBody, publishConfig } from './fixtures/business-ecommerce-checkout.fixture.mjs';

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { BusinessCashModule } = await import('../dist/business-cash/business-cash.module.js');
const { SaleModule } = await import('../dist/sale/sale.module.js');
const { CartPilot } = await import('../dist/ecommerce/checkout/cart-pilot.js');
const { AttemptPilot, openFintocSession, syntheticDestination } = await import('../dist/ecommerce/checkout/attempt-pilot.js');
const { AttemptWorker } = await import('../dist/ecommerce/checkout/attempt.worker.js');
const { FintocTestConnections, FintocHttp } = await import('../dist/ecommerce/checkout/fintoc/fintoc-sessions.js');
const { FintocReconciliation } = await import('../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js');
const { FintocSettlement } = await import('../dist/ecommerce/checkout/fintoc/fintoc-settlement.js');
const { RefundWorker } = await import('../dist/ecommerce/aftercare/refund-worker.js');
const { SettlementWorker } = await import('../dist/ecommerce/settlements/settlement-worker.js');
const { settlement } = JSON.parse(await readFile(new URL('../../ops/lab/ecommerce/profile.fixture.json', import.meta.url), 'utf8'));

function expectResponse(response, status = 200, code) {
  assert.equal(response.status, status, response.body?.code);
  if (code) assert.equal(response.body.code, code);
  return response.body;
}

async function grant(shop, capabilities) {
  const { businessId } = shop.scope;
  const { version } = expectResponse(await shop.current()).store;
  expectResponse(await shop.send('PUT', shop.path + '/staff/4', shop.actor, {
    businessId, expectedVersion: version, capabilities: ['store:read', ...capabilities],
  }, intent()));
}

async function instant(source, after = false) {
  // PostgreSQL timestamps can include microseconds. Round an exclusive upper bound up.
  const [{ now }] = await source.query('SELECT clock_timestamp() AS now');
  return new Date(+now + Number(after)).toISOString();
}

async function paid(app, { shop, connection, account }, sku, quantity, fee, late = false) {
  const { source } = shop;
  const ctx = await quoted(shop, { [sku]: quantity });
  const { orderId, attemptId } = privateBody(await ctx.submit(), 202);
  await app.get(AttemptWorker).runBatch();
  const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [attemptId]);
  const session = openFintocSession(connection, attemptId, check.sealed_session);
  if (late) {
    const { businessId } = shop.scope;
    const path = shop.path + '/orders/' + orderId;
    const { version } = expectResponse(await shop.send('GET', path + '?businessId=' + businessId, shop.actor));
    expectResponse(await shop.send('POST', path + '/cancellation', shop.actor,
      { businessId, expectedVersion: version, reason: 'Cancel before capture' }, intent()), 202);
  }
  const providerId = account.startPayment(session, shop.name === 'bruma' ? 'bank_transfer' : 'card');
  account.advancePayment(providerId, 'pending');
  account.advancePayment(providerId, 'succeeded');
  await source.query("UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp()-interval '1 day' WHERE attempt_id=$1", [attemptId]);
  assert.equal(await app.get(FintocReconciliation).runOne(), 'observed');
  assert.equal(await app.get(FintocSettlement).runOne(), late ? 'review' : 'confirmed');
  // Only this method's itemized payment exercises the refund simulator.
  if (sku === 'cojin-arena') account.finance(providerId, { fee, balance: 0, refundFee: 0 });
  const [capture] = await source.query(`SELECT recorded_at,amount_minor::text AS amount
    FROM ecommerce_fintoc_captures WHERE attempt_id=$1 AND payment_id=$2`, [attemptId, providerId]);
  assert.equal(capture.amount, ctx.quote.totals.totalMinor);
  const { amount } = capture;
  return { orderId, providerId, amount, fee, withholding: 0, net: Number(amount) - fee,
    occurredAt: capture.recorded_at.toISOString(), kind: 'capture' };
}

async function refund(app, { shop, account }, capture) {
  const { businessId } = shop.scope;
  const path = shop.path + '/orders/' + capture.orderId;
  const detail = expectResponse(await shop.send('GET', path + '?businessId=' + businessId, shop.actor));
  const post = async (suffix, expectedVersion, fields, status = 200) =>
    expectResponse(await shop.send('POST', path + '/' + suffix, shop.actor,
      { businessId, expectedVersion, ...fields }, intent()), status);
  const prepared = await post('fulfillment/start', detail.version, {});
  const dispatched = await post('fulfillment/dispatch', prepared.version, { carrier: 'Operador local', trackingCode: 'LAB-102' });
  const delivered = await post('fulfillment/deliver', dispatched.version, { occurredAt: await instant(shop.source) });
  const quote = await post('refunds/quotes', delivered.version, {
    lines: [{ orderLineId: detail.lines[0].orderLineId, quantity: 1 }], includeShipping: false, reason: 'Lab',
  }, 201);
  const { refundId } = await post('refunds', quote.orderVersion, { refundQuoteId: quote.refundQuoteId }, 202);
  const worker = app.get(RefundWorker);
  assert.equal(await worker.runOne(), 'pending');
  const { id, amount } = account.statement(capture.providerId).refunds[0];
  assert.equal(account.advanceRefund(id, 'succeeded'), 'succeeded');
  await shop.source.query('UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp() WHERE refund_id=$1', [refundId]);
  assert.equal(await worker.runOne(), 'confirmed');
  const [entry] = await shop.source.query('SELECT recorded_at FROM ecommerce_refund_ledger WHERE refund_id=$1', [refundId]);
  return { providerId: id, amount, fee: 0, withholding: 0, net: -amount, occurredAt: entry.recorded_at.toISOString(), kind: 'refund' };
}

async function pos(shop) {
  const { businessId } = shop.scope;
  const { productId } = shop.lines['pan-500g'];
  const [{ version }] = await shop.source.query('SELECT version FROM products WHERE id=$1', [productId]);
  const sale = expectResponse(await shop.send('POST', '/businesses/' + businessId + '/sales/checkout', shop.actor, {
    request_key: randomUUID(), payment_method: 'cash',
    items: [{ product_id: productId, quantity: 1, expected_product_version: version, expected_unit_price: '2290' }],
  }), 201);
  assert.equal(sale.status, 'completed');
}

async function prepare(source, startHttp, lab) {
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
  const from = await instant(source);
  await pos(a.shop);
  const milk = await paid(app, a, 'leche-1l', 3, 50);
  const bread = await paid(app, a, 'pan-500g', 1, 50);
  const cushions = await paid(app, b, 'cojin-arena', 3, Number(settlement.fee));
  const cutoff = await instant(source, true);
  const returned = await refund(app, b, cushions);
  const later = await instant(source, true);
  const tray = await paid(app, b, 'bandeja', 1, 0);
  const olive = await paid(app, b, 'cojin-oliva', 1, 0);
  const third = await paid(app, b, 'cojin-oliva', 2, 0);
  const late = await paid(app, a, 'leche-1l', 1, 0, true);
  const pendingStart = await instant(source, true);
  const guest = await quoted(a.shop, { 'pan-500g': 1 });
  const { attemptId, orderId } = privateBody(await guest.submit(), 202);
  await app.get(AttemptWorker).runBatch();
  const [check] = await source.query('SELECT sealed_session FROM ecommerce_fintoc_checks WHERE attempt_id=$1', [attemptId]);
  const pendingId = a.account.startPayment(openFintocSession(a.connection, attemptId, check.sealed_session), 'card');
  a.account.advancePayment(pendingId, 'pending');
  const pending = { orderId, providerId: pendingId, amount: guest.quote.totals.totalMinor, occurredAt: await instant(source) };
  const to = await instant(source, true);
  cart.enabled = false;
  assert.equal(cushions.amount, settlement.captured);
  assert.equal(String(returned.amount), settlement.refunded);
  assert.equal(String(cushions.net + returned.net), settlement.net);
  assert.equal(String(b.account.statement(cushions.providerId).balance), settlement.net);
  return { app, a, b, milk, bread, cushions, returned, tray, olive, third, pending, from, cutoff, later, to, late, pendingStart };
}

const header = 'connectionId,environment,windowFrom,windowTo,batchId,entryKey,kind,providerId,' +
  'currency,amount,fee,withholding,net,occurredAt,postedAt';
const report = (axis, from, to) => ({ axis, from, to, currency: 'CLP' });

function statement(store, from, to, items) {
  const rows = items.map(({ batchId = 'B-001', entryKey, kind, providerId, currency = 'CLP', amount, fee, withholding,
    net, occurredAt, postedAt }) => [store.connection.connectionId, 'lab', from, to, batchId, entryKey, kind, providerId,
    currency, amount, fee, withholding, net, occurredAt, postedAt].join(','));
  return [header, ...rows, ''].join('\r\n');
}

function api({ shop, connection }) {
  const { businessId } = shop.scope;
  const { connectionId } = connection;
  const query = fields => '?' + new URLSearchParams({ businessId, ...fields });
  const get = (path, fields, actor = shop.actor) => shop.send('GET', shop.path + '/' + path + query(fields), actor);
  return {
    upload(file, { key, actor = shop.actor, account = connectionId, formAccount = account, formatVersion = 'lab-v1' } = {}) {
      const body = new FormData();
      body.set('connectionId', formAccount);
      body.set('formatVersion', formatVersion);
      body.set('file', new Blob([file], { type: 'text/csv' }), 'private-import.csv');
      return shop.send('POST', shop.path + '/settlement-imports' + query({ connectionId: account }), actor, body, intent(key));
    },
    accounts: (fields, actor) => get('settlement-accounts', fields, actor),
    imports: (fields, actor) => get('settlement-imports', fields, actor),
    detail: (id, fields = {}, actor) => get('settlement-imports/' + id, fields, actor),
    cases: (fields, actor) => get('reconciliation/cases', fields, actor),
    resolve: ({ caseId, version }, decision, evidenceReference, actor = shop.actor, key = randomUUID()) =>
      shop.send('POST', shop.path + '/reconciliation/cases/' + caseId + '/resolve', actor, {
        businessId, expectedVersion: version, decision, evidenceReference, reason: 'Private review from lab',
      }, intent(key)),
    summary: (fields, actor) => get('reports/financial-summary', fields, actor),
    csv: (fields, actor) => get('reports/financial-export', fields, actor),
  };
}

async function commerce(source) {
  // No update to a payment, order, POS sale or inventory movement may come from an imported statement.
  const [snapshot] = await source.query(`SELECT
    (SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM sales s) AS sales,
    (SELECT jsonb_agg(to_jsonb(m) ORDER BY id) FROM ecommerce_inventory_movements m) AS stock,
    (SELECT jsonb_agg(jsonb_build_array(id,status,version) ORDER BY id) FROM ecommerce_orders) AS orders,
    (SELECT jsonb_agg(jsonb_build_array(id,status,version) ORDER BY id) FROM ecommerce_payment_attempts) AS attempts,
    (SELECT jsonb_agg(to_jsonb(l) ORDER BY refund_id) FROM ecommerce_refund_ledger l) AS refunds,
    (SELECT count(*) FROM ecommerce_fintoc_captures) AS captured`);
  assert.equal(snapshot.sales.length, 1);
  return snapshot;
}

async function recover(source, worker, importId) {
  // Interrupt the second insert. Sequence values survive rollback and prove we got past the first.
  await source.query(`
    CREATE SEQUENCE import_progress;
    CREATE FUNCTION fail_statement() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF nextval('import_progress')=2 THEN RAISE EXCEPTION 'lab_statement_interruption'; END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER fail_statement BEFORE INSERT ON ecommerce_settlement_entries
      FOR EACH ROW EXECUTE FUNCTION fail_statement()`);
  try {
    await assert.rejects(worker.runOne(), /lab_statement_interruption/);
    const [state] = await source.query(`SELECT status,
      (SELECT last_value::int FROM import_progress) AS progress,
      (SELECT count(*)::int FROM ecommerce_settlement_entries WHERE import_id=$1) AS entries,
      (SELECT count(*)::int FROM ecommerce_settlement_rows WHERE import_id=$1) AS rows
      FROM ecommerce_settlement_imports WHERE id=$1`, [importId]);
    assert.deepEqual(state, { status: 'parsing', progress: 2, entries: 0, rows: 0 });
    assert.equal(await worker.runOne(), null);
  } finally {
    await source.query('DROP TRIGGER fail_statement ON ecommerce_settlement_entries; DROP FUNCTION fail_statement(); DROP SEQUENCE import_progress');
  }
  await source.query('UPDATE ecommerce_settlement_imports SET lease_until=clock_timestamp() WHERE id=$1', [importId]);
  const results = await Promise.all([worker.runOne(), worker.runOne()]);
  assert.deepEqual(results.sort(), ['applied', null]);
}

async function admission(source, worker, { a, b, milk, bread, from, cutoff }) {
  const admin = api(a);
  const balance = milk.net + bread.net;
  const postedAt = '2031-04-05T23:30:00-03:00';
  const rows = [
    { ...milk, entryKey: 'S1', postedAt }, { ...bread, entryKey: 'S2', postedAt },
    { kind: 'payout', amount: balance, entryKey: 'P1', occurredAt: bread.occurredAt, postedAt },
  ];
  const file = statement(a, from, cutoff, rows);
  const orders = report('ordersCreated', from, cutoff);
  const initial = expectResponse(await admin.summary(orders));
  assert.deepEqual(initial.orders, { count: 2, amount: '10140' });
  assert.deepEqual(initial.captures, initial.orders);
  assert.equal(initial.fees.amount, null);
  assert.equal(initial.net.amount, null);
  assert.equal(initial.timeZone, 'America/Santiago');
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [a.shop.scope.businessId]);
  await grant(a.shop, ['orders:read']);
  expectResponse(await admin.upload(file, { actor: '4' }), 403);
  expectResponse(await admin.upload(file, { actor: null }), 401);
  expectResponse(await admin.summary(orders, '4'), 403);
  expectResponse(await admin.summary(orders, b.shop.actor), 404);
  expectResponse(await admin.upload(file, { account: b.connection.connectionId }), 404);
  expectResponse(await admin.upload(file, { formAccount: b.connection.connectionId }), 400);
  expectResponse(await admin.upload('x'.repeat(1024 * 1024 + 1)), 413, 'INPUT_TOO_LARGE');
  assert.deepEqual(expectResponse(await admin.imports({})).items, []);
  await grant(a.shop, ['finance:read', 'settlements:import']);
  const key = randomUUID();
  const submit = () => admin.upload(file, { actor: '4', key });
  const pair = await Promise.all([submit(), submit()]);
  const receipt = expectResponse(pair[0], 202);
  assert.deepEqual(expectResponse(pair[1], 202), receipt);
  assert.equal(receipt.status, 'queued');
  const { importId } = receipt;
  expectResponse(await admin.upload(file.replace('S1', 'CHANGED'), { actor: '4', key }), 409, 'IDEMPOTENCY_KEY_REUSED');
  await grant(a.shop, ['finance:read']);
  expectResponse(await submit(), 403);
  expectResponse(await api(b).detail(importId), 404);
  const [stored] = await source.query('SELECT sealed FROM ecommerce_settlement_sources WHERE import_id=$1', [importId]);
  assert.ok(stored.sealed.length > 0 && !stored.sealed.includes(milk.providerId));
  await recover(source, worker, importId);
  const detail = expectResponse(await admin.detail(importId, {}, '4'));
  assert.equal(detail.status, 'applied');
  assert.equal(detail.counts.rows, 3);
  assert.equal(detail.counts.matched, 3);
  assert.equal(expectResponse(await admin.upload(file), 202).importId, importId);
  assert.equal(await worker.runOne(), null);
  const duplicate = expectResponse(await admin.upload(statement(a, from, cutoff, rows.toReversed())), 202);
  assert.notEqual(duplicate.importId, importId);
  assert.equal(await worker.runOne(), 'applied_with_issues');
  assert.equal(expectResponse(await admin.detail(duplicate.importId)).counts.duplicates, 3);
  const summary = expectResponse(await admin.summary(orders));
  assert.deepEqual(summary.fees, { count: 2, amount: '100' });
  assert.deepEqual(summary.withholdings, { count: 2, amount: '0' });
  assert.deepEqual(summary.net, { count: 2, amount: String(balance) });
  const posted = report('settlementsPosted', postedAt, '2031-04-05T23:30:00-04:00');
  const data = expectResponse(await admin.summary(posted));
  assert.deepEqual(data.payouts, { count: 1, amount: String(balance) });
  assert.deepEqual(data.net, summary.net);
  assert.equal(data.settlements.count, 2);
  assert.equal(expectResponse(await admin.summary({ ...posted, from: posted.to, to: '2031-04-06T01:00:00-04:00' })).settlements.count, 0);
  expectResponse(await admin.csv(posted, '4'), 403);
  await grant(a.shop, ['finance:read', 'finance:export']);
  const response = await admin.csv(posted, '4');
  const csv = expectResponse(response);
  assert.match(response.headers.get('content-type'), /^text\/csv/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.match(response.headers.get('content-disposition'), /^attachment;/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  const [columns, ...records] = csv.trimEnd().split('\r\n');
  assert.match(columns, /^source,kind,orderNumber,occurredAt,postedAt,currency,amount,fee,withholding,net,/);
  assert.equal(records.length, 3);
  assert.equal(records.filter(line => line.startsWith('settlement,capture,')).length, 2);
  assert.equal(records.filter(line => line.startsWith('settlement,payout,')).length, 1);
  assert.equal(records.reduce((sum, line) => sum + Number(line.split(',')[9]), 0), balance);
  for (const value of [contact.email, contact.phone, contact.name, address.street, milk.providerId, bread.providerId]) {
    assert.equal(csv.includes(value), false);
  }
  expectResponse(await admin.csv({ ...posted, to: '2031-06-01T00:00:00Z' }), 422, 'FINANCIAL_EXPORT_LIMIT');
  expectResponse(await admin.summary({ ...posted, from: posted.to }), 400);
  expectResponse(await admin.summary({ ...posted, currency: 'USD' }), 400);
  const unsupported = expectResponse(await admin.upload(file.replace('entryKey', 'unknownField')), 202);
  assert.equal(await worker.runOne(), 'failed');
  const failed = expectResponse(await admin.detail(unsupported.importId));
  assert.equal(failed.error, 'UNKNOWN_FORMAT');
  assert.equal((await source.query('SELECT id FROM ecommerce_settlement_entries WHERE import_id=$1', [unsupported.importId])).length, 0);
  const page = expectResponse(await admin.imports({ limit: 1 }));
  assert.ok(page.nextCursor);
  assert.notEqual(page.items[0].importId, expectResponse(await admin.imports({ limit: 1, cursor: page.nextCursor })).items[0].importId);
  console.log('Two captures, one payout. Admission, revocation, crash recovery, dedupe, Chile offset change and CSV verified.');
}

async function bruma(worker, { b, cushions, returned, from, cutoff, later }) {
  // Capture and refund belong to different payment and posting periods, but to one order and payout.
  const admin = api(b);
  const first = '2031-04-05T23:30:00-03:00';
  const second = '2031-04-05T23:30:00-04:00';
  const end = '2031-04-06T02:00:00-04:00';
  const items = [
    { ...cushions, entryKey: 'S1', postedAt: first },
    { ...returned, entryKey: 'R1', postedAt: second },
    { kind: 'payout', entryKey: 'P1', amount: settlement.net, occurredAt: returned.occurredAt, postedAt: second },
  ];
  const { importId } = expectResponse(await admin.upload(statement(b, from, later, items)), 202);
  assert.equal(await worker.runOne(), 'applied');
  assert.equal(expectResponse(await admin.detail(importId)).counts.matched, 3);
  const cohort = expectResponse(await admin.summary(report('ordersCreated', from, cutoff)));
  assert.deepEqual(cohort.orders, { count: 1, amount: settlement.captured });
  assert.deepEqual(cohort.captures, cohort.orders);
  assert.deepEqual(cohort.refunds, { count: 1, amount: settlement.refunded });
  assert.equal(cohort.fees.amount, settlement.fee);
  assert.equal(cohort.withholdings.amount, settlement.withheld);
  assert.equal(cohort.adjustments.amount, settlement.adjustment);
  assert.equal(cohort.net.amount, settlement.net);
  const payment = expectResponse(await admin.summary(report('paymentsOccurred', from, cutoff)));
  const refund = expectResponse(await admin.summary(report('paymentsOccurred', cutoff, later)));
  assert.deepEqual(payment.captures, cohort.captures);
  assert.equal(payment.refunds.count, 0);
  assert.equal(refund.captures.count, 0);
  assert.deepEqual(refund.refunds, cohort.refunds);
  const earlier = expectResponse(await admin.summary(report('settlementsPosted', first, second)));
  const laterPosted = report('settlementsPosted', second, end);
  const latter = expectResponse(await admin.summary(laterPosted));
  assert.equal(earlier.net.amount, String(cushions.net));
  assert.equal(earlier.payouts.amount, null);
  assert.equal(latter.net.amount, String(returned.net));
  assert.equal(latter.payouts.amount, settlement.net);
  const csv = expectResponse(await admin.csv(laterPosted));
  assert.match(csv, /settlement,refund,[^\r\n]*,CLP,14990,0,0,-14990,matched,R1,B-001/);
  assert.equal(csv.includes('settlement,capture,'), false);
  console.log('Bruma profile. CLP 47960 captured, 14990 refunded later, 400 fee, zero withheld and 32570 paid out.');
}

async function cases(source, worker, { a, b, tray, olive, third, milk, later, to }) {
  const admin = api(b);
  const postedAt = '2031-04-07T12:00:00-04:00';
  const batchId = 'B-002';
  const items = [
    { ...tray, entryKey: 'M1', amount: '27981', net: '27981' },
    { ...olive, entryKey: 'M2', currency: 'USD' },
    // Same remote ID as a confirmed payment on the other account. No cross-account match.
    { ...milk, entryKey: 'M3', occurredAt: tray.occurredAt },
    { ...third, entryKey: 'M4', amount: 'NaN' },
    { kind: 'adjustment', entryKey: 'M5', amount: '-12', withholding: 0, occurredAt: tray.occurredAt },
  ].map(item => ({ ...item, batchId, postedAt }));
  const file = statement(b, later, to, items);
  const { importId } = expectResponse(await admin.upload(file), 202);
  assert.equal(await worker.runOne(), 'applied_with_issues');
  const detail = expectResponse(await admin.detail(importId));
  assert.equal(detail.counts.rows, 5);
  assert.equal(detail.counts.invalid, 1);
  assert.equal(detail.counts.unmatchedLocal, 1);
  const missingFee = detail.items.find(item => item.kind === 'adjustment');
  assert.equal(missingFee.fee, null);
  assert.equal(missingFee.net, null);
  const posted = expectResponse(await admin.summary(report('settlementsPosted', postedAt, '2031-04-08T12:00:00-04:00')));
  assert.equal(posted.fees.amount, null);
  assert.equal(posted.adjustments.amount, '-12');
  const first = expectResponse(await admin.detail(importId, { issuesOnly: 'true', limit: 2 }));
  assert.equal(first.items.length, 2);
  assert.ok(first.nextCursor);
  expectResponse(await admin.detail(importId, { issuesOnly: 'false', cursor: first.nextCursor }), 400);
  const second = expectResponse(await admin.detail(importId, { issuesOnly: 'true', limit: 2, cursor: first.nextCursor }));
  assert.equal(new Set([...first.items, ...second.items].map(row => row.line)).size, 4);
  const open = expectResponse(await admin.cases({ status: 'open' })).items;
  const byKind = kind => open.find(c => c.caseKind === kind);
  assert.ok(byKind('currency_mismatch'));
  assert.ok(byKind('unverified'));
  const foreign = byKind('unmatched_provider');
  assert.equal(foreign.orderNumber, null);
  const [record] = await source.query('SELECT order_id FROM ecommerce_settlement_entries WHERE import_id=$1 AND entry_key=$2',
    [importId, 'M3']);
  assert.equal(record.order_id, null);
  const mismatch = byKind('amount_mismatch');
  const missing = byKind('unmatched_local');
  assert.ok(mismatch.orderNumber);
  assert.ok(missing.orderNumber);
  assert.notEqual(missing.orderNumber, mismatch.orderNumber);
  assert.deepEqual(expectResponse(await admin.accounts({})).items, [{
    connectionId: b.connection.connectionId, environment: 'lab', provider: 'fintoc', formatVersion: 'lab-v1', maxBytes: 1_048_576,
  }]);
  assert.notEqual(expectResponse(await api(a).accounts({})).items[0].connectionId, b.connection.connectionId);
  const reference = expectResponse(await admin.cases({ entryKey: mismatch.entryKey, caseId: mismatch.caseId }));
  assert.deepEqual(reference.items.map(x => x.caseId), [mismatch.caseId]);
  assert.ok(reference.items[0].attempt.capturedAt);
  assert.deepEqual(expectResponse(await api(a).cases({ caseId: mismatch.caseId })).items, []);
  const search = expectResponse(await admin.cases({ caseKind: 'amount_mismatch', orderNumber: mismatch.orderNumber }));
  assert.deepEqual(search.items.map(x => x.caseId), [mismatch.caseId]);
  const page = expectResponse(await admin.cases({ limit: 1, status: 'open' }));
  assert.ok(page.nextCursor);
  expectResponse(await admin.cases({ status: 'resolved', cursor: page.nextCursor }), 400);
  const next = expectResponse(await admin.cases({ limit: 1, status: 'open', cursor: page.nextCursor }));
  assert.notEqual(page.items[0].caseId, next.items[0].caseId);
  expectResponse(await api(a).resolve(mismatch, 'reobserve'), 404);
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [b.shop.scope.businessId]);
  await grant(b.shop, ['finance:read']);
  expectResponse(await admin.accounts({}, '4'), 403);
  expectResponse(await admin.resolve(mismatch, 'reobserve', undefined, '4'), 403);
  expectResponse(await admin.resolve(mismatch, 'external_resolution'), 400);
  expectResponse(await admin.resolve(mismatch, 'verified_match', 'LAB-303'), 409);
  const observed = expectResponse(await admin.resolve(mismatch, 'reobserve'));
  assert.equal(observed.status, 'open');
  assert.notEqual(observed.version, mismatch.version);
  const reviewed = expectResponse(await admin.cases({ caseId: mismatch.caseId })).items[0];
  assert.equal(reviewed.latestDecision.decision, 'reobserve');
  assert.equal(reviewed.latestDecision.reason, 'Private review from lab');
  assert.equal(reviewed.latestDecision.evidenceReference, null);
  expectResponse(await admin.resolve(mismatch, 'reobserve'), 409, 'VERSION_CONFLICT');
  await grant(b.shop, ['finance:read', 'settlements:resolve']);
  const key = randomUUID();
  const resolve = () => admin.resolve(observed, 'external_resolution', 'LAB-304', '4', key);
  const resolved = expectResponse(await resolve());
  assert.equal(resolved.status, 'resolved');
  assert.deepEqual(expectResponse(await resolve()), resolved);
  await grant(b.shop, ['finance:read']);
  expectResponse(await resolve(), 403);
  expectResponse(await admin.resolve(missing, 'verified_match', 'LAB-305'), 409);
  const correction = statement(b, later, to, [{ ...third, entryKey: 'M6', postedAt, batchId: 'B-003' }]);
  expectResponse(await admin.upload(correction), 202);
  assert.equal(await worker.runOne(), 'applied');
  const reread = expectResponse(await admin.resolve(missing, 'reobserve'));
  assert.equal(reread.status, 'open');
  assert.equal(expectResponse(await admin.resolve(reread, 'verified_match', 'LAB-306')).status, 'resolved');
  const closed = expectResponse(await admin.cases({ status: 'resolved' }));
  assert.deepEqual(closed.items.map(c => c.caseId).sort(), [missing.caseId, mismatch.caseId].sort());
  const decisions = await source.query(`SELECT decision,evidence_reference FROM ecommerce_reconciliation_decisions
    WHERE case_id=$1 ORDER BY version`, [mismatch.caseId]);
  assert.deepEqual(decisions, [
    { decision: 'reobserve', evidence_reference: null },
    { decision: 'external_resolution', evidence_reference: 'LAB-304' },
  ]);
  const [preserved] = await source.query(`SELECT amount::text,match_kind FROM ecommerce_settlement_entries
    WHERE import_id=$1 AND entry_key='M1'`, [importId]);
  assert.deepEqual(preserved, { amount: '27981', match_kind: 'amount_mismatch' });
  console.log('Account isolation, missing row, invalid amount, unknown fee, mismatches, evidence and reobservation verified.');
}

async function lateAdjustment(source, worker, { a, from, cutoff, milk }) {
  const admin = api(a);
  const postedAt = '2031-04-12T10:00:00Z';
  const file = statement(a, from, cutoff, [{
    kind: 'adjustment', entryKey: 'ADJ-1', batchId: 'B-001', amount: '-100', fee: 0,
    withholding: 0, net: '-100', occurredAt: milk.occurredAt, postedAt,
  }]);
  const { importId } = expectResponse(await admin.upload(file), 202);
  assert.equal(await worker.runOne(), 'applied_with_issues');
  const { items } = expectResponse(await admin.cases({ importId, caseKind: 'amount_mismatch' }));
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, 'payout');
  assert.equal(items[0].batchId, 'B-001');
  assert.equal(items[0].observedAmount, '10040');
  assert.equal(items[0].expectedAmount, '9940');
  expectResponse(await admin.resolve(items[0], 'verified_match', 'LAB-ADJ'), 409);
  const [original] = await source.query(`SELECT r.match_kind AS initial,e.match_kind AS current
    FROM ecommerce_settlement_entries e JOIN ecommerce_settlement_rows r ON r.entry_id=e.id
    WHERE e.connection_id=$1 AND e.batch_id='B-001' AND e.kind='payout'`, [a.connection.connectionId]);
  assert.deepEqual(original, { initial: 'matched', current: 'amount_mismatch' });
  await assert.rejects(source.query('UPDATE ecommerce_settlement_entries SET amount=1 WHERE import_id=$1', [importId]),
    /immutable_settlement_fact/);
  console.log('Late adjustment reopened payout comparison. Original receipt and amounts retained.');
}

async function verify(source, context) {
  const worker = context.app.get(SettlementWorker);
  await admission(source, worker, context);
  await bruma(worker, context);
  await cases(source, worker, context);
  await pendingPayment(worker, context);
  await lateCapture(worker, context);
  await volume(worker, context.a);
  await requeue(source, worker, context);
  await lateAdjustment(source, worker, context);
  assert.equal(await worker.runOne(), null);
  const [counts] = await source.query('SELECT count(*)::int AS imports FROM ecommerce_settlement_imports');
  assert.ok(counts.imports > 0);
  await source.query('UPDATE ecommerce_settlement_sources SET expires_at=clock_timestamp()');
  // One pending import was already purged before it could be processed.
  assert.equal(await worker.purgeExpired(), counts.imports - 1);
  assert.equal(await worker.purgeExpired(), 0);
  const [after] = await source.query('SELECT count(*)::int AS imports FROM ecommerce_settlement_imports');
  assert.deepEqual(after, counts);
  const evidence = await source.query("SELECT changes FROM ecommerce_store_audit WHERE resource_type='settlement'");
  assert.ok(evidence.length > 0);
  for (const text of [contact.email, contact.phone, context.milk.providerId, 'private-import.csv', 'Private review from lab']) {
    assert.equal(JSON.stringify(evidence).includes(text), false);
  }
}

async function lateCapture(worker, { a, late, later, pendingStart }) {
  const admin = api(a);
  const file = statement(a, later, pendingStart, [{
    ...late, batchId: 'LATE-CC', entryKey: 'LATE-CAPTURE', postedAt: '2031-04-09T12:00:00Z',
  }]);
  const { importId } = expectResponse(await admin.upload(file), 202);
  assert.equal(await worker.runOne(), 'applied_with_issues');
  const { items } = expectResponse(await admin.cases({ importId, caseKind: 'unverified' }));
  assert.equal(items.length, 1);
  assert.equal(items[0].error, 'PAYMENT_REVIEW');
  assert.equal(items[0].expectedAmount, late.amount);
  assert.equal(items[0].observedAmount, late.amount);
  expectResponse(await admin.resolve(items[0], 'verified_match', 'LAB-CAPTURE'), 409);
  const resolved = expectResponse(await admin.resolve(items[0], 'external_resolution', 'LAB-REVIEW-32'));
  assert.equal(resolved.status, 'resolved');
  const [order] = await a.shop.source.query('SELECT status FROM ecommerce_orders WHERE id=$1', [late.orderId]);
  assert.equal(order.status, 'cancellation_pending');
  console.log('Late capture remained in payment review after documented settlement decision.');
}

async function pendingPayment(worker, { a, pending, pendingStart: later, to }) {
  const admin = api(a);
  const { amount, occurredAt, orderId } = pending;
  const postedAt = '2031-04-08T12:00:00Z';
  const body = statement(a, later, to, [
    { ...pending, entryKey: 'LATE', kind: 'capture', net: amount, fee: 0, withholding: 0, postedAt, batchId: 'B-004' },
    { kind: 'payout', entryKey: 'LATE-P', amount, occurredAt, postedAt, batchId: 'B-004' },
  ]);
  const { importId } = expectResponse(await admin.upload(body), 202);
  assert.equal(await worker.runOne(), 'applied_with_issues');
  const { items } = expectResponse(await admin.cases({ importId, caseKind: 'unmatched_provider' }));
  assert.equal(items.length, 1);
  assert.equal(items[0].orderNumber, null);
  const summary = expectResponse(await admin.summary(report('paymentsOccurred', later, to)));
  assert.deepEqual(summary.pendingPayments, { count: 1, amount });
  assert.equal(summary.captures.count, 0);
  const [order] = await a.shop.source.query('SELECT status FROM ecommerce_orders WHERE id=$1', [orderId]);
  assert.equal(order.status, 'pending_payment');
  console.log('A payout for a pending payment does not authorize a capture.');
}

async function volume(worker, store) {
  // Exercise both SQL bounds and HTTP. Each file stays under the lab admission limits.
  const admin = api(store);
  const from = '2031-04-10T00:00:00Z', to = '2031-04-11T00:00:00Z';
  const boundary = '2031-04-10T12:00:00Z';
  for (let batch = 0; batch < 3; batch++) {
    const items = Array.from({ length: 1667 }, (_, index) => ({
      kind: 'adjustment', entryKey: 'A-' + batch + '-' + index, batchId: 'TEST-' + batch,
      amount: '-1', fee: 0, withholding: 0, net: '-1', occurredAt: from,
      postedAt: batch === 2 && index === 1666 ? boundary : from,
    }));
    expectResponse(await admin.upload(statement(store, from, to, items)), 202);
    assert.equal(await worker.runOne(), 'applied_with_issues');
  }
  const all = report('settlementsPosted', from, to);
  assert.deepEqual(expectResponse(await admin.summary(all)).adjustments, { count: 5001, amount: '-5001' });
  expectResponse(await admin.csv(all), 422, 'FINANCIAL_EXPORT_LIMIT');
  const bounded = expectResponse(await admin.csv({ ...all, to: boundary }));
  assert.equal(bounded.trimEnd().split('\r\n').length, 5001); // 5,000 facts and the header.
  console.log('5001 settlement facts aggregated in SQL. CSV accepted 5000 rows and rejected 5001.');
}

async function requeue(source, worker, { a, from, cutoff, milk }) {
  const admin = api(a);
  const original = statement(a, from, cutoff, [{
    ...milk, entryKey: 'RETRY-01', batchId: 'FAILED-01', postedAt: '2031-04-03T12:00:00Z',
  }]);
  const key = randomUUID();
  const first = expectResponse(await admin.upload(original, { key, formatVersion: 'future-v2' }), 202);
  assert.equal(await worker.runOne(), 'failed');
  assert.equal(expectResponse(await admin.detail(first.importId)).error, 'UNKNOWN_FORMAT');
  assert.deepEqual(expectResponse(await admin.upload(original, { key, formatVersion: 'future-v2' }), 202), first);
  expectResponse(await admin.upload(original, { key }), 409, 'IDEMPOTENCY_KEY_REUSED');
  const retry = expectResponse(await admin.upload(original), 202);
  assert.notEqual(retry.importId, first.importId);
  assert.equal(retry.status, 'queued');
  await source.query('UPDATE ecommerce_settlement_sources SET expires_at=clock_timestamp() WHERE import_id=$1', [retry.importId]);
  assert.equal(await worker.runOne(), 'failed');
  assert.equal(expectResponse(await admin.detail(retry.importId)).error, 'SOURCE_EXPIRED');
  const last = expectResponse(await admin.upload(original), 202);
  assert.notEqual(last.importId, retry.importId);
  assert.equal(last.status, 'queued');
  assert.equal(await worker.runOne(), 'applied_with_issues');
  assert.equal(expectResponse(await admin.detail(last.importId)).counts.duplicates, 1);
  console.log('Reprocessing a corrected format and an expired source kept both failures and one financial fact.');
}

await withBusinessHttpLab({
  database: 'ecommerce_settlements_test', seedAuthority: false,
  modules: [EcommerceModule, ProductModule, SaleModule, BusinessCashModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
}, async ({ source, startHttp }) => {
  source.migrations = source.migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794510000000);
  assert.ok(source.migrations.some(m => (m.name ?? m.constructor.name).endsWith('1794510000000')));
  await source.runMigrations({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);
  const lab = await startCheckoutLab();
  try {
    const context = await prepare(source, startHttp, lab);
    const calls = lab.counters.requests;
    const original = await commerce(source);
    await verify(source, context);
    assert.deepEqual(await commerce(source), original);
    assert.equal(lab.counters.requests, calls);
    await assert.rejects(source.undoLastMigration({ transaction: 'all' }), /settlement_rollback_would_lose_evidence/);
    console.log('Protected history. No POS, inventory, order or payment writes. No provider calls during settlement.');
  } finally {
    await lab.close();
  }
});
