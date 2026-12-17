// EC-F1-09. Exercise compiled native writers against an empty, disposable PostgreSQL 16.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { businessAccessTestSession } from './fixtures/business-access.fixture.mjs';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';
import { createShop, publishedProduct, seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { BusinessCashModule } = await import('../dist/business-cash/business-cash.module.js');
const { NodiaAiBusinessCatalogModule } =
  await import('../dist/nodia-ai-business-catalog/nodia-ai-business-catalog.module.js');
const { BuildNodiaAiBusinessCatalogOperationsUseCase } =
  await import('../dist/nodia-ai-business-catalog/use-case/build-nodia-ai-business-catalog-operations.use-case.js');
const { ProductModule } = await import('../dist/product/product.module.js');
const { SaleModule } = await import('../dist/sale/sale.module.js');
const { StorageModule } = await import('../dist/common/storage/storage.module.js');
const { StorageService } = await import('../dist/common/storage/storage.service.js');
const { InvoiceCashUploadService } = await import('../dist/invoice/invoice-cash-upload.js');
const { InvoiceController } = await import('../dist/invoice/invoice.controller.js');
const { InvoicePersistenceModule } = await import('../dist/invoice/invoice-persistence.module.js');
const { InvoiceOcrDraftsUseCase } = await import('../dist/invoice/use-case/invoice-ocr-drafts.use-case.js');
const { SaveCashInvoiceUseCase } = await import('../dist/invoice/use-case/save-cash-invoice.use-case.js');

// Exercise the human confirmation route, without connecting to an AI provider or object store.
function invoiceOptions() {
  const objects = new Map();
  const storage = {
    async uploadFileOnce(key, bytes) { objects.set(key, Buffer.from(bytes)); },
    async deleteFile(key) { objects.delete(key); },
  };
  const unused = Reflect.getMetadata('design:paramtypes', InvoiceController)
    .filter(token => token !== SaveCashInvoiceUseCase)
    .map(provide => ({ provide, useValue: { execute() { throw new Error('Unexpected invoice endpoint'); } } }));
  return {
    controllers: [InvoiceController],
    providers: [SaveCashInvoiceUseCase, InvoiceCashUploadService, InvoiceOcrDraftsUseCase, ...unused],
    overrides: [[StorageService, storage]],
  };
}

async function snapshot(shop, { productId }) {
  const [row] = await shop.source.query(`
    SELECT (p.stock*1000)::bigint::text AS balance, p.version, p.publication_version, p.is_active, p.is_publish,
      (SELECT count(*)::int FROM product_logs WHERE product_id=p.id) AS logs,
      (SELECT count(*)::int FROM ecommerce_inventory_movements WHERE product_id=p.id) AS movements,
      pos.enrollment_state
    FROM products p JOIN ecommerce_inventory_positions pos ON pos.business_id=p.business_id AND pos.product_id=p.id
    WHERE p.business_id=$1 AND p.id=$2`, [shop.scope.businessId, productId]);
  assert.ok(row);
  return row;
}

async function checkMovement(shop, line, kind, after, sale) {
  const { source, actor, scope: { businessId } } = shop;
  const result = await source.query(`
    SELECT kind, before_millis, delta_millis, after_millis, actor_id, origin_type,
      CASE WHEN origin_type='sale' THEN EXISTS (
        SELECT FROM sale_mutation_requests req WHERE req.id=m.effect_id AND req.sale_id=m.origin_id
          AND req.business_id=m.business_id AND req.result_status='completed' AND req.sale_id=$3
      ) ELSE EXISTS (
        SELECT FROM product_logs log WHERE log.id=m.origin_id AND log.product_id=m.product_id
      ) END AS linked
    FROM ecommerce_inventory_movements m WHERE business_id=$1 AND product_id=$2 AND kind<>'opening'`,
  [businessId, line.productId, sale?.id ?? null]);
  assert.deepEqual(result, [{
    kind, before_millis: '1000', delta_millis: String(BigInt(after) - 1000n), after_millis: after,
    actor_id: actor, origin_type: sale ? 'sale' : 'product_log', linked: true,
  }]);
  const row = await snapshot(shop, line);
  assert.equal(row.movements, 2);
  assert.equal(row.balance, after);
}

function reservation(line) {
  return {
    reservationId: randomUUID(), checkoutAttemptId: randomUUID(), orderId: randomUUID(),
    expiresAt: new Date(Date.now() + 600000).toISOString(),
    lines: [{ ...line, quantityMillis: '1000' }],
  };
}

function releaseHold(shop, reservationId) {
  return shop.source.transaction(tx => release(tx, shop.scope, { reservationId, effectId: randomUUID(), reason: 'cancel' }));
}

// Start the HTTP writer before COMMIT. Prove it waited on the real PG lock, then require
// that its new statement sees the hold that wasn't visible in its original snapshot.
async function reserveBefore(shop, line, write, expected) {
  const { source, scope } = shop;
  const before = await snapshot(shop, line);
  const input = reservation(line);
  const holding = source.createQueryRunner();
  let writer;
  try {
    await holding.connect();
    await holding.startTransaction('READ COMMITTED');
    const [{ pid }] = await holding.query('SELECT pg_backend_pid() AS pid');
    assert.equal((await reserve(holding.manager, scope, input)).state, 'held');
    let settled = false;
    writer = write().finally(() => { settled = true; });
    writer.catch(() => {});
    const deadline = performance.now() + 6000;
    let blocked = false;
    while (!blocked && !settled && performance.now() < deadline) {
      const [seen] = await source.query(`SELECT EXISTS (SELECT FROM pg_stat_activity
        WHERE pid<>$1 AND $1=ANY(pg_blocking_pids(pid))) AS blocked`, [pid]);
      blocked = seen.blocked;
      if (!blocked) await wait(10);
    }
    if (!blocked && settled) assert.fail('Native writer finished before COMMIT: ' + (await writer).status);
    assert.ok(blocked, 'Native writer must wait for Product');
    await holding.commitTransaction();
    assert.equal(expectResponse(await writer, 409).message, expected);
  } finally {
    if (holding.isTransactionActive) await holding.rollbackTransaction();
    await writer?.catch(() => {});
    await holding.release();
  }
  assert.deepEqual(await snapshot(shop, line), before);
  const issue = (await inventory(shop, { status: 'issues' })).items.find(row => row.productId === line.productId);
  assert.equal(issue.reasonCode, 'INSUFFICIENT');
  assert.equal(issue.heldMillis, '1000');
  assert.equal(issue.availableMillis, '0');
  await availability(shop, line, 'out_of_stock');
  return input.reservationId;
}

// Force the database to reject the commit only after the native writer has staged
// its movement. A sequence proves the trigger ran even though every row rolls back.
async function rejectMovementCommit(shop, line, submit) {
  const before = await snapshot(shop, line);
  await shop.source.query(`
    CREATE SEQUENCE inventory_fault;
    CREATE FUNCTION reject_inventory_commit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM nextval('inventory_fault');
      RAISE EXCEPTION 'synthetic inventory rollback';
    END $$;
    CREATE CONSTRAINT TRIGGER inventory_fault AFTER INSERT ON ecommerce_inventory_movements
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_inventory_commit();
  `);
  try {
    expectResponse(await submit(), 500);
    const [{ is_called }] = await shop.source.query('SELECT is_called FROM inventory_fault');
    assert.equal(is_called, true);
    assert.deepEqual(await snapshot(shop, line), before);
  } finally {
    await shop.source.query(`
      DROP TRIGGER inventory_fault ON ecommerce_inventory_movements;
      DROP FUNCTION reject_inventory_commit();
      DROP SEQUENCE inventory_fault;
    `);
  }
}

async function verifySale(shop, line, draft) {
  const { source, send, actor, scope: { businessId } } = shop;
  const before = await snapshot(shop, line);
  const path = '/businesses/' + businessId + '/sales';
  const command = {
    request_key: randomUUID(), payment_method: 'cash',
    items: [{ product_id: line.productId, quantity: 1, expected_product_version: before.version, expected_unit_price: '1200' }],
  };
  const sale = draft ? expectResponse(await send('POST', path, actor, command), 201) : null;
  if (draft) {
    assert.equal(sale.status, 'draft');
    assert.deepEqual(await snapshot(shop, line), before);
  }
  const payload = draft ? { request_key: randomUUID(), expected_version: sale.version } : command;
  const submit = () => send('POST', path + (draft ? '/' + sale.id + '/complete' : '/checkout'), actor, payload);
  const held = await reserveBefore(shop, line, submit, 'business:sale_stock_reserved');
  assert.deepEqual(await source.query('SELECT id FROM sale_mutation_requests WHERE request_key=$1', [payload.request_key]), []);
  if (draft) {
    const [persisted] = await source.query('SELECT status,version FROM sales WHERE id=$1', [sale.id]);
    assert.deepEqual(persisted, { status: 'draft', version: sale.version });
  }
  await releaseHold(shop, held);
  if (!draft) {
    await rejectMovementCommit(shop, line, submit);
    assert.deepEqual(await source.query('SELECT id FROM sale_mutation_requests WHERE request_key=$1', [payload.request_key]), []);
    assert.deepEqual(await source.query('SELECT id FROM sales WHERE business_id=$1', [businessId]), []);
  }
  const completed = expectResponse(await submit(), 201);
  assert.equal(completed.status, 'completed');
  assert.deepEqual(expectResponse(await submit(), 201), completed);
  await checkMovement(shop, line, 'pos_sale', '0', completed);
}

async function verifyProduct(shop, line, sibling) {
  const { send, actor, scope: { businessId } } = shop;
  const before = await snapshot(shop, line);
  const untouched = await snapshot(shop, sibling);
  const edit = changes => send('PUT', '/products/' + line.productId, actor, { expected_version: before.version, ...changes });
  const held = await reserveBefore(shop, line, () => edit({ stock: 0 }), 'product:stock_reserved');
  assert.equal(expectResponse(await edit({ measurement_unit: 'kg', stock: 1 }), 409).message, 'product:inventory_unit_mismatch');
  assert.equal(expectResponse(await edit({ allow_zero_stock_sales: true }), 409).message, 'product:stock_reserved');
  const detail = await send('PUT', '/businesses/' + businessId + '/products/' + line.productId + '/detail', actor, {
    request_key: randomUUID(), expected_version: before.version, expected_publication_version: before.publication_version,
    changes: { is_active: false, is_publish: false }, image_ids: [],
  });
  assert.equal(expectResponse(detail, 409).message, 'product:stock_reserved');
  const bulk = await send('PUT', '/products/bulk', actor, { items: [
    { id: sibling.productId, expected_version: untouched.version, stock: 9 },
    { id: line.productId, expected_version: before.version, stock: 0 },
  ] });
  assert.equal(expectResponse(bulk, 409).message, 'product:stock_reserved');
  assert.deepEqual(await snapshot(shop, line), before);
  assert.deepEqual(await snapshot(shop, sibling), untouched);
  await releaseHold(shop, held);
  expectResponse(await edit({ stock: 3 }), 200);
  expectResponse(await edit({ stock: 3 }), 409);
  await checkMovement(shop, line, 'manual_adjust', '3000');
  expectResponse(await edit({ expected_version: before.version + 1, allow_zero_stock_sales: true }), 200);
  assert.equal((await snapshot(shop, line)).enrollment_state, 'suspended');
  await availability(shop, line, 'unavailable');
}

const { reserve, release, enroll, setEnrollment } = await import('../dist/ecommerce/inventory/inventory.js');

function privateRead(shop, options = {}, actor = shop.actor) {
  const params = new URLSearchParams({ businessId: shop.scope.businessId, ...options });
  return shop.send('GET', shop.path + '/inventory?' + params, actor);
}

async function inventory(shop, options, actor) {
  const response = await privateRead(shop, options, actor);
  const page = expectResponse(response, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(page.businessId, shop.scope.businessId);
  assert.equal(page.storeId, shop.scope.storeId);
  assert.ok(Number.isFinite(Date.parse(page.observedAt)));
  return page;
}

function publicRead(shop, ids, headers = shop.viewer) {
  const query = new URLSearchParams(ids.map(id => ['variantId', id]));
  return shop.send('GET', '/ecommerce/storefront/availability?' + query, null, undefined, headers);
}

async function availability(shop, line, availability, foreign) {
  const response = await publicRead(shop, [line.variantId, foreign?.variantId ?? randomUUID()]);
  const body = expectResponse(response, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.ok(Number.isFinite(Date.parse(body.observedAt)));
  assert.deepEqual(body, { observedAt: body.observedAt, items: [{ variantId: line.variantId, availability }] });
}

async function verifyPermissions(shop, pos, foreign) {
  const { source, send, scope: { businessId } } = shop;
  const grant = async capabilities => {
    const { version } = expectResponse(await shop.current(), 200).store;
    expectResponse(await send('PUT', shop.path + '/staff/4', shop.actor, {
      businessId, expectedVersion: version, capabilities,
    }, { 'Idempotency-Key': randomUUID() }), 200);
  };
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [businessId]);
  expectResponse(await privateRead(shop, {}, null), 401);
  expectResponse(await privateRead(shop, {}, '2'), 404);
  expectResponse(await privateRead(shop, {}, '4'), 404);
  await grant(['store:read']);
  expectResponse(await privateRead(shop, {}, '4'), 403, 'STORE_CAPABILITY_REQUIRED');
  await grant(['store:read', 'inventory:read']);
  const owner = await inventory(shop);
  assert.deepEqual((await inventory(shop, {}, '4')).items, owner.items);
  assert.deepEqual((await inventory(shop, {}, '3')).items, owner.items);
  await grant(['store:read']);
  expectResponse(await privateRead(shop, {}, '4'), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await privateRead(shop, { limit: '101' }), 400);
  expectResponse(await privateRead(shop, { cursor: '0' }), 400);
  const first = await inventory(shop, { limit: '1' });
  assert.equal(first.nextCursor, pos.productId);
  const next = await inventory(shop, { cursor: first.nextCursor });
  assert.deepEqual([...first.items, ...next.items], owner.items);
  assert.equal(next.nextCursor, null);
  assert.equal(first.items[0].reasonCode, 'NOT_ENROLLED');
  assert.equal(first.items[0].recordedBalanceMillis, null);
  assert.equal(first.items[0].availableMillis, null);
  expectResponse(await publicRead(shop, [pos.variantId], {}), 403, 'STOREFRONT_ACCESS_DENIED');
  expectResponse(await publicRead(shop, [pos.variantId, pos.variantId]), 400);
  expectResponse(await publicRead(shop, Array.from({ length: 101 }, () => randomUUID())), 400);
  await availability(shop, pos, 'unknown', foreign);
}

async function activateInventory(shop, lines) {
  const { source, scope } = shop;
  const productIds = lines.map(line => line.productId);
  const input = { productIds, locationId: randomUUID(), code: 'main', name: 'Warehouse' };
  const open = () => source.transaction(tx => enroll(tx, scope, input));
  assert.deepEqual((await open()).opened.sort(), [...productIds].sort());
  assert.deepEqual((await open()).opened, []);
  const shadow = (await inventory(shop, { status: 'issues' })).items;
  assert.equal(shadow.length, productIds.length);
  assert.ok(shadow.every(row => row.reasonCode === 'SHADOW' && row.recordedBalanceMillis === '1000'));
  await availability(shop, lines[0], 'unknown');
  await source.transaction(tx => setEnrollment(tx, scope, { productIds, state: 'enabled' }));
  assert.deepEqual((await inventory(shop, { status: 'issues' })).items, []);
  assert.deepEqual((await inventory(shop, { status: 'sellable' })).items.map(row => row.productId), productIds);
  await availability(shop, lines[0], 'in_stock');
}

// Exercise the native proposal boundary only. The reviewed step and actor are synthetic.
async function verifyProductProposal(app, shop, line) {
  const { source, scope, actor } = shop;
  const { operations } = app.get(BuildNodiaAiBusinessCatalogOperationsUseCase);
  const update = operations.find(operation => operation.toolName === 'nodia_products_prepare_update');
  assert.ok(update);
  const context = {
    actor: { actorId: actor, sessionId: businessAccessTestSession(actor), isSuperAdmin: false, modules: [] },
    moduleRoutes: ['/business'], conversationId: randomUUID(),
  };
  const before = await snapshot(shop, line);
  const prepared = await source.transaction(manager => update.prepare({
    business_id: scope.businessId, id: line.productId, is_active: false,
  }, { ...context, manager }));
  assert.equal(prepared.status, 'ready');
  assert.deepEqual(prepared.commandTemplate.command, { is_active: false });
  const step = {
    ...prepared, id: randomUUID(), position: 1, outputBindings: [],
    toolName: update.toolName, contractHash: update.contractHash,
  };
  const confirm = (moduleRoutes = context.moduleRoutes) =>
    source.transaction(manager => update.executeConfirmed(step, { ...context, manager, moduleRoutes }));
  await assert.rejects(confirm([]), /nodia_ai:capability_denied/);

  // The review predated the hold. Confirmation must recheck native inventory.
  const hold = await source.transaction(tx => reserve(tx, scope, reservation(line)));
  await assert.rejects(confirm(), error => error.getStatus?.() === 409 && error.message === 'product:stock_reserved');
  assert.deepEqual(await snapshot(shop, line), before);
  await availability(shop, line, 'out_of_stock');
  await releaseHold(shop, hold.reservationId);
  assert.deepEqual(await confirm(), { id: line.productId, businessId: scope.businessId });
  const after = await snapshot(shop, line);
  assert.deepEqual(after, {
    ...before, is_active: false, enrollment_state: 'suspended', version: before.version + 1, logs: before.logs + 1,
  });
  await assert.rejects(confirm(), /nodia_ai:preconditions_changed/);
  assert.deepEqual(await snapshot(shop, line), after);
}

async function verifyOcr(shop, line) {
  const { send, source, actor, scope: { businessId } } = shop;
  const before = await snapshot(shop, line);
  const [provider] = await source.query("INSERT INTO providers(business_id,name) VALUES($1,'Supplier') RETURNING id", [businessId]);
  const [cash] = await source.query(`INSERT INTO business_cash_categories(business_id,name,normalized_name,description,created_by,updated_by)
    VALUES ($1,'Purchases','purchases','Lab expense',$2,$2) RETURNING id`, [businessId, actor]);
  const command = (mode, quantity) => ({
    request_key: randomUUID(), business_id: businessId,
    invoice: { provider_id: provider.id, code: 'F109-' + mode, total_amount: 8000,
      issue_date: '2026-12-09', cash_category_id: cash.id },
    items: [{
      kind: 'manual_match', product_id: line.productId, expected_version: before.version,
      line: { invoice_code: 'SUP-' + mode, name: 'SKU ocr', alias: 'Inventory', alias_reviewed: true, cost_price: 300, quantity: 1.25 },
      changes: {}, stock_action: { mode, quantity },
    }],
  });
  const submit = body => {
    const form = new FormData();
    form.set('command', JSON.stringify(body));
    form.set('file', new Blob(['%PDF-1.7\nsynthetic inventory lab\n%%EOF'], { type: 'application/pdf' }), 'lab.pdf');
    return send('POST', '/invoices/ocr-confirmations', actor, form);
  };
  const counts = async () => {
    const [rows] = await source.query(`SELECT
      (SELECT count(*)::int FROM invoices WHERE business_id=$1) AS invoices,
      (SELECT count(*)::int FROM business_cash_movements WHERE business_id=$1) AS cash`, [businessId]);
    return rows;
  };
  const replace = command('replace', 0);
  const held = await reserveBefore(shop, line, () => submit(replace), 'product:stock_reserved');
  assert.deepEqual(await counts(), { invoices: 0, cash: 0 });
  const add = command('add', 0.125);
  const accepted = expectResponse(await submit(add), 201);
  assert.deepEqual(expectResponse(await submit(add), 201), accepted);
  assert.deepEqual(await counts(), { invoices: 1, cash: 1 });
  await checkMovement(shop, line, 'ocr_adjust', '1125');
  const row = (await inventory(shop)).items.find(item => item.productId === line.productId);
  assert.equal(row.heldMillis, '1000');
  assert.equal(row.availableMillis, '125');
  assert.equal(row.isSellable, false);
  await releaseHold(shop, held);
  await availability(shop, line, 'in_stock');
}

await withBusinessHttpLab({
  database: 'ecommerce_inventory_test',
  seedAuthority: false,
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\', '/')],
  modules: [
    EcommerceModule, ProductModule, SaleModule, BusinessCashModule,
    InvoicePersistenceModule, StorageModule, NodiaAiBusinessCatalogModule,
  ],
}, async ({ source, startHttp }) => {
  // Historical lab uses stand-in order IDs before the order/attempt FKs. The attempts suite runs the full chain.
  source.migrations = source.migrations.filter(migration => Number((migration.name ?? migration.constructor.name).slice(-13)) <= 1794410000000);
  await source.runMigrations({ transaction: 'all' });
  assert.deepEqual(await source.runMigrations({ transaction: 'all' }), []);
  await seedActors(source);
  let app;
  const send = await startHttp({ ...invoiceOptions(), configureApp: instance => { app = instance; } });
  const a = await createShop(source, send, '1', 'naranjo', rendererKey);
  const b = await createShop(source, send, '2', 'bruma', rendererKey);
  const pos = await publishedProduct(a, 'last-unit');
  const foreign = await publishedProduct(b, 'last-unit');
  const checkout = await fetch(await app.getUrl() + '/api/v1/ecommerce/storefront/checkout', {
    method: 'POST', headers: a.viewer, signal: AbortSignal.timeout(8000),
  });
  assert.equal(checkout.status, 404);
  const manual = await publishedProduct(a, 'manual');
  const ocr = await publishedProduct(a, 'ocr');
  const draft = await publishedProduct(a, 'draft');
  const proposal = await publishedProduct(a, 'proposal');
  const lines = [await publishedProduct(a, 'race-a'), await publishedProduct(a, 'race-b')];
  await verifyPermissions(a, pos, foreign);
  await activateInventory(a, [pos, manual, ocr, draft, proposal, ...lines]);
  await activateInventory(b, [foreign]);
  console.log('Inventory read contracts, permissions, isolation and activation passed.');
  const baseline = await snapshot(b, foreign);
  for (const line of [foreign, { ...pos, variantId: foreign.variantId }]) {
    await assert.rejects(source.transaction(tx => reserve(tx, a.scope, reservation(line))),
      error => error.getResponse?.().code === 'INVENTORY_NOT_FOUND');
  }
  await assert.rejects(source.transaction(async tx => {
    await tx.query("UPDATE ecommerce_inventory_positions SET measurement_unit='kg' WHERE product_id=$1", [pos.productId]);
    await reserve(tx, a.scope, reservation(pos));
  }), error => error.getResponse?.().code === 'INVENTORY_UNIT_MISMATCH');
  await verifySale(a, pos, false);
  await assert.rejects(source.transaction(tx => reserve(tx, a.scope, reservation(pos))),
    error => error.getResponse?.().code === 'INVENTORY_INSUFFICIENT');
  await verifySale(a, draft, true);
  await verifyProduct(a, manual, ocr);
  await verifyOcr(a, ocr);
  await verifyProductProposal(app, a, proposal);
  console.log('Native POS, Product, confirmed Product proposal and OCR confirmation passed.');
  assert.deepEqual(await snapshot(b, foreign), baseline);
  await availability(b, foreign, 'in_stock', pos);
  const { runInventoryRaces } = await import('./business-ecommerce-inventory-races.mjs');
  const summary = await runInventoryRaces({ dataSource: source, scope: a.scope, lines });
  const migration = source.migrations.find(entry => entry.name === 'CreateEcommerceInventory1794410000000');
  assert.ok(migration);
  await assert.rejects(source.transaction(tx => migration.down(tx.queryRunner)), /inventory_rollback_would_lose_data/);
  assert.deepEqual(await snapshot(b, foreign), baseline);
  console.log('Inventory races and destructive rollback guard passed.', summary);
});
