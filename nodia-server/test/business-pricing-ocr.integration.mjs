// Disposable PostgreSQL only. No application dotenv, provider, operational DB or signed history.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { GetProvidersDto } from '../dist/provider/dto/get-providers.dto.js';
import { plainToInstance } from 'class-transformer';
import { UpdateProviderDto } from '../dist/provider/dto/update-provider.dto.js';
import { ProviderOcrAndOptionalInvoiceCode1793680000000 } from '../dist/migrations/1793680000000-ProviderOcrAndOptionalInvoiceCode.js';
import { AddProviderVisitAlarmTime1793840000000 } from '../dist/migrations/1793840000000-AddProviderVisitAlarmTime.js';
import { CreateProviderContacts1791220000000 } from '../dist/migrations/1791220000000-CreateProviderContacts.js';
import { CreateBusinessCashCategories1793690000000 } from '../dist/migrations/1793690000000-CreateBusinessCashCategories.js';
import { CreateBusinessCashMovements1793700000000 } from '../dist/migrations/1793700000000-CreateBusinessCashMovements.js';
import { LinkBusinessCashInvoiceExpenses1793710000000 } from '../dist/migrations/1793710000000-LinkBusinessCashInvoiceExpenses.js';
import { TrackProductStock1794030000000 } from '../dist/migrations/1794030000000-TrackProductStock.js';
import { AllowZeroStockProductSales1794160000000 } from '../dist/migrations/1794160000000-AllowZeroStockProductSales.js';
import { LinkProductPriceUpdateRules1794170000000 } from '../dist/migrations/1794170000000-LinkProductPriceUpdateRules.js';
import { RememberProductOcrPriceDivision1794180000000 } from '../dist/migrations/1794180000000-RememberProductOcrPriceDivision.js';
import { RememberProductOcrStockMultiplier1794240000000 } from '../dist/migrations/1794240000000-RememberProductOcrStockMultiplier.js';
import { AddProductPublication1794210000000 } from '../dist/migrations/1794210000000-AddProductPublication.js';
import { ProductService } from '../dist/product/product.service.js';
import { Product } from '../dist/product/entities/product.entity.js';
import { ProductLog } from '../dist/product/entities/product-log.entity.js';
import { ProviderService } from '../dist/provider/provider.service.js';
import { Provider } from '../dist/provider/entities/provider.entity.js';
import { InvoiceService } from '../dist/invoice/invoice.service.js';
import { Invoice } from '../dist/invoice/entities/invoice.entity.js';
import { ImportProvidersUseCase } from '../dist/provider/use-case/import-providers.use-case.js';
import { ExportProvidersCsvUseCase } from '../dist/provider/use-case/export-providers-csv.use-case.js';
import { installBusinessAccessFixture, businessAccessTestSession } from './fixtures/business-access.fixture.mjs';

const container = `nodia_business_adjustments_${process.pid}_${randomBytes(4).toString('hex')}`;
const database = 'business_adjustments_test';
const portOverride = process.env.BUSINESS_PRICING_OCR_TEST_PORT;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const checks = [];

