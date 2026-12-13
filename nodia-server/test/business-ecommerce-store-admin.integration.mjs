// Exercise the compiled Nest routes on the disposable PostgreSQL 16 fixture.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { startEditorialStorageFixture } from './fixtures/business-ecommerce-editorial-storage.fixture.mjs';
import { seedEditorialProductImages, verifyEditorial } from './fixtures/business-ecommerce-editorial.fixture.mjs';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;
const storage = await startEditorialStorageFixture();
Object.assign(process.env, storage.env);

const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { EcommerceMediaWorker } = await import('../dist/ecommerce/media/ecommerce-media.worker.js');
const { CreateEcommerceEditorialPublications1794330000000 } =
  await import('../dist/migrations/1794330000000-CreateEcommerceEditorialPublications.js');
const { CreateEcommerceStores1794260000000 } =
  await import('../dist/migrations/1794260000000-CreateEcommerceStores.js');
const { CreateEcommerceDraftAndCategories1794270000000 } =
  await import('../dist/migrations/1794270000000-CreateEcommerceDraftAndCategories.js');
const { CreateEcommerceStorefrontBootstrap1794290000000 } =
  await import('../dist/migrations/1794290000000-CreateEcommerceStorefrontBootstrap.js');
const { AddEcommerceStoreAdministration1794300000000 } =
  await import('../dist/migrations/1794300000000-AddEcommerceStoreAdministration.js');
const { AddEcommerceDomainVerification1794310000000 } =
  await import('../dist/migrations/1794310000000-AddEcommerceDomainVerification.js');
const { CreateEcommerceCatalogDrafts1794320000000 } =
  await import('../dist/migrations/1794320000000-CreateEcommerceCatalogDrafts.js');
const { ECOMMERCE_LISTINGS_HTTP_PATH, ecommerceDraftBodyParser } =
  await import('../dist/ecommerce/ecommerce-body-parser.js');
const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { seedCatalogProducts, verifyEcommerceCatalog } = await import('./fixtures/business-ecommerce-catalog.fixture.mjs');

const businessId = randomUUID();
const otherBusiness = randomUUID();
const storeEndpoint = '/ecommerce/stores';
const ownerCapabilities = ['store:read', 'store:manage', 'catalog:write', 'catalog:publish', 'inventory:read', 'orders:read', 'orders:read_private', 'orders:fulfill', 'orders:cancel', 'payments:read', 'returns:manage', 'inventory:restock', 'refunds:manage', 'refunds:reconcile', 'finance:read', 'settlements:import', 'settlements:resolve', 'finance:export', 'notifications:read', 'notifications:resend', 'fiscal:read', 'fiscal:register', 'privacy:manage', 'domain:manage', 'staff:manage', 'content:publish'];

function expectResponse(response, status, code) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  if (code) assert.equal(response.body.code, code);
  return response.body;
}

async function verifySettings(source, send, path, initial) {
  const query = '?businessId=' + businessId;
  const patch = (body, actor = '1', requestKey = randomUUID()) =>
    send('PATCH', path, actor, { businessId, ...body }, { 'Idempotency-Key': requestKey });

  expectResponse(await send('GET', path + query, null), 401);
  expectResponse(await send('GET', path + query, '2'), 404);
  expectResponse(await send('GET', path + '?businessId=' + otherBusiness, '3'), 404);
  assert.deepEqual(expectResponse(await send('GET', path + query, '3'), 200).store, initial);
  assert.equal(initial.baseCurrency, 'CLP');
  assert.equal(initial.hasPublication, false);
  assert.equal(initial.canonicalHostname, null);
  assert.deepEqual(initial.capabilities, ownerCapabilities);

  expectResponse(await patch({ expectedVersion: '1', changes: {} }), 400, 'INVALID_INPUT');
  expectResponse(await patch({ expectedVersion: '1', changes: { displayName: null } }), 400, 'INVALID_INPUT');
  expectResponse(await patch({ expectedVersion: '1', changes: { baseCurrency: 'USD' } }), 400, 'INVALID_INPUT');
  const requestKey = randomUUID();
  const command = { expectedVersion: '1', changes: { displayName: ' Naranjo de barrio ', defaultLocale: 'es-cl' } };
  const [first, duplicate] = await Promise.all([patch(command, '1', requestKey), patch(command, '1', requestKey)]);
  const result = expectResponse(first, 200);
  assert.deepEqual(expectResponse(duplicate, 200), result);
  assert.equal(result.store.version, '2');
  assert.equal(result.store.displayName, 'Naranjo de barrio');
  assert.equal(result.store.defaultLocale, 'es-CL');
  assert.equal(result.store.baseCurrency, 'CLP');
  expectResponse(
    await patch({ ...command, changes: { displayName: 'Otra intención' } }, '1', requestKey),
    409, 'IDEMPOTENCY_KEY_REUSED',
  );
  const [audit] = await source.query(
    "SELECT count(*)::int AS count FROM ecommerce_store_audit WHERE store_id=$1 AND action='update_store'", [initial.id],
  );
  assert.equal(audit.count, 1);
  const competing = await Promise.all([
    patch({ expectedVersion: '2', changes: { displayName: 'Naranjo centro' } }),
    patch({ expectedVersion: '2', changes: { displayName: 'Naranjo norte' } }),
  ]);
  assert.deepEqual(competing.map(response => response.status).sort(), [200, 409]);
  return expectResponse(competing.find(response => response.status === 200), 200).store;
}

