// EC-F1-20. Rehearse an additive release on a restored copy of the F1.1 ledger.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';

assert.ok(process.argv.length <= 3, 'Expected at most one path to a verified baseline dist');
process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;

const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { SaleModule } = await import('../dist/sale/sale.module.js');
const { enroll } = await import('../dist/ecommerce/inventory/inventory.js');
const { auditInventory } = await import('../dist/ecommerce/inventory/inventory-reconciliation.js');

const firstExpansion = 1794380000000;
const candidateDist = fileURLToPath(new URL('../dist/', import.meta.url));
const externalBaseline = process.argv[2];
const baselineDist = externalBaseline ? resolve(externalBaseline) : candidateDist;
const migrationFiles = directory => readdirSync(resolve(directory, 'migrations')).filter(name => name.endsWith('.js')).sort();
const releaseFiles = migrationFiles(candidateDist);
const previousFiles = releaseFiles.filter(name => Number(name.slice(0, 13)) < firstExpansion);
const addedFiles = releaseFiles.slice(previousFiles.length);
assert.ok(previousFiles.length && addedFiles.length, 'Expected an additive migration range');
assert.equal(Number(addedFiles[0].slice(0, 13)), firstExpansion);
assert.ok(addedFiles.every(name => /^\d{13}-[A-Za-z0-9-]+\.js$/.test(name)));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

if (externalBaseline) {
  assert.deepEqual(migrationFiles(baselineDist), previousFiles, 'Deployed migrations must be an exact prefix');
  const previousDependencies = realpathSync(resolve(baselineDist, '..', 'node_modules'));
  const currentDependencies = realpathSync(fileURLToPath(new URL('../node_modules', import.meta.url)));
  const candidateLock = readFileSync(new URL('../package-lock.json', import.meta.url));
  const baselineLock = readFileSync(resolve(baselineDist, '..', 'package-lock.json'));
  if (previousDependencies === currentDependencies)
    assert.equal(digest(baselineLock), digest(candidateLock), 'Install baseline dependencies from its distinct lock');
  for (const name of previousFiles) {
    assert.equal(digest(readFileSync(resolve(baselineDist, 'migrations', name))),
      digest(readFileSync(resolve(candidateDist, 'migrations', name))), 'Changed compiled migration: ' + name);
  }
}

const migrationPaths = (dir, names) => names.map(name => resolve(dir, 'migrations', name).replaceAll('\\', '/'));
const baselineMigrations = migrationPaths(baselineDist, previousFiles);
const candidateMigrations = migrationPaths(candidateDist, releaseFiles);
const fixture = (database, migrations, modules = []) => ({ database, migrations, modules, seedAuthority: false });
const dbs = ['ecommerce_expand_baseline', 'ecommerce_expand_candidate'];
const hosts = ['naranjo-migration.example.test', 'bruma-migration.example.test'];
const scope = (name, actor, host) => ({ name, actor, host, businessId: randomUUID(), storeId: randomUUID() });
const naranjo = scope('Naranjo de ensayo', '1', hosts[0]);
const bruma = scope('Bruma de ensayo', '2', hosts[1]);

function snapshotCommand(container, database, mode, input) {
  assert.ok(dbs.includes(database)
    && typeof container === 'string'
    && container.startsWith('template_nodia_' + database + '_')
    && /_[a-f0-9]{32}$/.test(container), 'Only the dedicated disposable containers may be dumped or restored');
  const restoring = mode === 'restore';
  const program = restoring ? 'pg_restore' : 'pg_dump';
  const extra = restoring ? ['--single-transaction', '--exit-on-error'] : ['--format=custom'];
  return execFileSync('docker', ['exec', ...(restoring ? ['-i'] : []), container, program,
    '--username', database, '--dbname', database, '--no-owner', '--no-privileges', ...extra],
  { input, stdio: [restoring ? 'pipe' : 'ignore', 'pipe', 'pipe'], timeout: 30_000, maxBuffer: 32 * 1024 * 1024 });
}

