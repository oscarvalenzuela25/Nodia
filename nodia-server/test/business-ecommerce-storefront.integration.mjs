// Run against compiled Server with a disposable loopback PostgreSQL 16.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;

const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { CreateEcommerceStores1794260000000 } =
  await import('../dist/migrations/1794260000000-CreateEcommerceStores.js');
const { CreateEcommerceDraftAndCategories1794270000000 } =
  await import('../dist/migrations/1794270000000-CreateEcommerceDraftAndCategories.js');
const { CreateEcommerceStorefrontBootstrap1794290000000 } =
  await import('../dist/migrations/1794290000000-CreateEcommerceStorefrontBootstrap.js');
const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');

const business = randomUUID();
const otherBusiness = randomUUID();
const naranjoHost = 'a.ecommerce.test';
const brumaHost = 'b.ecommerce.test';
const endpoint = '/ecommerce/storefront/bootstrap';
const renderer = { 'X-Nodia-Storefront-Key': rendererKey };

function publication(displayName, accent, about) {
  return {
    displayName,
    locale: 'es-CL',
    currency: 'CLP',
    timeZone: 'America/Santiago',
    templateKey: 'standard',
    templateVersion: 1,
    theme: { background: '#fffdfa', accent },
    content: {
      home: { title: displayName, text: 'Bienvenidos a la tienda.' },
      products: { title: 'Productos', text: '' },
      about,
    },
  };
}

function expectResponse(response, status, code) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  if (code) assert.equal(response.body.code, code);
  return response.body;
}

async function insertStore(source, scope, name) {
  const [{ id }] = await source.query(
    'INSERT INTO ecommerce_stores (business_id, display_name) VALUES ($1, $2) RETURNING id',
    [scope, name],
  );
  return id;
}

async function linkDomain(source, scope, store, hostname, state = 'active', canonical = true) {
  await source.query(
    'INSERT INTO ecommerce_store_domains (business_id, store_id, hostname, state, is_canonical) VALUES ($1, $2, $3, $4, $5)',
    [scope, store, hostname, state, canonical],
  );
}

async function insertPublication(source, scope, store, revision, projection) {
  await source.query(
    'INSERT INTO ecommerce_storefront_publications (business_id, store_id, revision, projection) VALUES ($1, $2, $3, $4)',
    [scope, store, revision, projection],
  );
}

