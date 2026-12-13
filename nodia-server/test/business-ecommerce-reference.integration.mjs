// Run against compiled Server with a disposable loopback PostgreSQL 16.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
delete process.env.ECOMMERCE_REFERENCE_MARKET_ONLY;
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;
process.env.NODIA_STOREFRONT_DOMAIN_CHALLENGE_KEY = randomBytes(32).toString('hex');

const { BusinessModule } = await import('../dist/business/business.module.js');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { SeedEcommerceReferenceBusinessUseCase } =
  await import('../dist/ecommerce/use-case/seed-ecommerce-reference-business.use-case.js');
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
const { CreateEcommerceReferenceBusiness1794380000000 } =
  await import('../dist/migrations/1794380000000-CreateEcommerceReferenceBusiness.js');
const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');

const business = randomUUID();
const otherBusiness = randomUUID();
const ownerEmail = '1@example.invalid';
const referenceHostname = 'reference.ecommerce.test';
const stores = '/ecommerce/stores';

const storeSummary = businessId => stores + '?businessId=' + businessId;
const command = (send, method, path, body, actor = '1', key = randomUUID()) =>
  send(method, path, actor, body, { 'Idempotency-Key': key });

function expectResponse(response, status, code) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  if (code) assert.equal(response.body.code, code, JSON.stringify(response.body));
  return response.body;
}

async function expectProtectedBusiness(send, businessId) {
  const error = expectResponse(await send('PUT', '/business/' + businessId, '1', { is_active: false }), 409);
  assert.equal(error.error, 'ECOMMERCE_REFERENCE_BUSINESS_PROTECTED');
  assert.equal(error.message, 'business:ecommerce.reference_business_protected');
}

async function referenceRecord(source) {
  const [row] = await source.query(
    'SELECT business_id, owner_id, active_store_id, version FROM ecommerce_reference_businesses WHERE id=1',
  );
  return row;
}

async function prepareUpgrade(source) {
  // Match the business defaults omitted by the reduced Core fixture.
  await source.query(`
    ALTER TABLE businesses ALTER COLUMN id SET DEFAULT gen_random_uuid(),
      ADD COLUMN sales_timezone varchar(64) NOT NULL DEFAULT 'America/Santiago';
    CREATE UNIQUE INDEX uq_business_collaborator_user ON business_collaborators(business_id,user_id)
  `);
  const referenceMigration = source.migrations.pop();
  await source.runMigrations();
  const [ordinaryStore] = await source.query(
    'INSERT INTO ecommerce_stores (business_id,display_name) VALUES ($1,$2) RETURNING id',
    [otherBusiness, 'Tienda histórica'],
  );
  source.migrations.push(referenceMigration);
  assert.equal((await source.runMigrations()).length, 1);
  assert.equal((await source.runMigrations()).length, 0);
  assert.equal(await referenceRecord(source), undefined);
  return { id: ordinaryStore.id, businessId: otherBusiness, displayName: 'Tienda histórica' };
}

async function verifySeed(source) {
  const seed = new SeedEcommerceReferenceBusinessUseCase(source);
  const originalBusinesses = await source.query('SELECT id, owner_id, name FROM businesses ORDER BY id');
  await assert.rejects(seed.execute(ownerEmail), /ecommerce:reference_owner_unavailable/);
  assert.equal(await referenceRecord(source), undefined);
  await source.query('INSERT INTO user_roles(user_id,role_id) VALUES(1,1)');

  const results = await Promise.all([seed.execute(ownerEmail), seed.execute(ownerEmail)]);
  const created = results.find(result => result.created);
  assert.ok(created);
  assert.equal(created.ownerId, '1');
  assert.equal(results.filter(result => result.created === false).length, 1);
  assert.ok(results.every(result => result.businessId === created.businessId && result.ownerId === '1'));
  const { businessId } = created;
  assert.deepEqual(await referenceRecord(source), {
    business_id: businessId, owner_id: '1', active_store_id: null, version: '1',
  });
  assert.deepEqual(
    await source.query('SELECT id, owner_id, name FROM businesses WHERE id<>$1 ORDER BY id', [businessId]),
    originalBusinesses,
  );
  assert.deepEqual(await source.query(
    'SELECT owner_id, is_active FROM businesses WHERE id=$1', [businessId],
  ), [{ owner_id: '1', is_active: true }]);
  assert.deepEqual(await source.query('SELECT id FROM ecommerce_stores WHERE business_id=$1', [businessId]), []);
  await assert.rejects(seed.execute('3@example.invalid'), /ecommerce:reference_business_owner_mismatch/);
  await assert.rejects(source.query('DELETE FROM businesses WHERE id=$1', [businessId]), { code: '23503' });
  await assert.rejects(source.undoLastMigration(), /ecommerce:reference_business_rollback_would_remove_protection/);
  return businessId;
}