function ledger(source) {
  return source.query('SELECT name,timestamp::text AS timestamp FROM migrations ORDER BY id');
}

async function history(source) {
  // Serialize within SQL so decimal quantities and bigint identifiers keep their original precision.
  const [result] = await source.query(`
    SELECT jsonb_build_object(
      'stores', (SELECT jsonb_agg(to_jsonb(s) ORDER BY s.business_id) FROM ecommerce_stores s),
      'publications', (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.business_id) FROM ecommerce_storefront_publications p),
      'content', (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.business_id) FROM ecommerce_store_content_revisions c),
      'listings', (SELECT jsonb_agg(to_jsonb(l) ORDER BY l.business_id) FROM ecommerce_listings l),
      'public_catalog', (SELECT jsonb_agg(to_jsonb(l) ORDER BY l.business_id) FROM ecommerce_public_listings l),
      'products', (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM products p),
      'sales', (SELECT jsonb_agg(to_jsonb(s) ORDER BY s.id) FROM sales s),
      'items', (SELECT jsonb_agg(to_jsonb(i) ORDER BY i.id) FROM sale_items i),
      'invoices', (SELECT jsonb_agg(to_jsonb(i) ORDER BY i.id) FROM invoices i)
    )::text AS snapshot`);
  return result.snapshot;
}

async function seedStore(source, shop, stock, unit, publish) {
  const { actor, name, host, businessId, storeId } = shop;
  await source.query('INSERT INTO businesses(id,name,owner_id) VALUES($1,$2,$3)', [businessId, name, actor]);
  const [product] = await source.query(`
    INSERT INTO products (business_id,code,name,measurement_unit,stock,track_stock,is_publish,cost_price,cost_price_tax,sale_price)
    VALUES ($1,'cafe','Café de ensayo',$2,$3,true,$4,500,595,1200) RETURNING id::text AS id`,
  [businessId, unit, stock, publish]);
  shop.productId = product.id;
  await source.query(`
    INSERT INTO ecommerce_stores(id,business_id,display_name,default_locale,base_currency,time_zone,template_key,
      template_version,created_by,updated_by)
    VALUES($1,$2,$3,'es-CL','CLP','America/Santiago','standard',1,$4,$4)`, [storeId, businessId, name, actor]);
  const content = {
    home: { title: name, text: 'Contenido histórico de ensayo' },
    products: { title: 'Productos', text: 'Catálogo de ensayo' },
    about: null,
  };
  await source.query(`
    INSERT INTO ecommerce_store_content_revisions(business_id,store_id,template_key,template_version,sections,updated_by)
    VALUES($1,$2,'standard',1,$3::jsonb,$4)`, [businessId, storeId, JSON.stringify(content), actor]);
  await source.query(`
    INSERT INTO ecommerce_store_domains(business_id,store_id,hostname,state,is_canonical)
    VALUES($1,$2,$3,'active',true)`, [businessId, storeId, host]);
  await seedListing(source, shop, publish);
  if (!publish) return;
  const projection = {
    displayName: name, locale: 'es-CL', currency: 'CLP', timeZone: 'America/Santiago',
    templateKey: 'standard', templateVersion: 1, theme: { background: '#ffffff', accent: '#615342' }, content,
  };
  for (const table of ['ecommerce_storefront_content_history', 'ecommerce_storefront_publications']) {
    await source.query(`INSERT INTO ${table}(business_id,store_id,revision,projection) VALUES($1,$2,1,$3::jsonb)`,
      [businessId, storeId, JSON.stringify(projection)]);
  }
  await source.query("UPDATE ecommerce_stores SET state='active' WHERE id=$1 AND business_id=$2", [storeId, businessId]);
}

