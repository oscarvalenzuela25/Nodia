// Runs against compiled Server and a disposable PostgreSQL and storage fixture.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { businessAccessTestSession } from './fixtures/business-access.fixture.mjs';
import {
  catalogAdministrator, expectResponse, publishFixtureListing, simpleListing, withPublicCatalogLab,
} from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const previewPath = '/ecommerce/reference/storefront';
const settingsPath = '/ecommerce/reference/settings';
const referenceHost = { host: 'reference.ecommerce.test' };
const mutationHeaders = () => ({ 'Idempotency-Key': randomUUID() });

function expectPrivate(response, status, code) {
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  return expectResponse(response, status, code);
}

async function publishContent(scope, name) {
  const { draft } = expectResponse(await scope.admin.readDraft(), 200);
  const saved = expectResponse(await scope.admin.saveDraft({
    expectedVersion: draft.version,
    sections: {
      ...draft.sections,
      home: { title: name, text: 'Presentación de catálogo privado.' },
      products: { title: 'Productos', text: '' },
    },
    appearance: { background: '#fffaf3', accent: '#933e27', logoId: null, heroId: null },
  }), 200).draft;
  const status = expectResponse(await scope.admin.contentPublications(), 200);
  const receipt = expectResponse(await scope.admin.changeContentPublication({
    action: 'publish', expectedVersion: saved.version, expectedStoreVersion: status.storeVersion,
    expectedPublicationRevision: '0',
  }), 201);
  assert.equal(receipt.publication.revision, '1');
}

async function createReferenceBusiness(source, businessId) {
  await source.query(`
    INSERT INTO user_roles(user_id,role_id) VALUES(1,1);
    INSERT INTO user_modules(user_id,module_id)
    SELECT actor.id, modules.id FROM (VALUES (1),(2),(3)) actor(id)
    CROSS JOIN modules WHERE modules.link='/ecommerce-settings'
  `);
  await source.query('INSERT INTO businesses(id,owner_id) VALUES ($1,1)', [businessId]);
  await source.query('INSERT INTO ecommerce_reference_businesses(business_id,owner_id) VALUES ($1,1)', [businessId]);
  await source.query(`INSERT INTO products(id,business_id,name,sale_price) VALUES (21,$1,'SKU editorial privado',0)`, [businessId]);
}

async function verifySettingsAudit(source, send, businessId) {
  const normal = { kind: 'normal', version: '0' };
  const settings = (actor) => send('GET', settingsPath, actor);
  const write = (actor, kind, headers) =>
    send('PUT', settingsPath + '/scenario', actor, { kind, expectedVersion: '0' }, headers);

  expectPrivate(await settings(null), 401);
  expectPrivate(await settings('2'), 403);
  expectPrivate(await write('2', 'system_error', mutationHeaders()), 403);
  assert.deepEqual(expectPrivate(await settings('1'), 200), {
    reference: { businessId, state: 'inactive', revision: null }, scenario: normal,
  });
  assert.deepEqual(expectPrivate(await settings('3'), 200), { reference: null, scenario: normal });

  const changes = ['maintenance', 'system_error'].map(kind => ({ kind, headers: mutationHeaders() }));
  const competing = await Promise.all(changes.map(({ kind, headers }) => write('3', kind, headers)));
  assert.deepEqual(competing.map(response => response.status).sort(), [200, 409]);
  const winnerIndex = competing.findIndex(response => response.status === 200);
  const winner = changes[winnerIndex];
  const current = { kind: winner.kind, version: '1' };
  assert.deepEqual(expectPrivate(competing[winnerIndex], 200), current);
  assert.deepEqual(expectPrivate(await write('3', winner.kind, winner.headers), 200), current);
  expectPrivate(await write('3', 'payments_disabled', winner.headers), 409);
  assert.deepEqual(expectPrivate(await settings('1'), 200).scenario, normal);
  assert.deepEqual(expectPrivate(await settings('3'), 200), { reference: null, scenario: current });
  assert.deepEqual(await source.query(
    'SELECT actor_id::text AS actor, scope, kind, version::text FROM ecommerce_reference_demo_scenarios',
  ), [{ actor: '3', scope: 'settings_demo', ...current }]);
}

async function makeReferenceCover(source, storage, businessId, bytes) {
  const id = randomUUID();
  const key = 'private-product-images/' + id + '.jpg';
  storage.objects.set(key, bytes);
  const digest = createHash('sha256').update(bytes).digest('hex');
  await source.query(
    `INSERT INTO product_images VALUES ($1,$2,21,'ready',true,NULL,'image/jpeg',$3,52,30,$4,$5)`,
    [id, businessId, bytes.length, key, digest],
  );
  return { id };
}

const mediaPath = ({ id, digest }, revision) => previewPath + '/media/' + id + '/' + digest + '?revision=' + revision;