async function verifyStaff(source, send, path, given, otherStore) {
  const query = '?businessId=' + businessId;
  const summary = storeEndpoint + query;
  const staff = path + '/staff';
  const grant = (expectedVersion, capabilities, userId = '4', actor = '1', key = randomUUID()) =>
    send('PUT', staff + '/' + userId, actor, { businessId, expectedVersion, capabilities }, { 'Idempotency-Key': key });
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4),($2,2)', [businessId, otherBusiness]);
  expectResponse(await send('GET', summary, '4'), 403);
  await source.query('INSERT INTO user_modules(user_id,module_id) VALUES(4,1)');
  expectResponse(await send('GET', summary, '4'), 404);
  const roster = expectResponse(await send('GET', staff + query), 200);
  assert.deepEqual(roster.items, [{ userId: '4', name: 'Synthetic actor', capabilities: [] }]);
  assert.equal(roster.nextCursor, null);
  assert.deepEqual(expectResponse(await send('GET', staff + query + '&cursor=4'), 200).items, []);
  expectResponse(await send('GET', staff + query + '&cursor=9223372036854775808'), 400, 'INVALID_INPUT');
  expectResponse(await grant(given.version, ['store:manage']), 400, 'INVALID_INPUT');
  expectResponse(await grant(given.version, ['domain:manage']), 400, 'INVALID_INPUT');
  expectResponse(await grant(given.version, ['store:read', 'content:publish']), 400, 'INVALID_INPUT');
  expectResponse(await grant(given.version, ['store:read'], '2'), 404);
  await assert.rejects(
    source.query(
      "INSERT INTO ecommerce_store_grants (business_id,store_id,user_id,capability,granted_by) VALUES($1,$2,4,'store:read',1)",
      [businessId, otherStore],
    ),
    { code: '23503' },
  );

  const reader = expectResponse(await grant(given.version, ['store:read']), 200);
  assert.deepEqual(reader.staff.capabilities, ['store:read']);
  assert.equal(expectResponse(await send('GET', summary, '4'), 200).store.id, given.id);
  assert.deepEqual(expectResponse(await send('GET', path + query, '4'), 200).store.capabilities, ['store:read']);
  expectResponse(await send('GET', staff + query, '4'), 404);
  expectResponse(await send('GET', path + '/content' + query, '4'), 404);
  const key = randomUUID();
  const patchAsCollaborator = expectedVersion => send('PATCH', path, '4',
    { businessId, expectedVersion, changes: { timeZone: 'America/Lima' } }, { 'Idempotency-Key': key });
  expectResponse(await patchAsCollaborator(reader.store.version), 403, 'STORE_CAPABILITY_REQUIRED');

  const manager = expectResponse(await grant(reader.store.version, ['store:manage', 'store:read']), 200);
  assert.deepEqual(manager.staff.capabilities, ['store:read', 'store:manage']);
  const updated = expectResponse(await patchAsCollaborator(manager.store.version), 200);
  assert.equal(updated.store.timeZone, 'America/Lima');
  assert.deepEqual(updated.store.capabilities, ['store:read', 'store:manage']);
  const receipt = path + '/receipts/' + key + query + '&operation=update_store';
  assert.deepEqual(expectResponse(await send('GET', receipt, '4'), 200).receipt.result, updated);
  assert.equal(expectResponse(await send('GET', receipt, '1'), 200).receipt, null);

  await source.query('UPDATE business_collaborators SET is_active=false WHERE business_id=$1 AND user_id=4', [businessId]);
  expectResponse(await send('GET', summary, '4'), 404);
  expectResponse(await send('GET', receipt, '4'), 404);
  expectResponse(await patchAsCollaborator(manager.store.version), 404);
  await source.query('UPDATE business_collaborators SET is_active=true WHERE business_id=$1 AND user_id=4', [businessId]);
  const downgrade = expectResponse(await grant(updated.store.version, ['store:read']), 200);
  expectResponse(await send('GET', receipt, '4'), 403, 'STORE_CAPABILITY_REQUIRED');
  const removed = expectResponse(await grant(downgrade.store.version, []), 200);
  assert.deepEqual(removed.staff.capabilities, []);
  expectResponse(await send('GET', summary, '4'), 404);
  return removed.store;
}