async function seedListing(source, shop, publish) {
  const scope = [shop.businessId, shop.storeId];
  const [listing] = await source.query(`
    INSERT INTO ecommerce_listings(business_id,store_id,slug,title) VALUES($1,$2,'cafe','Café de ensayo') RETURNING id`,
  scope);
  if (!publish) return;
  const [variant] = await source.query(`
    INSERT INTO ecommerce_variants(business_id,store_id,listing_id,product_id,combination_key,position)
    VALUES($1,$2,$3,$4,$5,1) RETURNING id`, [...scope, listing.id, shop.productId, digest('[]')]);
  const snapshot = { schemaVersion: 1, title: 'Café de ensayo', options: [], images: [],
    variants: [{ id: variant.id, productId: shop.productId, values: [] }] };
  const [publication] = await source.query(`
    INSERT INTO ecommerce_catalog_publications(business_id,store_id,listing_id,listing_version,revision,
      public_slug,snapshot_schema,snapshot,created_by)
    VALUES($1,$2,$3,1,1,'cafe',1,$4,$5) RETURNING id`, [...scope, listing.id, snapshot, shop.actor]);
  await source.query("UPDATE ecommerce_listings SET current_publication_id=$2,published_slug='cafe' WHERE id=$1",
    [listing.id, publication.id]);
  await source.query('SELECT ecommerce_advance_catalog_revision($1,$2)', scope);
  await source.query('SELECT ecommerce_rebuild_public_listing($1,$2,$3)', [...scope, listing.id]);
}

async function seedLegacyTransaction(source, shop) {
  const { businessId, actor, productId } = shop;
  const [{ id: supplier }] = await source.query("INSERT INTO providers(business_id,name) VALUES($1,'Proveedor de ensayo') RETURNING id",
    [businessId]);
  await source.query(`INSERT INTO invoices(business_id,provider_id,code,total_amount,data)
    VALUES($1,$2,'LEGADO-EC20',595,'{"recorded":true}')`, [businessId, supplier]);
  const sale = randomUUID();
  await source.query(`
    INSERT INTO sales(id,business_id,status,total_amount,created_by,updated_by,completed_by,completed_at)
    VALUES($1,$2,'completed',1500,$3,$3,$3,clock_timestamp())`, [sale, businessId, actor]);
  await source.query(`
    INSERT INTO sale_items(id,business_id,sale_id,product_id,position,quantity,product_code_snapshot,
      product_name_snapshot,measurement_unit_snapshot,regular_unit_price,is_offer_enabled_snapshot,price_source,unit_price,
      cost_price_snapshot,cost_price_tax_snapshot,line_total,product_version)
    VALUES($1,$2,$3,$4,0,1.250,'cafe','Café de ensayo','kg',1200,false,'regular',1200,500,595,1500,1)`,
  [randomUUID(), businessId, sale, productId]);
}

async function checkRollback(source, before) {
  await source.query(`
    CREATE FUNCTION reject_commercial_cutover() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION USING ERRCODE='P7101', MESSAGE='synthetic ecommerce migration commit failure';
    END $$;
    CREATE CONSTRAINT TRIGGER reject_commercial_cutover AFTER INSERT ON migrations
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_commercial_cutover();
  `);
  try {
    await assert.rejects(source.runMigrations({ transaction: 'all' }), error => error.code === 'P7101');
    assert.deepEqual(await ledger(source), before.ledger);
    assert.equal(await history(source), before.history);
    const [state] = await source.query(`SELECT to_regclass('public.ecommerce_reference_businesses') AS first,
      to_regclass('public.ecommerce_privacy_requests') AS last`);
    assert.deepEqual(state, { first: null, last: null }, 'Deferred failure must roll back all migrations');
  } finally {
    await source.query(`DROP TRIGGER reject_commercial_cutover ON migrations;
      DROP FUNCTION reject_commercial_cutover()`);
  }
}

