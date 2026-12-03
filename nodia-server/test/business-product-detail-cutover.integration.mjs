// Run after build against two empty, explicitly marked loopback PostgreSQL 16 databases.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { AddProductPublication1794210000000 } from '../dist/migrations/1794210000000-AddProductPublication.js';
import { AddProductImageGallery1794220000000 } from '../dist/migrations/1794220000000-AddProductImageGallery.js';
import { applyProductGallery, readProductGallery } from '../dist/product-image/product-gallery.js';

const host = '127.0.0.1';
const user = 'pd06_cutover';
const snapshotDb = 'pd06_snapshot';
const restoredDb = 'pd06_restore';
const portValue = process.env.PRODUCT_DETAIL_CUTOVER_PORT;
assert.match(portValue ?? '', /^[0-9]{4,5}$/);
const port = Number(portValue);
assert.ok(port >= 1024 && port <= 65535);
const pgBin = process.env.PRODUCT_DETAIL_CUTOVER_PG_BIN;
const password = process.env.PRODUCT_DETAIL_CUTOVER_PASSWORD;
const migrationDir = new URL('../dist/migrations/', import.meta.url);
const migrationFiles = readdirSync(migrationDir)
  .filter((file) => /^\d{13}-.+\.js$/.test(file))
  .sort();
const firstCutover = '1794210000000-AddProductPublication.js';
const baseline = migrationFiles.filter((file) => file < firstCutover);
const cutover = [
  '1794210000000-AddProductPublication',
  '1794220000000-AddProductImageGallery',
  '1794230000000-AddProductDetailMutationRequests',
];
assert.ok(baseline.length > 0);
const cutoverFiles = cutover.map((name) => name + '.js');
assert.deepEqual(migrationFiles.filter((file) => cutoverFiles.includes(file)), cutoverFiles);
const report = [];

function dataSource(database, files) {
  return new DataSource({
    type: 'postgres', host, port, username: user, password, database,
    migrations: files.map((file) => fileURLToPath(new URL(file, migrationDir)).replaceAll('\\', '/')),
    installExtensions: false,
    synchronize: false,
    connectTimeoutMS: 5000,
    extra: { statement_timeout: 30_000, lock_timeout: 5_000 },
  });
}