await withBusinessHttpLab(
  {
    database: 'ecommerce_storefront_test',
    marker: 'nodia_ecommerce_storefront_test_disposable',
    migrations: [
      CreateEcommerceStores1794260000000,
      CreateEcommerceDraftAndCategories1794270000000,
      CreateEcommerceStorefrontBootstrap1794290000000,
    ],
    modules: [EcommerceModule],
    business,
    otherBusiness,
  },
  async ({ source, startHttp }) => {
    assert.equal((await source.runMigrations()).length, 3);
    await source.undoLastMigration();

    const naranjo = await insertStore(source, business, 'Almacén Naranjo borrador');
    const bruma = await insertStore(source, otherBusiness, 'Casa Bruma borrador');
    assert.equal((await source.runMigrations()).length, 1);
    assert.equal((await source.runMigrations()).length, 0);
    assert.deepEqual(
      await source.query("SELECT DISTINCT state FROM ecommerce_stores"),
      [{ state: 'draft' }],
    );

    await linkDomain(source, business, naranjo, naranjoHost);
    await linkDomain(source, otherBusiness, bruma, brumaHost);
    await linkDomain(source, business, naranjo, 'pending.ecommerce.test', 'pending_tls', false);
    await linkDomain(source, business, naranjo, 'alias.ecommerce.test', 'active', false);
    await linkDomain(source, business, naranjo, 'revoked.ecommerce.test', 'revoked', false);
    await assert.rejects(linkDomain(source, otherBusiness, bruma, naranjoHost, 'verified', false), { code: '23505' });
    await assert.rejects(linkDomain(source, business, naranjo, 'extra.ecommerce.test'), { code: '23505' });
    await assert.rejects(linkDomain(source, business, naranjo, 'future.ecommerce.test', 'pending_tls'), { code: '23514' });

    const naranjoPublication = publication('Almacén Naranjo', '#995312', {
      title: 'Nosotros',
      text: 'Desde el barrio.',
    });
    const brumaPublication = publication('Casa Bruma', '#2f6860', null);
    await assert.rejects(insertPublication(source, business, bruma, 1, brumaPublication), { code: '23503' });
    await assert.rejects(insertPublication(source, business, naranjo, 0, naranjoPublication), { code: '23514' });
    await insertPublication(source, business, naranjo, 1, {
      ...naranjoPublication,
      internalSettings: { draftLabel: 'private' },
    });

    const send = await startHttp();
    const read = (hostname, extraHeaders = {}) =>
      send('GET', endpoint, null, undefined, { ...renderer, 'X-Nodia-Storefront-Host': hostname, ...extraHeaders });

    expectResponse(await read(naranjoHost), 404, 'STORE_NOT_FOUND');
    expectResponse(await send('GET', endpoint, '3'), 403, 'STOREFRONT_ACCESS_DENIED');
    expectResponse(await read(naranjoHost, { 'X-Nodia-Storefront-Key': randomBytes(32).toString('hex') }), 403, 'STOREFRONT_ACCESS_DENIED');
    await source.query("UPDATE ecommerce_stores SET state = 'active'");
    expectResponse(await read(brumaHost), 404, 'STORE_NOT_FOUND');

    const brumaRevision = '9007199254740993';
    await insertPublication(source, otherBusiness, bruma, brumaRevision, brumaPublication);
    const [naranjoResponse, brumaResponse] = await Promise.all([
      read('A.ECOMMERCE.TEST.', { 'X-Forwarded-Host': brumaHost }),
      read(brumaHost, { 'X-Forwarded-Host': naranjoHost }),
    ]);
    assert.deepEqual(expectResponse(naranjoResponse, 200), {
      host: naranjoHost,
      storeId: naranjo,
      revision: '1',
      ...naranjoPublication,
      acceptsNewOrders: false,
    });
    assert.deepEqual(expectResponse(brumaResponse, 200), {
      host: brumaHost,
      storeId: bruma,
      revision: brumaRevision,
      ...brumaPublication,
      acceptsNewOrders: false,
    });
    const aliasResponse = await read('alias.ecommerce.test', { 'X-Forwarded-Host': brumaHost });
    assert.deepEqual(expectResponse(aliasResponse, 200), { canonicalHost: naranjoHost });
    assert.equal(aliasResponse.headers.has('location'), false, 'internal credential must never follow an HTTP redirect');

    for (const host of [
      'unknown.ecommerce.test', 'pending.ecommerce.test',
      'revoked.ecommerce.test', 'a.ecommerce.test,b.ecommerce.test',
    ]) expectResponse(await read(host), 404, 'STORE_NOT_FOUND');
    expectResponse(
      await send('GET', endpoint, null, undefined, { ...renderer, 'X-Forwarded-Host': naranjoHost }),
      404,
      'STORE_NOT_FOUND',
    );

    const privateStorePath = '/ecommerce/stores?businessId=' + business;
    expectResponse(await send('GET', privateStorePath, null, undefined, renderer), 401, 'SESSION_EXPIRED');
    expectResponse(await send('GET', privateStorePath, '2', undefined, renderer), 404, 'RESOURCE_NOT_FOUND');
    assert.equal(expectResponse(await send('GET', privateStorePath), 200).store.id, naranjo);

    await source.query("UPDATE ecommerce_stores SET state='paused' WHERE id=$1", [naranjo]);
    assert.equal(expectResponse(await read(naranjoHost), 200).acceptsNewOrders, false);
    await source.query("UPDATE ecommerce_stores SET state='retired' WHERE id=$1", [naranjo]);
    expectResponse(await read(naranjoHost), 404, 'STORE_NOT_FOUND');
    await source.query(
      "UPDATE ecommerce_storefront_publications SET projection = '{}' WHERE store_id=$1",
      [bruma],
    );
    expectResponse(await read(brumaHost), 503, 'STOREFRONT_UNAVAILABLE');
    await source.query('ALTER TABLE ecommerce_storefront_publications RENAME TO unavailable_publications');
    try {
      expectResponse(await read(brumaHost), 503, 'STOREFRONT_UNAVAILABLE');
    } finally {
      await source.query('ALTER TABLE unavailable_publications RENAME TO ecommerce_storefront_publications');
    }
    await assert.rejects(
      source.undoLastMigration(),
      /ecommerce:storefront_rollback_would_lose_data/,
    );
  },
);

console.log('PASS Storefront bootstrap HTTP, scoped publications and migration guards');