async function verifyFirstActivation(send, businessId) {
  const summary = await send('GET', storeSummary(businessId));
  assert.deepEqual(expectResponse(summary, 200), {
    store: null, reference: { active: false, version: '1' },
  });
  assert.equal(summary.headers.get('cache-control'), 'private, no-store');
  expectResponse(await send('GET', storeSummary(businessId), null), 401);
  expectResponse(await send('GET', storeSummary(businessId), '3'), 404);
  await expectProtectedBusiness(send, businessId);

  const input = {
    businessId, displayName: 'Mercado de referencia', defaultLocale: 'es-CL',
    baseCurrency: 'CLP', timeZone: 'America/Santiago', templateKey: 'standard',
  };
  expectResponse(await command(send, 'POST', stores, input, '3'), 404);
  const keys = [randomUUID(), randomUUID()];
  const competing = await Promise.all(keys.map(key => command(send, 'POST', stores, input, '1', key)));
  assert.deepEqual(competing.map(({ status }) => status).sort((a, b) => a - b), [201, 409]);
  expectResponse(competing.find(({ status }) => status === 409), 409, 'STORE_ALREADY_CONFIGURED');
  const acceptedIndex = competing.findIndex(({ status }) => status === 201);
  const created = expectResponse(competing[acceptedIndex], 201);
  assert.equal(created.store.businessId, businessId);
  assert.equal(created.store.state, 'draft');
  assert.deepEqual(created.reference, { active: true, version: '2' });
  assert.deepEqual(
    expectResponse(await command(send, 'POST', stores, input, '1', keys[acceptedIndex]), 201),
    created,
  );
  return created;
}

async function verifySelection(source, send, created) {
  const { businessId, id: storeId, version: storeVersion } = created.store;
  const base = stores + '/' + storeId;
  assert.deepEqual(await referenceRecord(source), {
    business_id: businessId, owner_id: '1', active_store_id: storeId, version: '2',
  });
  assert.deepEqual(await source.query(
    'SELECT id, state FROM ecommerce_stores WHERE business_id=$1', [businessId],
  ), [{ id: storeId, state: 'draft' }]);
  await expectProtectedBusiness(send, businessId);
  expectResponse(await command(send, 'POST', base + '/transitions', {
    businessId, action: 'activate', expectedVersion: storeVersion,
  }), 409, 'REFERENCE_PRIVATE_ONLY');
  expectResponse(await command(send, 'POST', base + '/domains', {
    businessId, hostname: referenceHostname,
  }), 409, 'REFERENCE_PRIVATE_ONLY');
  expectResponse(await send('GET', '/ecommerce/storefront/bootstrap', null, undefined, {
    'X-Nodia-Storefront-Key': rendererKey, 'X-Nodia-Storefront-Host': referenceHostname,
  }), 404, 'STORE_NOT_FOUND');

  const sections = structuredClone(created.draft.sections);
  sections.home.title = 'Portada que se conserva';
  const saved = expectResponse(await command(send, 'PUT', base + '/content/draft', {
    businessId, sections, expectedVersion: created.draft.version,
  }), 200).draft;
  const readDraft = () => send('GET', base + '/content?businessId=' + businessId);

  const activation = base + '/reference-activation';
  const disable = { businessId, active: false, expectedVersion: '2' };
  expectResponse(await command(send, 'PUT', activation, disable, '3'), 404);
  expectResponse(await command(send, 'PUT', activation, disable, '2'), 404);
  await source.query('UPDATE user_roles SET is_active=false WHERE user_id=1');
  expectResponse(await send('GET', storeSummary(businessId)), 404);
  expectResponse(await command(send, 'PUT', activation, disable), 404);
  await source.query('UPDATE user_roles SET is_active=true WHERE user_id=1');

  const keys = [randomUUID(), randomUUID()];
  const competing = await Promise.all(keys.map(key => command(send, 'PUT', activation, disable, '1', key)));
  assert.deepEqual(competing.map(({ status }) => status).sort((a, b) => a - b), [200, 409]);
  expectResponse(competing.find(({ status }) => status === 409), 409, 'VERSION_CONFLICT');
  const acceptedIndex = competing.findIndex(({ status }) => status === 200);
  const disabled = { requestKey: keys[acceptedIndex], reference: { active: false, version: '3' } };
  assert.deepEqual(expectResponse(competing[acceptedIndex], 200), disabled);
  const dormant = await referenceRecord(source);
  assert.deepEqual(dormant, {
    business_id: businessId, owner_id: '1', active_store_id: null, version: '3',
  });
  const suspended = expectResponse(await send('GET', storeSummary(businessId)), 200);
  assert.equal(suspended.store.id, storeId);
  assert.deepEqual(suspended.reference, disabled.reference);

  // Seeding an existing deployment preserves its draft and explicit deactivation.
  const seed = new SeedEcommerceReferenceBusinessUseCase(source);
  assert.deepEqual(await seed.execute(ownerEmail), { businessId, ownerId: '1', created: false });
  assert.deepEqual(await referenceRecord(source), dormant);
  assert.deepEqual(expectResponse(await readDraft(), 200).draft, saved);

  const enable = { businessId, active: true, expectedVersion: '3' };
  const activateKey = randomUUID();
  const reactivate = () => command(send, 'PUT', activation, enable, '1', activateKey);
  const [enabled, repeated] = await Promise.all([reactivate(), reactivate()]);
  const restored = { requestKey: activateKey, reference: { active: true, version: '4' } };
  assert.deepEqual(expectResponse(enabled, 200), restored);
  assert.deepEqual(expectResponse(repeated, 200), restored);
  assert.deepEqual(
    expectResponse(await command(send, 'PUT', activation, disable, '1', disabled.requestKey), 200),
    disabled,
  );
  const active = expectResponse(await send('GET', storeSummary(businessId)), 200);
  assert.deepEqual(active.reference, restored.reference);
  assert.equal(active.store.id, storeId);
  assert.deepEqual(expectResponse(await readDraft(), 200).draft, saved);
  await assert.rejects(source.query('DELETE FROM businesses WHERE id=$1', [businessId]), { code: '23503' });
  assert.deepEqual(await source.query(
    'SELECT id, state FROM ecommerce_stores WHERE business_id=$1', [businessId],
  ), [{ id: storeId, state: 'draft' }]);
  const [visibility] = await source.query(`
    SELECT EXISTS (SELECT 1 FROM ecommerce_store_domains WHERE store_id=$1) AS "bound",
      EXISTS (SELECT 1 FROM ecommerce_storefront_publications WHERE store_id=$1) AS "published"
  `, [storeId]);
  assert.deepEqual(visibility, { bound: false, published: false });

  const audit = await source.query(`
    SELECT action, version::text, changes FROM ecommerce_store_audit
    WHERE store_id=$1 AND action IN ('activate_reference_store', 'deactivate_reference_store')
    ORDER BY version
  `, [storeId]);
  assert.deepEqual(audit, [
    { action: 'activate_reference_store', version: '2', changes: { active: true } },
    { action: 'deactivate_reference_store', version: '3', changes: { active: false } },
    { action: 'activate_reference_store', version: '4', changes: { active: true } },
  ]);
}