function pg(command, database, args) {
  const executable = command + (process.platform === 'win32' ? '.exe' : '');
  execFileSync(pgBin ? join(pgBin, executable) : executable, [
    '--host', host, '--port', String(port), '--username', user, '--dbname', database,
    '--no-password', ...args,
  ], {
    env: { ...(password && { PGPASSWORD: password }), PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    timeout: 30_000,
    windowsHide: true,
  });
}

async function assertDisposable(source, database, marker) {
  const [identity] = await source.query(`
    SELECT current_database() AS database, current_user AS actor,
      current_setting('server_version_num')::integer / 10000 AS major,
      shobj_description(d.oid, 'pg_database') AS marker,
      NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole) AS restricted
    FROM pg_database d JOIN pg_roles r ON r.rolname=current_user
    WHERE d.datname=current_database()`);
  assert.deepEqual(identity, { database, actor: user, major: 16, marker, restricted: true });
  assert.deepEqual(await source.query("SELECT tablename FROM pg_tables WHERE schemaname='public'"), []);
}

async function storedRows(source) {
  // Keep the comparison in PostgreSQL text to preserve every bigint digit and decimal.
  const [snapshot] = await source.query(`
    SELECT jsonb_build_object(
      'products', (SELECT jsonb_agg(to_jsonb(p) - '{is_publish,publication_version}'::text[] ORDER BY id) FROM products p),
      'logs', (SELECT jsonb_agg(to_jsonb(l) - 'is_publish' ORDER BY id) FROM product_logs l),
      'media', (SELECT jsonb_agg(to_jsonb(m) - '{gallery_position,cover_removal_version,upload_purpose}'::text[] ORDER BY id)
        FROM product_images m),
      'invoices', (SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM invoices i),
      'sales', (SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM sales s),
      'sale_items', (SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM sale_items s)
    )::text AS rows`);
  return snapshot.rows;
}

function ledger(source) {
  return source.query('SELECT timestamp::text, name FROM public.migrations ORDER BY id');
}

async function assertBeforeCutover(source, originalLedger, originalRows) {
  assert.deepEqual(await ledger(source), originalLedger);
  assert.equal(await storedRows(source), originalRows);
  const [schema] = await source.query(`
    SELECT to_regclass('public.product_detail_mutation_requests') IS NULL AS receipts_absent,
      NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
        AND ((table_name IN ('products','product_logs') AND column_name IN ('is_publish','publication_version'))
          OR (table_name='product_images' AND column_name IN ('gallery_position','upload_purpose','cover_removal_version')))) AS columns_absent`);
  assert.deepEqual(schema, { receipts_absent: true, columns_absent: true });
}

async function seed(source) {
  const product = '9007199254740993';
  const inactive = '9007199254740994';
  const foreign = '9007199254740995';
  const [cover, retired, pending, sale, line] = Array.from({ length: 5 }, () => randomUUID());
  const [owner] = await source.query(`
    INSERT INTO users(email,name) VALUES('pd06-cutover@example.invalid','Fixture PD-06') RETURNING id`);
  const [business, otherBusiness] = await source.query(`
    INSERT INTO businesses(name,owner_id) VALUES('Negocio de ensayo',$1),('Negocio alterno',$1) RETURNING id`, [owner.id]);
  const [{ id: supplier }] = await source.query(`
    INSERT INTO providers(business_id,name) VALUES($1,'Proveedor de ensayo') RETURNING id`, [business.id]);
  await source.query(`
    INSERT INTO products(id,business_id,provider_id,code,name,alias,barcode,measurement_unit,cost_price,cost_price_tax,
        sale_price,offer_price,is_offer_enabled,stock,track_stock,allow_zero_stock_sales,is_active,version)
    VALUES($1,$4,$6,'P-1','Producto fraccionado','Fraccionado','000431','kg',500,595,1220,970,true,2.750,true,true,true,12),
      ($2,$4,NULL,'P-2','Producto inactivo',NULL,'000432','unit',210,250,400,NULL,false,-3,false,false,false,8),
      ($3,$5,NULL,'P-1','Producto de otro negocio',NULL,'000431','unit',10,12,50,NULL,false,1,true,false,true,1)`,
  [product, inactive, foreign, business.id, otherBusiness.id, supplier]);
  await source.query(`
    UPDATE products SET price_update_rule=$2,price_update_divisor=2,ocr_price_division=$3
    WHERE id=$1`, [product, { target_product_id: inactive, fields: ['sale_price'] }, { divisor: 3 }]);
  await source.query(`
    INSERT INTO product_logs(product_id,code,name,cost_price,cost_price_tax,sale_price,stock,product_version,event_type,source,actor_id,changed_fields)
    VALUES($1,'P-1','Nombre previo',490,583,1210,2.125,11,'update','update',$3,'["name","sale_price"]'),
      ($2,'P-2','Producto inactivo',210,250,400,-3,NULL,'legacy','legacy',NULL,'[]')`, [product, inactive, owner.id]);
  await source.query(`
    INSERT INTO product_images(id,business_id,product_id,uploaded_by,storage_key,status,is_current,
        mime_type,byte_size,width,height,product_version,reserved_product_version)
    VALUES($1,$4,$6,$5,'pd06/cover.webp','ready',true,'image/webp',1200,400,300,12,11),
      ($2,$4,$6,$5,'pd06/retired.webp','pending_delete',false,'image/webp',900,300,200,10,9),
      ($3,$4,$6,$5,'pd06/pending.webp','pending',false,NULL,NULL,NULL,NULL,NULL,12)`,
  [cover, retired, pending, business.id, owner.id, product]);
  await source.query(`
    INSERT INTO invoices(business_id,provider_id,code,total_amount,data)
    VALUES($1,$2,'PD06-HIST',595,'{"recorded":true}')`, [business.id, supplier]);
  await source.query(`
    INSERT INTO sales(id,business_id,status,total_amount,created_by,updated_by,completed_by,completed_at)
    VALUES($1,$2,'completed',1213,$3,$3,$3,clock_timestamp())`, [sale, business.id, owner.id]);
  await source.query(`
    INSERT INTO sale_items(id,business_id,sale_id,product_id,position,quantity,product_code_snapshot,product_barcode_snapshot,
        product_name_snapshot,measurement_unit_snapshot,regular_unit_price,offer_price_snapshot,is_offer_enabled_snapshot,
        price_source,unit_price,cost_price_snapshot,cost_price_tax_snapshot,line_total,product_version)
    VALUES($1,$2,$3,$4,0,1.250,'P-1','000431','Nombre previo','kg',1210,970,true,'offer',970,490,583,1213,11)`,
  [line, business.id, sale, product]);
  return { product, businessId: business.id, otherBusinessId: otherBusiness.id, actorId: owner.id, cover, retired, pending };
}

function legacyCover(source, fixture) {
  return source.query(`
    SELECT id, storage_key, product_version FROM product_images
    WHERE business_id=$1 AND product_id=$2 AND is_current AND status='ready'`, [fixture.businessId, fixture.product]);
}

async function verifyCutover(source, originalLedger, originalRows, oldCover, fixture) {
  const applied = await source.runMigrations({ transaction: 'all' });
  assert.deepEqual(applied.map(({ name, timestamp }) => [timestamp, name]), cutover.map((name) =>
    [Number(name.slice(0, 13)), name.slice(14) + name.slice(0, 13)]));
  assert.deepEqual((await ledger(source)).slice(0, -cutover.length), originalLedger);
  assert.equal((await source.runMigrations({ transaction: 'all' })).length, 0);
  assert.equal(await storedRows(source), originalRows);
  assert.deepEqual(await legacyCover(source, fixture), oldCover);
  assert.deepEqual(await source.query('SELECT is_publish,publication_version FROM products ORDER BY id'),
    Array.from({ length: 3 }, () => ({ is_publish: false, publication_version: 1 })));
  assert.deepEqual(await source.query('SELECT DISTINCT is_publish FROM product_logs'), [{ is_publish: null }]);
  assert.deepEqual(await readProductGallery(source.manager, fixture.businessId, fixture.product, true), [{
    id: fixture.cover, position: 1, storage_key: 'pd06/cover.webp', mime_type: 'image/webp', width: 400, height: 300, byte_size: 1200,
  }]);
  assert.deepEqual(await source.query('SELECT id,gallery_position,upload_purpose FROM product_images ORDER BY storage_key'), [
    { id: fixture.cover, gallery_position: 1, upload_purpose: 'cover' },
    { id: fixture.pending, gallery_position: null, upload_purpose: 'cover' },
    { id: fixture.retired, gallery_position: null, upload_purpose: 'cover' },
  ]);
}

async function assertConstraint(source, statement, args, code, constraint) {
  await assert.rejects(source.query(statement, args), (error) =>
    error.driverError?.code === code && (!constraint || error.driverError?.constraint === constraint));
}

async function exerciseConstraints(source, fixture) {
  await assertConstraint(source, 'UPDATE product_images SET is_current=false WHERE id=$1', [fixture.cover],
    '23514', 'ck_product_images_gallery_cover');
  await assertConstraint(source, "UPDATE product_images SET status='ready',gallery_position=11 WHERE id=$1", [fixture.pending],
    '23514', 'ck_product_images_gallery_position');
  await assertConstraint(source, 'UPDATE product_images SET gallery_position=2 WHERE id=$1', [fixture.pending],
    '23514', 'ck_product_images_gallery_position');
  await assertConstraint(source, 'UPDATE product_images SET business_id=$2 WHERE id=$1', [fixture.pending, fixture.otherBusinessId],
    '23503', 'product_images_business_id_product_id_fkey');
  await assert.rejects(source.transaction(async (tx) => {
    await tx.query("UPDATE product_images SET status='ready',gallery_position=2 WHERE id=$1", [fixture.retired]);
    await tx.query("UPDATE product_images SET status='ready',gallery_position=2 WHERE id=$1", [fixture.pending]);
  }), (error) => error.driverError?.code === '23505' && error.driverError?.constraint === 'uq_product_images_gallery_position');
}

async function exerciseRollbackRefusal(source, fixture) {
  const secondary = randomUUID();
  await source.transaction(async (manager) => {
    const [product] = await manager.query('SELECT id,business_id,version FROM products WHERE id=$1 FOR UPDATE', [fixture.product]);
    await manager.query(`
      INSERT INTO product_images(id,business_id,product_id,uploaded_by,storage_key,status,upload_purpose,
          mime_type,byte_size,width,height,sha256,reserved_product_version)
      VALUES($1,$2,$3,$4,'pd06/secondary.webp','ready','gallery','image/webp',250,200,100,repeat('a',64),$5)`,
    [secondary, fixture.businessId, fixture.product, fixture.actorId, product.version]);
    const gallery = await applyProductGallery(manager, {
      product, actorId: fixture.actorId, imageIds: [fixture.cover, secondary],
    });
    assert.deepEqual(gallery.imageIds, [fixture.cover, secondary]);
    const [{ version, publication_version }] = await manager.query(`
      WITH updated AS (
        UPDATE products SET version=version+1,is_publish=true,publication_version=publication_version+1
        WHERE id=$1 RETURNING version,publication_version
      ) SELECT * FROM updated`, [fixture.product]);
    await manager.query(`
      INSERT INTO product_detail_mutation_requests(business_id,product_id,actor_id,request_key,request_hash,version,publication_version)
      VALUES($1,$2,$3,$4,repeat('b',64),$5,$6)`,
    [fixture.businessId, fixture.product, fixture.actorId, randomUUID(), version, publication_version]);
  });
  const before = await ledger(source);
  const visible = await readProductGallery(source.manager, fixture.businessId, fixture.product, true);
  assert.deepEqual(visible.map(({ id, position }) => ({ id, position })), [
    { id: fixture.cover, position: 1 }, { id: secondary, position: 2 },
  ]);
  assert.deepEqual(await readProductGallery(source.manager, fixture.businessId, fixture.product, false), visible.slice(0, 1));
  const [workerMembership] = await source.query(`
    SELECT NOT is_current AS eligible_before, gallery_position IS NULL AS eligible_after
    FROM product_images WHERE id=$1`, [secondary]);
  assert.deepEqual(workerMembership, { eligible_before: true, eligible_after: false });
  await assert.rejects(source.undoLastMigration({ transaction: 'all' }), /product:detail_rollback_would_lose_receipts/);
  const reverse = (Migration) => source.transaction((tx) => new Migration().down(tx.queryRunner));
  await assert.rejects(reverse(AddProductImageGallery1794220000000), /product:rollback_would_lose_gallery_data/);
  await assert.rejects(reverse(AddProductPublication1794210000000), /product:publication_rollback_would_lose_data/);
  assert.deepEqual(await ledger(source), before);
  assert.deepEqual(await readProductGallery(source.manager, fixture.businessId, fixture.product, true), visible);
  const [receipt] = await source.query('SELECT version,publication_version FROM product_detail_mutation_requests');
  assert.deepEqual(receipt, { version: 13, publication_version: 2 });
}

const artifactRoot = fileURLToPath(new URL('../../output/pd06/cutover/', import.meta.url));
mkdirSync(artifactRoot, { recursive: true });
const workingDirectory = mkdtempSync(join(artifactRoot, 'archive-'));
const archive = join(workingDirectory, 'pre-pd02.dump');
const original = dataSource(snapshotDb, baseline);
const restored = dataSource(restoredDb, [...baseline, ...cutoverFiles]);
try {
  await original.initialize();
  await assertDisposable(original, snapshotDb, 'nodia-disposable:pd06-snapshot');
  await restored.initialize();
  await assertDisposable(restored, restoredDb, 'nodia-disposable:pd06-restore');
  assert.equal((await original.runMigrations({ transaction: 'all' })).length, baseline.length);
  const fixture = await seed(original);
  const originalLedger = await ledger(original);
  const originalRows = await storedRows(original);
  const oldCover = await legacyCover(original, fixture);
  assert.equal(oldCover.length, 1);
  pg('pg_dump', snapshotDb, ['--format=custom', '--no-owner', '--no-privileges', '--file', archive]);
  pg('pg_restore', restoredDb, ['--exit-on-error', '--single-transaction', '--no-owner', '--no-privileges', archive]);
  await assertBeforeCutover(restored, originalLedger, originalRows);
  report.push('actual_baseline_migrations_and_pg_dump_restore_preserve_historical_rows');

  await restored.query(`
    CREATE FUNCTION pd06_reject_migration_commit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'pd06_synthetic_commit_failure'; END $$;
    CREATE CONSTRAINT TRIGGER pd06_reject_migration_commit AFTER INSERT ON migrations
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.timestamp = 1794230000000)
    EXECUTE FUNCTION pd06_reject_migration_commit()`);
  await assert.rejects(restored.runMigrations({ transaction: 'all' }), /pd06_synthetic_commit_failure/);
  await assertBeforeCutover(restored, originalLedger, originalRows);
  await restored.query('DROP TRIGGER pd06_reject_migration_commit ON migrations; DROP FUNCTION pd06_reject_migration_commit()');
  report.push('failed_cutover_commit_rolls_back_schema_ledger_and_data');

  await verifyCutover(restored, originalLedger, originalRows, oldCover, fixture);
  report.push('ordered_upgrade_is_repeatable_and_preserves_legacy_cover_and_new_detail_read');
  await exerciseConstraints(restored, fixture);
  report.push('cover_consistency_position_range_status_uniqueness_and_business_foreign_key');
  for (const _migration of cutover) await restored.undoLastMigration({ transaction: 'all' });
  await assertBeforeCutover(restored, originalLedger, originalRows);
  await verifyCutover(restored, originalLedger, originalRows, oldCover, fixture);
  report.push('unused_upgrade_reverts_and_reapplies_without_data_loss');
  await exerciseRollbackRefusal(restored, fixture);
  report.push('active_gallery_publication_and_receipts_refuse_sql_rollback_and_require_current_worker');

  console.log(JSON.stringify({
    task: 'business_product_detail_cutover',
    baselineMigrations: baseline.length,
    cutover,
    snapshotSha256: createHash('sha256').update(readFileSync(archive)).digest('hex'),
    checks: report,
    limits: ['Synthetic database snapshot', 'Loopback PostgreSQL 16', 'Compiled Server migrations and gallery SQL'],
  }));
} finally {
  if (restored.isInitialized) await restored.destroy();
  if (original.isInitialized) await original.destroy();
  if (existsSync(archive)) unlinkSync(archive);
  rmdirSync(workingDirectory);
}