async function verifyProviderSearch(source, suppliers, business) {
  const exactId = '9007199254740993';
  const nameMatchId = '9007199254740992';
  const foreignId = '9007199254740994';
  const inactiveId = '9007199254740995';
  const foreignBusiness = randomUUID();
  await source.query('INSERT INTO businesses(id,owner_id) VALUES($1,2)', [foreignBusiness]);
  await source.query(`
    INSERT INTO providers(id,business_id,name,is_active) VALUES
      ($1,$5,'Transportes %_! Sur',true), ($2,$5,$7,true),
      ($3,$6,'Transportes %_! Privado',true), ($4,$5,'Abastecimiento retirado',false)
  `, [exactId, nameMatchId, foreignId, inactiveId, business, foreignBusiness, 'Envases ' + exactId]);
  const owner = { userId: '1', sessionId: businessAccessTestSession('1') };
  const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  const query = (q, page = 1) => pipe.transform(
    { includes: false, page, limit: 1, q: { s: 'id asc', ...q } },
    { type: 'query', metatype: GetProvidersDto },
  );
  const search = async (q, page) => suppliers.findAll(await query(q, page), owner);
  const ids = result => result.data.map(row => row.id);
  const filters = { business_id_eq: business, is_active_eq: true, search: '  ' + exactId + '  ' };
  const first = await search(filters);
  assert.deepEqual(ids(first), [nameMatchId]);
  assert.equal(first.meta.total_items, 2);
  assert.deepEqual(ids(await search(filters, 2)), [exactId]);
  assert.deepEqual(ids(await search({ search: 'transportes %_!', is_active_eq: true })), [exactId]);
  assert.deepEqual(ids(await search({ name_cont: 'transportes %_!' })), [exactId]);
  assert.deepEqual(ids(await search({ search: foreignId })), []);
  assert.deepEqual(ids(await search({ search: inactiveId, is_active_eq: true })), []);
  assert.deepEqual(ids(await search({ search: inactiveId, is_active_eq: false })), [inactiveId]);
  assert.deepEqual(ids(await search({ search: '9223372036854775808' })), []);
  await assert.rejects(() => query({ search: [exactId, foreignId] }), error => error.getStatus() === 400);
  checks.push('provider_search_by_literal_name_or_exact_bigint_keeps_scope_activity_and_pagination');
}