await withPublicCatalogLab(async ({ source, worker, reader, send, bruma, legacyImages, storage }) => {
  const businessId = randomUUID();
  await createReferenceBusiness(source, businessId);
  const privateView = (actor) => send('GET', previewPath, actor);
  expectPrivate(await privateView(null), 401);
  expectPrivate(await privateView('2'), 403, 'REFERENCE_OWNER_REQUIRED');
  expectPrivate(await privateView('3'), 403, 'REFERENCE_OWNER_REQUIRED');
  assert.deepEqual(expectPrivate(await privateView('1'), 200), { state: 'inactive', storefront: null });
  await verifySettingsAudit(source, send, businessId);

  const { store, reference } = expectResponse(await send('POST', '/ecommerce/stores', '1', {
    businessId, displayName: 'Referencia privada', defaultLocale: 'es-CL', baseCurrency: 'CLP',
    timeZone: 'America/Santiago', templateKey: 'standard',
  }, mutationHeaders()), 201);
  assert.equal(store.state, 'draft');
  assert.equal(reference.active, true);
  assert.deepEqual(expectPrivate(await privateView('1'), 200), { state: 'unpublished', storefront: null });

  const scope = { businessId, storeId: store.id, actor: '1', displayName: 'Referencia privada' };
  scope.admin = catalogAdministrator(send, scope);
  await publishContent(scope, 'Referencia publicada');
  const empty = expectPrivate(await privateView('1'), 200);
  assert.equal(empty.state, 'published');
  assert.deepEqual(empty.storefront.products, []);

  const listing = await publishFixtureListing(scope, worker,
    simpleListing('catalogo-privado', 'Ficha de referencia', '21', 'Resumen publicado'),
    await makeReferenceCover(source, storage, businessId, legacyImages[0].bytes));
  const marketListingPath = '/ecommerce/stores/' + store.id + '/listings/' + listing.id;
  const businessQuery = '?businessId=' + businessId;
  const gallery = expectResponse(await send('GET', marketListingPath + '/media' + businessQuery, '1'), 200);
  assert.equal(gallery.items.length, 1);
  const marketPhoto = await send('GET', marketListingPath + '/media-uploads/' + gallery.items[0].mediaId + '/preview' + businessQuery, '1');
  assert.equal(marketPhoto.headers.get('content-type'), 'image/jpeg');
  assert.ok(expectResponse(marketPhoto, 200).length > 0);

  const view = expectPrivate(await privateView('1'), 200);
  assert.equal(view.state, 'published');
  const { revision, products } = view.storefront;
  assert.equal(revision, `${reference.version}:1:${listing.publication.catalogRevision}`);
  assert.equal(view.storefront.name, scope.displayName);
  assert.equal(view.storefront.description, 'Presentación de catálogo privado.');
  assert.equal(view.storefront.hasMore, false);
  assert.equal(products.length, 1);
  const [product] = products;
  assert.deepEqual(product, {
    id: listing.id, title: 'Ficha de referencia', description: 'Resumen publicado', price: 0, image: product.image,
  });
  assert.ok(product.image);
  const path = mediaPath(product.image, revision);

  for (const actor of [null, '2', '3']) expectPrivate(await send('GET', path, actor), actor === null ? 401 : 403);
  const photo = await send('GET', path, '1');
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');
  assert.equal(createHash('sha256').update(expectPrivate(photo, 200)).digest('hex'), product.image.digest);
  expectPrivate(await send('GET', mediaPath(product.image, empty.storefront.revision), '1'), 404);
  expectPrivate(await send('GET', path.replace(revision, '0:1:1'), '1'), 400);
  expectPrivate(await send('GET', path.replace(product.image.digest, '0'.repeat(64)), '1'), 404);

  await publishContent(bruma, 'Otra tienda');
  const ordinaryStatus = expectResponse(await bruma.admin.contentPublications(), 200);
  expectResponse(await bruma.admin.activate(ordinaryStatus.storeVersion), 200);
  await publishFixtureListing(bruma, worker,
    simpleListing('publica-bruma', 'Ficha comercial independiente', '4'), legacyImages[1]);
  const commercial = expectResponse(await reader(bruma, '/listings?page=1'), 200);
  const [foreignId, foreignDigest] = commercial.items[0].cover.path.split('/').slice(2);
  expectPrivate(await send('GET', mediaPath({ id: foreignId, digest: foreignDigest }, revision), '1'), 404);
  expectResponse(await reader(referenceHost, '/bootstrap'), 404);
  expectResponse(await reader(referenceHost, '/listings?page=1'), 404);
  expectResponse(await reader(referenceHost, '/media/' + product.image.id + '/' + product.image.digest), 404);

  const [derivative] = await source.query(
    'SELECT object_key FROM ecommerce_media_derivatives WHERE business_id=$1 AND id=$2', [businessId, product.image.id],
  );
  const storedBytes = storage.objects.get(derivative.object_key);
  storage.objects.set(derivative.object_key, Buffer.alloc(storedBytes.length));
  expectPrivate(await send('GET', path, '1'), 503, 'STOREFRONT_MEDIA_UNAVAILABLE');
  storage.objects.set(derivative.object_key, storedBytes);

  const held = storage.holdRead(derivative.object_key);
  const pending = send('GET', path, '1');
  const activationPath = '/ecommerce/stores/' + store.id + '/reference-activation';
  try {
    await Promise.race([held.entered, pending.then(() => assert.fail('The media read was not held'))]);
    expectResponse(await send('PUT', activationPath, '1', {
      businessId, active: false, expectedVersion: reference.version,
    }, mutationHeaders()), 200);
  } finally {
    held.release();
  }
  expectPrivate(await pending, 404);
  assert.deepEqual(expectPrivate(await privateView('1'), 200), { state: 'inactive', storefront: null });

  const ownerSession = businessAccessTestSession('1');
  await source.query("UPDATE auth_sessions SET expires_at=clock_timestamp()-interval '1 second' WHERE public_id=$1", [ownerSession]);
  expectPrivate(await privateView('1'), 401);
  await source.query("UPDATE auth_sessions SET expires_at=clock_timestamp()+interval '1 day' WHERE public_id=$1", [ownerSession]);
  await source.query('UPDATE user_roles SET is_active=false WHERE user_id=1 AND role_id=1');
  expectPrivate(await privateView('1'), 403, 'REFERENCE_OWNER_REQUIRED');
  await source.query('UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE public_id=$1', [ownerSession]);
  expectPrivate(await privateView('1'), 401);
}, { editorial: true, reference: true });

console.log('PASS Ecommerce reference settings audit, private publication and in-flight media revocation');