const storefront = '/ecommerce/storefront';
const renderer = shop => ({ 'X-Nodia-Storefront-Host': shop.host, 'X-Nodia-Storefront-Key': rendererKey });
async function checkHistoricalPublication(send) {
  const bootstrap = expectResponse(await send('GET', storefront + '/bootstrap', null, undefined, renderer(naranjo)), 200);
  assert.equal(bootstrap.displayName, naranjo.name);
  assert.equal(bootstrap.revision, '1');
  assert.equal(bootstrap.acceptsNewOrders, false);
  const catalog = expectResponse(await send('GET', storefront + '/listings?page=1', null, undefined, renderer(naranjo)), 200);
  assert.deepEqual(catalog.items.map(({ slug, title }) => ({ slug, title })), [{ slug: 'cafe', title: 'Café de ensayo' }]);
  expectResponse(await send('GET', storefront + '/bootstrap', null, undefined, renderer(bruma)), 404);
  expectResponse(await send('GET', storefront + '/listings?page=1', null, undefined, renderer(bruma)), 404);
}

async function checkOldRuntime(source) {
  const old = path => import(pathToFileURL(resolve(baselineDist, path)));
  const resolvePackage = createRequire(resolve(baselineDist, '..', 'package.json')).resolve;
  const oldPackage = name => import(pathToFileURL(resolvePackage(name)));
  const [{ Test }, { TypeOrmModule }, { EcommerceModule: BaselineEcommerce }, { RedisService }, { RedisModule }] =
    await Promise.all([
      oldPackage('@nestjs/testing'), oldPackage('@nestjs/typeorm'), old('ecommerce/ecommerce.module.js'),
      old('common/redis/redis.service.js'), old('common/redis/redis.module.js'),
    ]);
  const { host, port, username, database, password } = source.options;
  assert.equal(host, '127.0.0.1');
  const module = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot({
      type: 'postgres', host, port, username, database, password, synchronize: false, installExtensions: false,
      entities: [resolve(baselineDist, '**/*.entity.js').replaceAll('\\', '/')],
    }), RedisModule, BaselineEcommerce],
  }).overrideProvider(RedisService).useValue({}).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    await checkHistoricalPublication(async (method, path, _actor, _body, headers) => {
      const result = await fetch(base + '/api/v1' + path, { method, headers, signal: AbortSignal.timeout(5000) });
      return { status: result.status, body: await result.json() };
    });
  } finally {
    await app.close();
  }
}

async function checkCheckoutPaused(send) {
  await checkHistoricalPublication(send);
  expectResponse(await send('POST', storefront + '/cart', null, {}, {
    ...renderer(naranjo), Origin: 'https://' + naranjo.host,
  }), 409, 'CHECKOUT_UNAVAILABLE');
}

async function checkShadowPos(source, send) {
  const planned = {
    locationId: randomUUID(), code: 'migration-lab', name: 'Ubicación de ensayo', productIds: [naranjo.productId],
  };
  const register = () => source.transaction(tx => enroll(tx, naranjo, planned));
  assert.deepEqual((await register()).opened, [naranjo.productId]);
  assert.deepEqual((await register()).opened, []);
  const [original] = await source.query('SELECT version FROM products WHERE id=$1', [naranjo.productId]);
  const path = '/businesses/' + naranjo.businessId + '/sales/checkout';
  const order = {
    request_key: randomUUID(), payment_method: 'cash',
    items: [{ product_id: naranjo.productId, quantity: 1.25, expected_product_version: original.version, expected_unit_price: '1200' }],
  };
  const first = expectResponse(await send('POST', path, naranjo.actor, order), 201);
  assert.equal(first.status, 'completed');
  assert.deepEqual(expectResponse(await send('POST', path, naranjo.actor, order), 201), first);
  const movements = await source.query(`
    SELECT p.enrollment_state AS state,m.kind,m.before_millis::text AS before,m.delta_millis::text AS delta,
      m.after_millis::text AS after
    FROM ecommerce_inventory_positions p JOIN ecommerce_inventory_movements m USING (business_id,location_id,product_id)
    WHERE p.business_id=$1 AND p.product_id=$2 ORDER BY m.kind`, [naranjo.businessId, naranjo.productId]);
  assert.deepEqual(movements, [
    { state: 'shadow', kind: 'opening', before: '0', delta: '2750', after: '2750' },
    { state: 'shadow', kind: 'pos_sale', before: '2750', delta: '-1250', after: '1500' },
  ]);
  assert.deepEqual(await source.transaction(tx => auditInventory(tx, naranjo, planned.productIds)), []);
  const [other] = await source.query(`SELECT (p.stock*1000)::bigint::text AS stock,
    (SELECT count(*)::int FROM ecommerce_inventory_positions WHERE business_id=p.business_id) AS enrolled
    FROM products p WHERE p.business_id=$1 AND p.id=$2`, [bruma.businessId, bruma.productId]);
  assert.deepEqual(other, { stock:'7000', enrolled:0 });
  const [counts] = await source.query(`SELECT
    (SELECT count(*)::int FROM sales WHERE business_id=$1) AS sales,
    (SELECT count(*)::int FROM sale_mutation_requests WHERE business_id=$1 AND request_key=$2) AS receipts,
    (SELECT count(*)::int FROM ecommerce_payment_attempts) AS attempts`, [naranjo.businessId, order.request_key]);
  assert.deepEqual(counts, { sales: 2, receipts: 1, attempts: 0 });
}