async function verifyState({ source, send, path, configured, otherStore, originalProducts, worker, legacyImages }) {
  const query = '?businessId=' + businessId;
  const transition = (expectedVersion, action, reason, key = randomUUID()) =>
    send('POST', path + '/transitions', '1',
      { businessId, expectedVersion, action, reason }, { 'Idempotency-Key': key });
  expectResponse(await transition(configured.version, 'activate'), 409, 'CANONICAL_DOMAIN_REQUIRED');
  await source.query(
    `INSERT INTO ecommerce_store_domains (business_id,store_id,hostname,state,is_canonical)
     VALUES ($1,$2,'a.ecommerce.test','active',true), ($1,$2,'alias.ecommerce.test','active',false),
       ($3,$4,'b.ecommerce.test','active',true)`,
    [businessId, configured.id, otherBusiness, otherStore],
  );
  const activations = await Promise.all([
    transition(configured.version, 'activate'),
    transition(configured.version, 'activate'),
  ]);
  assert.deepEqual(activations.map(response => response.status).sort(), [200, 409]);
  const active = expectResponse(activations.find(response => response.status === 200), 200).store;
  expectResponse(activations.find(response => response.status === 409), 409, 'VERSION_CONFLICT');
  assert.equal(active.state, 'active');
  assert.equal(active.canonicalHostname, 'a.ecommerce.test');
  assert.equal(active.hasPublication, false);
  const withCatalog = await verifyEcommerceCatalog({
    source, send, primaryStore: active, otherStore, otherBusinessId: otherBusiness,
    rendererKey, expectResponse, originalProducts,
  });
  const withEditorial = await verifyEditorial({
    source, storage, worker, send, primaryStore: withCatalog, otherStore, otherBusinessId: otherBusiness,
    rendererKey, legacyImages, expectResponse,
  });
  expectResponse(await transition(withEditorial.version, 'retire', 'Retiro confirmado'), 409, 'INVALID_STORE_TRANSITION');

  const paused = expectResponse(await transition(withEditorial.version, 'pause'), 200).store;
  assert.equal(paused.state, 'paused');
  const resumed = expectResponse(await transition(paused.version, 'resume'), 200).store;
  assert.equal(resumed.state, 'active');
  const pausedAgain = expectResponse(await transition(resumed.version, 'pause'), 200).store;
  expectResponse(await transition(pausedAgain.version, 'retire'), 400, 'INVALID_INPUT');
  const key = randomUUID();
  const result = expectResponse(await transition(pausedAgain.version, 'retire', 'Retiro confirmado', key), 200);
  assert.equal(result.store.state, 'retired');
  assert.equal(result.store.canonicalHostname, null);
  assert.deepEqual(expectResponse(await transition(pausedAgain.version, 'retire', 'Retiro confirmado', key), 200), result);
  const receiptPath = path + '/receipts/' + key + query + '&operation=transition_store';
  assert.deepEqual(expectResponse(await send('GET', receiptPath), 200).receipt.result, result);
  expectResponse(await transition(result.store.version, 'resume'), 409, 'INVALID_STORE_TRANSITION');

  const domains = await source.query(
    'SELECT hostname, state, is_canonical, revoked_at IS NOT NULL AS revoked FROM ecommerce_store_domains ORDER BY hostname',
  );
  assert.deepEqual(domains, [
    { hostname: 'a.ecommerce.test', state: 'revoked', is_canonical: false, revoked: true },
    { hostname: 'alias.ecommerce.test', state: 'revoked', is_canonical: false, revoked: true },
    { hostname: 'b.ecommerce.test', state: 'active', is_canonical: true, revoked: false },
  ]);
  const routing = await source.query(
    'SELECT reason, hosts FROM ecommerce_routing_events WHERE business_id=$1 AND store_id=$2 ORDER BY occurred_at',
    [businessId, configured.id],
  );
  assert.equal(routing.length, 5);
  for (const event of routing) assert.deepEqual(event, { reason: 'store_state', hosts: ['a.ecommerce.test', 'alias.ecommerce.test'] });
}

