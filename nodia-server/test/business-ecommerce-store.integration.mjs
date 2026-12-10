// Run after building Server. The fixture starts a disposable loopback PostgreSQL 16.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';

const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { CreateEcommerceStores1794260000000 } =
  await import('../dist/migrations/1794260000000-CreateEcommerceStores.js');
const { withBusinessHttpLab } =
  await import('./fixtures/business-cash-http.fixture.mjs');

const business = randomUUID();
const otherBusiness = randomUUID();
const missingBusiness = randomUUID();
const endpoint = '/ecommerce/stores';
const storePath = (businessId) => endpoint + '?businessId=' + businessId;

function expectStatus(response, status) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  return response.body;
}

function expectStore(response, store) {
  assert.deepEqual(expectStatus(response, 200), { store });
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
}

async function insertStore(source, businessId, displayName) {
  const [row] = await source.query(
    'INSERT INTO ecommerce_stores (business_id,display_name) VALUES ($1,$2) RETURNING id',
    [businessId, displayName],
  );
  return { id: row.id, businessId, displayName };
}

async function verifyHttp(source, send) {
  const otherStore = await insertStore(source, otherBusiness, 'Casa Bruma');
  expectStore(await send('GET', storePath(business)), null);
  expectStore(await send('GET', storePath(business), '3'), null);
  expectStore(await send('GET', storePath(otherBusiness), '2'), otherStore);

  const store = await insertStore(source, business, 'Almacén Naranjo');
  expectStore(await send('GET', storePath(business.toUpperCase())), store);
  expectStore(await send('GET', storePath(business), '3'), store);
  expectStore(await send('GET', storePath(otherBusiness), '3'), otherStore);

  expectStatus(await send('GET', storePath(business), null), 401);
  await source.query(
    'INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)',
    [business],
  );
  expectStatus(await send('GET', storePath(business), '4'), 403);
  await source.query('INSERT INTO user_modules(user_id,module_id) VALUES(4,1)');
  for (const [id, actor] of [
    [otherBusiness, '1'],
    [business, '2'],
    [business, '4'],
    [missingBusiness, '1'],
    [missingBusiness, '3'],
  ]) {
    const response = await send('GET', storePath(id), actor);
    assert.equal(expectStatus(response, 404).message, 'business:resource_not_found');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }

  for (const path of [
    endpoint,
    storePath('invalid'),
    storePath(business + '&businessId=' + otherBusiness),
    storePath(business + '&ownerId=1'),
  ]) {
    expectStatus(await send('GET', path), 400);
  }

  // A credential issued before the authority changes must see the current state.
  await source.query('UPDATE businesses SET owner_id=2 WHERE id=$1', [business]);
  expectStatus(await send('GET', storePath(business)), 404);
  expectStore(await send('GET', storePath(business), '2'), store);
  await source.query('UPDATE businesses SET owner_id=1 WHERE id=$1', [business]);

  await source.query('INSERT INTO user_modules(user_id,module_id) VALUES(3,1)');
  await source.query('UPDATE user_roles SET is_active=false WHERE user_id=3');
  expectStatus(await send('GET', storePath(business), '3'), 404);

  await source.query('UPDATE user_modules SET is_active=false WHERE user_id=1');
  expectStatus(await send('GET', storePath(business)), 403);
  await source.query('UPDATE user_modules SET is_active=true WHERE user_id=1');

  await source.query('UPDATE auth_sessions SET revoked_at=now() WHERE user_id=2');
  expectStatus(await send('GET', storePath(otherBusiness), '2'), 401);
}

await withBusinessHttpLab(
  {
    database: 'market_ecommerce_test',
    port: process.env.ECOMMERCE_TEST_PORT,
    marker: 'nodia_market_ecommerce_test_disposable',
    migrations: [CreateEcommerceStores1794260000000],
    modules: [EcommerceModule],
    business,
    otherBusiness,
  },
  async ({ source, startHttp }) => {
    const selectBusinesses = 'SELECT * FROM businesses ORDER BY id';
    const businessesBefore = await source.query(selectBusinesses);
    assert.equal((await source.runMigrations()).length, 1);
    assert.equal((await source.runMigrations()).length, 0);
    assert.deepEqual(await source.query(selectBusinesses), businessesBefore);

    const send = await startHttp();
    await verifyHttp(source, send);
    await assert.rejects(insertStore(source, business, 'Duplicada'), { code: '23505' });
    await assert.rejects(insertStore(source, missingBusiness, 'Sin negocio'), { code: '23503' });

    await assert.rejects(source.undoLastMigration(), /ecommerce:store_rollback_would_lose_data/);
    const [{ count }] = await source.query('SELECT count(*)::int AS count FROM ecommerce_stores');
    assert.equal(count, 2);
    await source.query('DELETE FROM ecommerce_stores WHERE business_id IN ($1,$2)', [
      business,
      otherBusiness,
    ]);
    await source.undoLastMigration();
    assert.deepEqual(await source.query("SELECT to_regclass('ecommerce_stores') AS name"), [
      { name: null },
    ]);
    assert.deepEqual(await source.query(selectBusinesses), businessesBefore);
    assert.equal((await source.runMigrations()).length, 1);
    expectStore(await send('GET', storePath(business)), null);
  },
);

console.log(
  'EC-F0-08: compiled Nest, real JWT and PostgreSQL 16 passed store scope, validation, revocation, constraints and reversible migration.',
);