let before;
await withBusinessHttpLab(fixture(dbs[0], baselineMigrations), async ({ source, container }) => {
  assert.equal((await source.runMigrations({ transaction: 'all' })).length, previousFiles.length);
  await seedActors(source);
  await seedStore(source, naranjo, '2.750', 'kg', true);
  await seedStore(source, bruma, '7', 'unit', false);
  await seedLegacyTransaction(source, naranjo);
  if (externalBaseline) await checkOldRuntime(source);
  // The source has no running HTTP server, queued writer or simulator when the snapshot is taken.
  before = { ledger: await ledger(source), history: await history(source), archive: snapshotCommand(container, dbs[0], 'dump') };
  assert.equal(before.archive.subarray(0, 5).toString('ascii'), 'PGDMP');
});

await withBusinessHttpLab(fixture(dbs[1], candidateMigrations, [EcommerceModule, SaleModule]),
  async ({ source, container, startHttp }) => {
    snapshotCommand(container, dbs[1], 'restore', before.archive);
    assert.deepEqual(await ledger(source), before.ledger);
    assert.equal(await history(source), before.history);
    await checkRollback(source, before);

    const started = performance.now();
    const applied = await source.runMigrations({ transaction: 'all' });
    const durationMs = Math.round(performance.now() - started);
    assert.equal(applied.length, addedFiles.length);
    assert.deepEqual(await ledger(source), [
      ...before.ledger,
      ...applied.map(({ name, timestamp }) => ({ name, timestamp: String(timestamp) })),
    ]);
    assert.equal(await history(source), before.history);
    assert.deepEqual(await source.runMigrations({ transaction: 'all' }), []);
    assert.deepEqual(await source.query(`SELECT indexrelid::regclass FROM pg_index
      WHERE indrelid=ANY(ARRAY['ecommerce_inventory_positions'::regclass, 'ecommerce_inventory_movements'::regclass,
        'ecommerce_inventory_reservations'::regclass, 'ecommerce_orders'::regclass]) AND NOT (indisvalid AND indisready)`), []);
    if (externalBaseline) await checkOldRuntime(source);
    const send = await startHttp({});
    await checkCheckoutPaused(send);
    await checkShadowPos(source, send);
    await checkCheckoutPaused(send);
    console.log(JSON.stringify({
      case: 'EC-F1-20 migration',
      baseline: externalBaseline ? 'baseline_dist_migration_bytes' : 'candidate_historical_prefix',
      baselineReadBeforeAndAfter: Boolean(externalBaseline),
      before: previousFiles.length,
      added: addedFiles.length,
      after: releaseFiles.length,
      archiveBytes: before.archive.length,
      archiveSha256: digest(before.archive),
      durationMs,
      commitRollback: true,
      idempotentReapply: true,
      disabledCheckout: true,
      draftStayedPrivate: true,
      posReceiptReplayed: true,
      shadowOpeningReconciled: true,
      tenantIsolation: true,
    }));
  });