await withBusinessHttpLab(
  {
    database: 'ecommerce_reference_test',
    port: process.env.ECOMMERCE_REFERENCE_TEST_PORT,
    marker: 'nodia_ecommerce_reference_test_disposable',
    migrations: [
      CreateEcommerceStores1794260000000,
      CreateEcommerceDraftAndCategories1794270000000,
      CreateEcommerceStorefrontBootstrap1794290000000,
      AddEcommerceStoreAdministration1794300000000,
      AddEcommerceDomainVerification1794310000000,
      CreateEcommerceReferenceBusiness1794380000000,
    ],
    modules: [BusinessModule, EcommerceModule],
    business,
    otherBusiness,
  },
  async ({ source, startHttp }) => {
    const ordinaryStore = await prepareUpgrade(source);
    const businessId = await verifySeed(source);
    await assert.rejects(source.query(
      'UPDATE ecommerce_reference_businesses SET active_store_id=$1 WHERE business_id=$2',
      [ordinaryStore.id, businessId],
    ), { code: '23503' });

    const send = await startHttp();
    const created = await verifyFirstActivation(send, businessId);
    await verifySelection(source, send, created);
    assert.deepEqual(expectResponse(await send('GET', storeSummary(otherBusiness), '2'), 200), {
      store: ordinaryStore,
    });

    process.env.ECOMMERCE_REFERENCE_MARKET_ONLY = 'true';
    const otherStorePath = stores + '/' + ordinaryStore.id;
    for (const actor of ['2', '3']) {
      expectResponse(await send('GET', storeSummary(otherBusiness), actor), 404);
      expectResponse(await send('GET', otherStorePath + '?businessId=' + otherBusiness, actor), 404);
      expectResponse(await command(send, 'PATCH', otherStorePath, {
        businessId: otherBusiness, expectedVersion: '1',
        changes: { displayName: 'Cambio que debe rechazarse' },
      }, actor), 404);
    }
    const [unchanged] = await source.query('SELECT display_name FROM ecommerce_stores WHERE id=$1', [ordinaryStore.id]);
    assert.equal(unchanged.display_name, ordinaryStore.displayName);
    assert.equal(expectResponse(await send('GET', storeSummary(businessId), '1'), 200).store.id, created.store.id);
  },
);

console.log('EC-F1-21B: seed, protección y selección privada en Nest compilado y PostgreSQL 16.');