await withBusinessHttpLab(
  {
    database: 'ecommerce_store_admin_test',
    marker: 'nodia_ecommerce_store_admin_test_disposable',
    migrations: [
      CreateEcommerceStores1794260000000,
      CreateEcommerceDraftAndCategories1794270000000,
      CreateEcommerceStorefrontBootstrap1794290000000,
      AddEcommerceStoreAdministration1794300000000,
      AddEcommerceDomainVerification1794310000000,
      CreateEcommerceCatalogDrafts1794320000000,
      CreateEcommerceEditorialPublications1794330000000,
    ],
    modules: [EcommerceModule],
    business: businessId,
    otherBusiness,
  },
  async ({ source, startHttp }) => {
    // The reduced authority fixture needs the same candidate key as production.
    await source.query('CREATE UNIQUE INDEX uq_business_collaborator_user ON business_collaborators(business_id,user_id)');
    const originalProducts = await seedCatalogProducts(source, businessId, otherBusiness);
    const legacyImages = await seedEditorialProductImages(source, storage, businessId, otherBusiness);
    assert.equal((await source.runMigrations()).length, 7);
    const [{ id: otherStore }] = await source.query(
      "INSERT INTO ecommerce_stores (business_id,display_name) VALUES ($1,'Casa Bruma') RETURNING id",
      [otherBusiness],
    );
    await source.undoLastMigration();
    assert.deepEqual(await source.query("SELECT to_regclass('ecommerce_catalog_publications') AS name"), [{ name: null }]);
    await source.undoLastMigration();
    assert.deepEqual(await source.query("SELECT to_regclass('ecommerce_listings') AS name"), [{ name: null }]);
    await source.undoLastMigration();
    await source.undoLastMigration();
    assert.deepEqual(await source.query("SELECT to_regclass('ecommerce_store_grants') AS name"), [{ name: null }]);
    assert.deepEqual(await source.query('SELECT * FROM products ORDER BY id'), originalProducts);
    assert.equal((await source.runMigrations()).length, 4);

    let worker;
    const send = await startHttp({
      configureApp: app => {
        app.use(ECOMMERCE_LISTINGS_HTTP_PATH, ecommerceDraftBodyParser);
        worker = app.get(EcommerceMediaWorker);
      },
    });
    const legacy = expectResponse(await send('GET', storeEndpoint + '/' + otherStore + '?businessId=' + otherBusiness, '2'), 200).store;
    assert.equal(legacy.state, 'draft');
    assert.equal(legacy.defaultLocale, null);
    assert.equal(legacy.templateKey, null);
    const creation = expectResponse(await send('POST', storeEndpoint, '1', {
      businessId, displayName: 'Almacén Naranjo', defaultLocale: 'es-CL', baseCurrency: 'CLP',
      timeZone: 'America/Santiago', templateKey: 'standard',
    }, { 'Idempotency-Key': randomUUID() }), 201);
    const path = storeEndpoint + '/' + creation.store.id;
    const initial = expectResponse(await send('GET', path + '?businessId=' + businessId), 200).store;
    const settings = await verifySettings(source, send, path, initial);
    const store = await verifyStaff(source, send, path, settings, otherStore);
    await verifyState({ source, send, path, configured: store, otherStore, originalProducts, worker, legacyImages });
    await assert.rejects(source.undoLastMigration(), /ecommerce:editorial_rollback_would_lose_data/);

    const [creationAudit] = await source.query(
      "SELECT changes FROM ecommerce_store_audit WHERE store_id=$1 AND action='create_store'", [initial.id],
    );
    assert.deepEqual(creationAudit.changes, { state: 'draft' });
    await assert.rejects(
      source.transaction(manager => new AddEcommerceStoreAdministration1794300000000().down(manager.queryRunner)),
      /ecommerce:administration_rollback_would_lose_data/,
    );
  },
).finally(() => storage.close());

console.log('EC-F1-02 to EC-F1-04: stores, catalog drafts, private media and editorial publication on compiled Nest/PostgreSQL 16.');