let db, started = false;
try {
  let port;
  if (portOverride !== undefined) {
    assert.match(portOverride, /^[1-9][0-9]{0,4}$/);
    port = Number(portOverride);
    assert.ok(port >= 1024 && port <= 65535, 'Expected an explicit loopback test port');
  } else {
    docker('run', '--detach', '--rm', '--name', container, '--publish', '127.0.0.1::5432',
      '--env', `POSTGRES_DB=${database}`, '--env', `POSTGRES_USER=${database}`,
      '--env', `POSTGRES_PASSWORD=${container}`, 'postgres:16-alpine');
    started = true;
    for (let i = 0; i < 40; i++) {
      try { docker('exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', database); break; }
      catch { if (i === 39) throw new Error('disposable_postgres_unavailable'); await delay(250); }
    }
    const mapping = docker('port', container, '5432/tcp');
    assert.match(mapping, /^127\.0\.0\.1:\d+$/);
    port = Number(mapping.split(':')[1]);
  }
  db = new DataSource({ type: 'postgres', host: '127.0.0.1', port,
    username: database, password: started ? container : database, database, synchronize: false, installExtensions: false,
    entities: [fileURLToPath(new URL('../dist/**/*.entity.js', import.meta.url))] });
  await db.initialize();
  const [identity] = await db.query(`SELECT current_database() AS db,current_user AS username,
    current_setting('server_version_num')::int/10000 AS major,
    shobj_description(oid,'pg_database') AS marker FROM pg_database WHERE datname=current_database()`);
  assert.equal(identity.db, database);
  assert.equal(identity.username, database);
  assert.equal(identity.major, 16);
  if (!started)
    assert.equal(identity.marker, 'nodia-disposable:business-price-ocr', 'Refusing an unmarked database');
  assert.deepEqual(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public'"), []);
  await installBusinessAccessFixture(db);
  await db.query("ALTER TABLE businesses ADD COLUMN sales_timezone varchar(64) NOT NULL DEFAULT 'America/Santiago'");
  await db.query(`CREATE TABLE providers(id bigserial PRIMARY KEY,business_id uuid NOT NULL REFERENCES businesses(id),name varchar(255) NOT NULL,tax int NOT NULL DEFAULT 19,fields jsonb NOT NULL DEFAULT '{}',is_active boolean NOT NULL DEFAULT true,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp NOT NULL DEFAULT now());
    CREATE TABLE invoices(id bigserial PRIMARY KEY,business_id uuid NOT NULL REFERENCES businesses(id),provider_id bigint REFERENCES providers(id),code varchar(255) NOT NULL,total_amount integer NOT NULL DEFAULT 0,path_storage varchar(255) NOT NULL DEFAULT '',data jsonb NOT NULL DEFAULT '{}',is_active boolean NOT NULL DEFAULT true,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp NOT NULL DEFAULT now());
    CREATE TABLE products(id bigserial PRIMARY KEY,business_id uuid NOT NULL REFERENCES businesses(id),provider_id bigint REFERENCES providers(id),code varchar(255),barcode varchar(255),name varchar(255) NOT NULL,alias varchar(255),measurement_unit varchar(16) NOT NULL DEFAULT 'unit',cost_price integer NOT NULL,cost_price_tax integer NOT NULL,sale_price integer NOT NULL,offer_price integer,is_offer_enabled boolean NOT NULL DEFAULT false,has_stock boolean,version integer NOT NULL DEFAULT 1,stock integer NOT NULL DEFAULT 0,is_active boolean NOT NULL DEFAULT true,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp NOT NULL DEFAULT now(),UNIQUE(business_id,id));
    CREATE TABLE product_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),product_id bigint NOT NULL REFERENCES products(id),code varchar(255),barcode varchar(255),name varchar(255) NOT NULL,alias varchar(255),measurement_unit varchar(16) NOT NULL DEFAULT 'unit',cost_price integer NOT NULL,cost_price_tax integer NOT NULL,sale_price integer NOT NULL,offer_price integer,is_offer_enabled boolean,has_stock boolean,product_version integer,stock integer NOT NULL DEFAULT 0,event_type varchar(40) NOT NULL DEFAULT 'legacy',source varchar(40) NOT NULL DEFAULT 'legacy',actor_id bigint,changed_fields jsonb NOT NULL DEFAULT '[]',image_id uuid,created_at timestamp NOT NULL DEFAULT now(),updated_at timestamp NOT NULL DEFAULT now())`);
  const business = randomUUID();
  await db.query('INSERT INTO businesses(id) VALUES($1)', [business]);
  await db.query(`INSERT INTO providers(business_id,name,fields) VALUES($1,'Historical supplier','{"code":"Original"}');
    `, [business]);
  await db.query('INSERT INTO invoices(business_id,provider_id,code,data) VALUES($1,1,$2,$3)', [business, '0001445', { historical: true }]);
  const before = { providers: await db.query('SELECT to_jsonb(p) AS value FROM providers p'), invoices: await db.query('SELECT to_jsonb(i) AS value FROM invoices i') };
  const q = db.createQueryRunner();
  try { await new ProviderOcrAndOptionalInvoiceCode1793680000000().up(q); await new CreateProviderContacts1791220000000().up(q); } finally { await q.release(); }
  assert.deepEqual(await db.query("SELECT to_jsonb(p)-'use_ocr' AS value FROM providers p"), before.providers);
  assert.deepEqual(await db.query('SELECT to_jsonb(i) AS value FROM invoices i'), before.invoices);
  assert.equal((await db.query('SELECT use_ocr FROM providers WHERE id=1'))[0].use_ocr, false);
  const columns = await db.query("SELECT table_name,column_name,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' AND ((table_name='providers' AND column_name='use_ocr') OR (table_name='invoices' AND column_name='code')) ORDER BY table_name");
  assert.equal(columns[0].is_nullable, 'YES'); assert.equal(columns[1].is_nullable, 'NO'); assert.equal(columns[1].column_default, 'false');
  checks.push('real_migration_preserves_legacy_provider_and_invoice_bytes_default_false_nullable_folio');
  const alarmRunner = db.createQueryRunner();
  try { await new AddProviderVisitAlarmTime1793840000000().up(alarmRunner); } finally { await alarmRunner.release(); }
  const [legacyProduct] = await db.query(`
    INSERT INTO products(business_id, name, cost_price, cost_price_tax, sale_price, has_stock, stock)
    VALUES($1, 'Legacy', 1, 1, 20, true, -2) RETURNING id
  `, [business]);
  const [legacyLog] = await db.query(`
    INSERT INTO product_logs(product_id, name, cost_price, cost_price_tax, sale_price, has_stock, stock)
    VALUES($1, 'Legacy', 1, 1, 20, true, -2) RETURNING id
  `, [legacyProduct.id]);
  const stockRunner = db.createQueryRunner();
  try {
    await stockRunner.startTransaction();
    await new TrackProductStock1794030000000().up(stockRunner);
    await new AllowZeroStockProductSales1794160000000().up(stockRunner);
    await new LinkProductPriceUpdateRules1794170000000().up(stockRunner);
    await new RememberProductOcrPriceDivision1794180000000().up(stockRunner);
    await new AddProductPublication1794210000000().up(stockRunner);
    const stockMultiplier = new RememberProductOcrStockMultiplier1794240000000();
    await stockMultiplier.up(stockRunner);
    await stockMultiplier.down(stockRunner);
    await stockMultiplier.up(stockRunner);
    await stockRunner.commitTransaction();
  } finally {
    if (stockRunner.isTransactionActive) await stockRunner.rollbackTransaction();
    await stockRunner.release();
  }
  assert.deepEqual(await db.query(
    'SELECT has_stock,track_stock,stock FROM products WHERE id=$1', [legacyProduct.id],
  ), [{ has_stock: true, track_stock: false, stock: '-2' }]);
  assert.deepEqual(await db.query(
    'SELECT has_stock,track_stock,stock FROM product_logs WHERE id=$1', [legacyLog.id],
  ), [{ has_stock: true, track_stock: null, stock: '-2' }]);
  assert.deepEqual(await db.query(
    'SELECT ocr_price_division FROM products WHERE id=$1', [legacyProduct.id],
  ), [{ ocr_price_division: null }]);
  assert.deepEqual(await db.query(
    'SELECT ocr_price_division FROM product_logs WHERE id=$1', [legacyLog.id],
  ), [{ ocr_price_division: null }]);
  await assert.rejects(() => db.query('UPDATE products SET track_stock=true WHERE id=$1', [legacyProduct.id]),
    /ck_products_stock_balance/);
  await assert.rejects(() => db.query('UPDATE products SET stock=1.0001 WHERE id=$1', [legacyProduct.id]),
    /ck_products_stock_balance/);
  checks.push('stock_migration_preserves_legacy_balance_and_guards_precision_and_activation');
  assert.deepEqual(await db.query(
    'SELECT ocr_stock_multiplier FROM products WHERE id=$1', [legacyProduct.id],
  ), [{ ocr_stock_multiplier: null }]);
  assert.deepEqual(await db.query(
    'SELECT ocr_stock_multiplier FROM product_logs WHERE id=$1', [legacyLog.id],
  ), [{ ocr_stock_multiplier: null }]);
  for (const invalid of [0, 1, -4, 'NaN', 'Infinity']) {
    await assert.rejects(() => db.query(
      'UPDATE products SET ocr_stock_multiplier=$2 WHERE id=$1', [legacyProduct.id, invalid],
    ), /ck_products_ocr_stock_multiplier/);
  }
  checks.push('ocr_stock_multiplier_migration_round_trip_preserves_legacy_stock_and_rejects_invalid_factors');
  const actor = { userId: '3', sessionId: businessAccessTestSession('3') };
  const suppliers = new ProviderService(db.getRepository(Provider));
  const normal = await suppliers.create({ business_id: business, name: 'Manual supplier' }, undefined, actor);
  const ocr = await suppliers.create({ business_id: business, name: 'OCR supplier', use_ocr: true, tax: 7, fields: { code: 'Exact invoice column' } }, undefined, actor);
  assert.equal(normal.use_ocr, false); assert.equal(ocr.use_ocr, true);
  await db.transaction(manager => suppliers.update(ocr.id, plainToInstance(UpdateProviderDto, { use_ocr: false }), manager, actor));
  const preserved = await db.getRepository(Provider).findOneByOrFail({ id: ocr.id });
  assert.equal(preserved.tax, 7); assert.deepEqual(preserved.fields, { code: 'Exact invoice column' });
  await db.transaction(manager => suppliers.update(ocr.id, { use_ocr: true }, manager, actor));
  checks.push('ocr_only_patch_preserves_custom_tax_and_hidden_invoice_mapping');

  const filtered = await suppliers.findAll({ q: { business_id_eq: business, use_ocr_eq: true }, page: 1, limit: 1, includes: false }, actor);
  assert.deepEqual(filtered.data.map(p => p.id), [ocr.id]); assert.equal(filtered.meta.total_items, 1);
  const ordinary = await suppliers.findAll({ q: { business_id_eq: business }, all: true, includes: false }, actor);
  assert.equal(ordinary.data.length, 3);
  checks.push('opt_in_false_default_exact_boolean_filter_applies_before_pagination_no_filter_keeps_all');
  const imports = new ImportProvidersUseCase(db);
  await imports.execute({ items: [{ id: ocr.id, business_id: business, name: 'OCR supplier' }] }, actor);
  assert.equal((await db.getRepository(Provider).findOneByOrFail({ id: ocr.id })).use_ocr, true);
  const csv = await new ExportProvidersCsvUseCase(suppliers).execute({ business_id: business, ids: [ocr.id], lang: 'en' }, undefined, actor);
  assert.match(csv.split('\n')[0], /Use OCR \(use_ocr\)$/); assert.match(csv.split('\n')[1], /,2,true$/);
  await imports.execute({ items: [{ id: ocr.id, business_id: business, name: 'OCR supplier', use_ocr: false }] }, actor);
  assert.equal((await db.getRepository(Provider).findOneByOrFail({ id: ocr.id })).use_ocr, false);
  checks.push('csv_opt_in_roundtrips_and_legacy_omission_preserves_existing_preference');
  await verifyProviderSearch(db, suppliers, business);
  const cash = db.createQueryRunner();
  try {
    await new CreateBusinessCashCategories1793690000000().up(cash);
    await new CreateBusinessCashMovements1793700000000().up(cash);
    await new LinkBusinessCashInvoiceExpenses1793710000000().up(cash);
  } finally {
    await cash.release();
  }
  const invoices = new InvoiceService(db.getRepository(Invoice));
  const absent = await invoices.createInvoice({ business_id: business, provider_id: normal.id }, undefined, actor);
  assert.equal(absent.code, null);
  await invoices.updateInvoice(absent.id, { code: '  0001445  ' }, undefined, actor);
  await invoices.updateInvoice(absent.id, { total_amount: 42 }, undefined, actor);
  assert.equal((await invoices.findOneInvoice(absent.id, undefined, actor)).code, '0001445');
  await invoices.updateInvoice(absent.id, { code: '  ' }, undefined, actor);
  assert.equal((await invoices.findOneInvoice(absent.id, undefined, actor)).code, null);
  checks.push('native_invoice_create_update_read_preserves_omission_and_clears_only_explicit_folio');
  // Real authority/business checks and persistence; module lookup is outside this price-policy gate.
  const products = new ProductService(db.getRepository(Product), db.getRepository(ProductLog), { execute: async () => undefined });
  const base = { business_id: business, provider_id: normal.id, name: 'Synthetic product', cost_price: 1111, cost_price_tax: 1322, sale_price: 1444, offer_price: 1333, has_stock: true };
  const created = await products.createProduct(base, undefined, actor);
  assert.equal(created.sale_price, 1440); assert.equal(created.cost_price, 1111); assert.equal(created.cost_price_tax, 1322); assert.equal(created.offer_price, 1333);
  const oldLog = (await db.query('SELECT id::text,to_jsonb(l) AS value FROM product_logs l WHERE product_id=$1', [created.id]))[0];
  const bulk = await products.createBulkProducts({ items: [{ ...base, sale_price: 1445 }, { ...base, sale_price: 1444 }] }, undefined, actor);
  assert.deepEqual(bulk.map(p => p.sale_price), [1450, 1440]);
  await products.updateProduct(created.id, { sale_price: 1445 }, undefined, actor);
  await products.updateBulkProducts({ items: [{ id: bulk[0].id, sale_price: 1454 }, { id: bulk[1].id, name: 'Unrelated edit' }] }, undefined, actor);
  assert.equal((await db.getRepository(Product).findOneByOrFail({ id: created.id })).sale_price, 1450);
  assert.equal((await db.getRepository(Product).findOneByOrFail({ id: bulk[0].id })).sale_price, 1450);
  assert.equal((await db.getRepository(Product).findOneByOrFail({ id: bulk[1].id })).sale_price, 1440);
  assert.deepEqual((await db.query('SELECT to_jsonb(l) AS value FROM product_logs l WHERE id=$1', [oldLog.id]))[0].value, oldLog.value);
  assert.equal((await db.query('SELECT sale_price FROM product_logs WHERE product_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1', [created.id]))[0].sale_price, 1450);
  const count = (await db.query('SELECT count(*)::int AS count FROM products'))[0].count;
  await assert.rejects(() => products.createProduct({ ...base, sale_price: 2147483645 }, undefined, actor), /product:invalid_price/);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM products'))[0].count, count);
  checks.push('real_native_create_update_bulk_round_sales_only_new_snapshots_match_and_overflow_rolls_back');
  const policySource = await products.createProduct({
    ...base, price_update_rule: { target_product_id: bulk[0].id, fields: ['sale_price'] }, price_update_divisor: 2,
  }, undefined, actor);
  const observedTarget = await db.getRepository(Product).findOneByOrFail({ id: bulk[0].id });
  const command = { sale_price: 1050, expected_version: policySource.version,
    price_update_target_expected_version: observedTarget.version };
  const targetLock = db.createQueryRunner();
  try {
    await targetLock.startTransaction();
    await targetLock.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('product-price-update:' || $1::uuid::text, 0))",
      [business],
    );
    await targetLock.query('SELECT id FROM products WHERE id=$1 FOR UPDATE', [bulk[0].id]);
    await db.transaction(async (tx) => {
      await tx.query("SET LOCAL lock_timeout='750ms'");
      // A previously confirmed single-product operation owns this lock before calling the catalog writer.
      await tx.query('SELECT id FROM products WHERE id=$1 FOR UPDATE', [policySource.id]);
      await assert.rejects(() => products.updateProduct(policySource.id, command, tx, actor),
        /product:price_update_target_conflict/);
    });
  } finally {
    if (targetLock.isTransactionActive) await targetLock.rollbackTransaction();
    await targetLock.release();
  }
  assert.equal((await db.getRepository(Product).findOneByOrFail({ id: policySource.id })).sale_price, 1440);
  assert.equal((await db.getRepository(Product).findOneByOrFail({ id: bulk[0].id })).sale_price, 1450);
  checks.push('single_product_writers_cannot_expand_their_authority_to_price_rule_targets');
  await assert.rejects(() => new ProviderOcrAndOptionalInvoiceCode1793680000000().down(), /rollback_requires_backup_restore/);
  checks.push('destructive_rollback_is_explicitly_refused_without_backup_restore');
  console.log(JSON.stringify({ task: 'business_pricing_ocr', status: 'passed', checks, count: checks.length, limits: ['Synthetic PostgreSQL schema and actor; no operational DB or provider.', 'Does not prove external OCR, browser acceptance or full historical schema migration.', 'Product module lookup is stubbed; authority and business access run against the fixture.'] }));
} finally {
  if (db?.isInitialized) await db.destroy();
  if (started) docker('stop', container);
}
