import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { CreateEcommerceCatalogOrganization1794400000000 } from '../dist/migrations/1794400000000-CreateEcommerceCatalogOrganization.js';
import { expectResponse, seedPublicCatalog, withPublicCatalogLab } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

function administration(send, shop) {
  const path = '/ecommerce/stores/' + shop.storeId;
  return {
    read: (route, actor = shop.actor) => send('GET', path + route + '?businessId=' + shop.businessId, actor),
    write: (method, route, data, requestKey = randomUUID()) =>
      send(method, path + route, shop.actor, { ...data, businessId: shop.businessId }, { 'Idempotency-Key': requestKey }),
  };
}

await withPublicCatalogLab(async ({ source, worker, send, naranjo, bruma, legacyImages }) => {
  const { milk, cushion } = await seedPublicCatalog({ naranjo, bruma, worker, legacyImages });
  const migration = new CreateEcommerceCatalogOrganization1794400000000();
  await source.transaction(manager => migration.up(manager.queryRunner));
  const admin = administration(send, naranjo);
  const store = [naranjo.businessId, naranjo.storeId];
  const active = () => source.query(`
    SELECT slug,title FROM ecommerce_public_collections WHERE business_id=$1 AND store_id=$2
  `, store);
  const outbox = (kind) => source.query(`
    SELECT revision::text,payload FROM ecommerce_outbox
    WHERE business_id=$1 AND store_id=$2 AND event_type=$3 ORDER BY revision`, [...store, kind]);
  const currentValues = () => source.query(`
    SELECT definition.key, value.variant_id AS "variantId", value.value_key AS "valueKey", value.label
    FROM ecommerce_public_attribute_values value
    JOIN ecommerce_public_attribute_definitions definition ON definition.business_id=value.business_id
      AND definition.store_id=value.store_id AND definition.definition_id=value.definition_id
    WHERE value.business_id=$1 AND value.store_id=$2 AND value.listing_id=$3 ORDER BY definition.key,value.value_key
  `, [...store, milk.id]);

  const draft = { slug: 'para-la-once', title: 'Para la once', memberIds: [milk.id] };
  expectResponse(await admin.read('/collections', null), 401);
  expectResponse(await admin.read('/collections', bruma.actor), 404);
  expectResponse(await admin.write('POST', '/collections', { ...draft, memberIds: [cushion.id] }), 400, 'INVALID_INPUT');
  expectResponse(await admin.write('POST', '/collections', { ...draft, memberIds: [milk.id, milk.id] }), 400, 'INVALID_INPUT');
  const collection = expectResponse(await admin.write('POST', '/collections', draft), 201);
  const collectionPath = '/collections/' + collection.id;
  assert.equal(collection.state, 'draft');
  assert.equal(collection.description, null);
  assert.deepEqual(await active(), []);
  const preview = expectResponse(await admin.read(collectionPath + '/preview'), 200);
  assert.deepEqual(preview.members.map(({ listingId, position, eligible }) => [listingId, position, eligible]), [[milk.id, 1, true]]);

  const publicationPath = collectionPath + '/publications';
  const requestKey = randomUUID();
  const publish = { action: 'publish', expectedVersion: collection.version };
  const first = expectResponse(await admin.write('POST', publicationPath, publish, requestKey), 201);
  assert.equal(first.requestKey, requestKey);
  assert.deepEqual(expectResponse(await admin.write('POST', publicationPath, publish, requestKey), 201), first);
  expectResponse(await admin.write('POST', publicationPath, { ...publish, expectedVersion: first.version }, requestKey),
    409, 'IDEMPOTENCY_KEY_REUSED');
  assert.equal((await outbox('catalog.collection_changed')).length, 1);
  assert.deepEqual(await active(), [{ slug: draft.slug, title: draft.title }]);
  const edited = { ...draft, expectedVersion: first.version, slug: 'seleccion-de-once', title: 'Selección de once' };
  const competing = await Promise.all([
    admin.write('PUT', collectionPath, edited),
    admin.write('PUT', collectionPath, { ...edited, title: 'Otra edición' }),
  ]);
  assert.deepEqual(competing.map(result => result.status).sort(), [200, 409]);
  const second = competing.find(result => result.status === 200).body;
  assert.deepEqual(await active(), [{ slug: draft.slug, title: draft.title }], 'Draft must not rewrite the published view');
  const renamed = expectResponse(await admin.write('POST', publicationPath, { action: 'publish', expectedVersion: second.version }), 201);
  assert.deepEqual(await active(), [{ slug: second.slug, title: second.title }]);
  assert.deepEqual((await outbox('catalog.collection_changed')).at(-1).payload.previousSlug, draft.slug);
  assert.equal((await source.query(`
    SELECT collection_id AS id FROM ecommerce_public_collection_aliases WHERE business_id=$1 AND store_id=$2 AND slug=$3
  `, [...store, draft.slug]))[0].id, collection.id);
  const archived = expectResponse(await admin.write('POST', publicationPath, { action: 'archive', expectedVersion: renamed.version }), 201);
  assert.equal(archived.state, 'archived');
  assert.deepEqual(await active(), []);

  const term = ({ key, label }) => ({ id: randomUUID(), key, label });
  const field = (key, label, type, scope, terms = []) => ({
    id: randomUUID(), key, label, type, scope, terms, isVisible: true, isFilterable: true,
  });
  const claro = term({ key: 'campo-claro', label: 'Campo Claro' });
  const bottle = term({ key: 'botella', label: 'Botella' });
  const brand = field('marca', 'Marca', 'term', 'listing', [claro]);
  const measure = field('presentacion', 'Presentación', 'quantity', 'variant');
  const packaging = field('formato', 'Formato', 'term', 'variant', [bottle]);
  const definitions = [brand, measure, packaging];
  const before = expectResponse(await admin.read('/attributes'), 200);
  assert.deepEqual([before.draftVersion, before.publishedVersion], ['0', null]);
  const schema = expectResponse(await admin.write('PUT', '/attributes', { expectedVersion: '0', definitions }), 200);
  const listingAttributes = '/listings/' + milk.id + '/attributes';
  const assignment = {
    expectedVersion: schema.draftVersion,
    values: [
      { definitionId: brand.id, variantId: null, termId: claro.id },
      { definitionId: measure.id, variantId: milk.variants[0].id, amount: '1', unit: 'L' },
      { definitionId: measure.id, variantId: milk.variants[1].id, amount: '0.5', unit: 'L' },
    ],
    mappings: [{ definitionId: packaging.id, optionId: milk.options[0].id, terms: [
      { valueId: milk.options[0].values[0].id, termId: bottle.id },
    ] }],
  };
  const wrongSku = [{ ...assignment.values[1], variantId: cushion.variants[0].id }];
  expectResponse(await admin.write('PUT', listingAttributes, { ...assignment, values: wrongSku }), 400, 'ATTRIBUTE_VALUE_INVALID');
  const saved = expectResponse(await admin.write('PUT', listingAttributes, assignment), 200);
  assert.deepEqual(await currentValues(), []);
  expectResponse(await admin.write('PUT', '/attributes', {
    expectedVersion: saved.draftVersion, definitions: [{ ...brand, terms: [] }, measure, packaging],
  }), 409, 'ATTRIBUTE_IN_USE');
  const published = expectResponse(await admin.write('POST', '/attributes/publications', { expectedVersion: saved.draftVersion }), 201);
  assert.equal(published.publishedVersion, saved.draftVersion);
  const actual = await currentValues();
  assert.deepEqual(actual, [
    { key: 'formato', variantId: milk.variants[0].id, valueKey: 'botella', label: 'Botella' },
    { key: 'marca', variantId: null, valueKey: 'campo-claro', label: 'Campo Claro' },
    { key: 'presentacion', variantId: milk.variants[0].id, valueKey: 'volumen-1000', label: '1 L' },
    { key: 'presentacion', variantId: milk.variants[1].id, valueKey: 'volumen-500', label: '500 mL' },
  ]);
  const hidden = expectResponse(await admin.write('PUT', '/attributes', {
    expectedVersion: saved.draftVersion, definitions: [{ ...brand, isVisible: false, isFilterable: false }, measure, packaging],
  }), 200);
  assert.deepEqual(await currentValues(), actual);
  expectResponse(await admin.write('POST', '/attributes/publications', { expectedVersion: hidden.draftVersion }), 201);
  assert.deepEqual(await currentValues(), actual.filter(item => item.key !== 'marca'));
  assert.equal((await outbox('catalog.attributes_changed')).length, 2);
  assert.equal((await administration(send, bruma).read('/attributes')).body.draftVersion, '0');
  await assert.rejects(source.transaction(manager => migration.down(manager.queryRunner)), /organization_rollback_would_lose_data/);
});

console.log('PASS Ecommerce collection drafts, idempotent publication, scoped attributes and published revisions');
