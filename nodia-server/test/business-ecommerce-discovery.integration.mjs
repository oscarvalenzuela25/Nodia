import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  expectResponse, publishFixtureListing, seedPublicCatalog, simpleListing, withPublicCatalogLab,
} from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const migration = '1794400000000-CreateEcommerceCatalogOrganization';
const collectionSlug = 'para-la-once';
const publicCollection = '/collections/' + collectionSlug;
const publicListing = '/listings?discovery=1';
const collectionListing = publicListing + '&collection=' + collectionSlug;
const slugs = ({ items }) => items.map(item => item.slug);
const requestKey = () => ({ 'Idempotency-Key': randomUUID() });

function organization(send, scope) {
  const path = '/ecommerce/stores/' + scope.storeId;
  return {
    read: async suffix => expectResponse(await send('GET', path + suffix + '?businessId=' + scope.businessId, scope.actor), 200),
    mutate: async (method, suffix, body, status) => expectResponse(await send(
      method, path + suffix, scope.actor, { businessId: scope.businessId, ...body }, requestKey(),
    ), status),
  };
}

function definition(key, label, type, scope, terms = []) {
  return {
    id: randomUUID(), key, label, type, scope, isVisible: true, isFilterable: true,
    terms: terms.map(([key, label]) => ({ id: randomUUID(), key, label })),
  };
}

async function assignAttributes(admin, id, values, mappings = []) {
  const route = '/listings/' + id + '/attributes';
  const draft = await admin.read(route);
  await admin.mutate('PUT', route, { expectedVersion: draft.draftVersion, values, mappings }, 200);
}

function termValue(def, term, variantId = null) {
  return { definitionId: def.id, variantId, termId: def.terms[term].id };
}

function quantityValue(def, amount, unit, variantId = null) {
  return { definitionId: def.id, variantId, amount, unit };
}

async function collectionRound(admin, { memberIds, slug = collectionSlug, title }) {
  const draft = await admin.mutate('POST', '/collections', { title, slug, description: 'Selección editorial', memberIds }, 201);
  assert.equal(draft.state, 'draft');
  return admin.mutate('POST', '/collections/' + draft.id + '/publications',
    { action: 'publish', expectedVersion: draft.version }, 201);
}

function filterCount(page, key, value) {
  return page.facets.find(facet => facet.key === key)?.options.find(option => option.value === value)?.count;
}

await withPublicCatalogLab(async lab => {
  const { source, send, reader, naranjo, bruma, worker } = lab;
  const naranjoAdmin = organization(send, naranjo);
  const brumaAdmin = organization(send, bruma);
  const get = async (scope, path, status = 200, code) =>
    expectResponse(await reader(scope, path, undefined, '2'), status, code);
  const { milk, cushion, bebidas } = await seedPublicCatalog(lab);
  const milkDetail = await get(naranjo, '/listings/leche');
  const tea = await get(naranjo, '/listings/destacado');
  const [litre, half] = milkDetail.variants;
  await source.query("INSERT INTO products (id,business_id,name,code,sale_price) VALUES (21,$1,'Pan de molde','pan',1490)",
    [naranjo.businessId]);
  const bread = await publishFixtureListing(naranjo, worker, simpleListing('pan', 'Pan de molde', '21'));

  const brand = definition('marca', 'Marca', 'term', 'listing', [['campo-claro', 'Campo Claro'], ['horno-sur', 'Horno Sur']]);
  const presentation = definition('presentacion', 'Presentación', 'quantity', 'variant');
  const packageType = definition('envase', 'Envase', 'term', 'variant', [['botella', 'Botella'], ['caja', 'Caja']]);
  const mass = definition('masa', 'Masa del envase', 'quantity', 'listing');
  const edition = definition('edicion', 'Edición', 'term', 'listing', [['volumen-1250', '1.25 L']]);
  await naranjoAdmin.mutate('PUT', '/attributes', {
    expectedVersion: '0', definitions: [brand, presentation, packageType, mass, edition],
  }, 200);
  const [packaging] = milkDetail.options;
  await assignAttributes(naranjoAdmin, milk.id, [
    termValue(brand, 0), quantityValue(presentation, '1', 'L', litre.variantId),
    quantityValue(presentation, '500', 'mL', half.variantId),
    quantityValue(mass, '1', 'kg'),
  ], [{ definitionId: packageType.id, optionId: packaging.id,
    terms: packaging.values.map((value, index) => ({ valueId: value.id, termId: packageType.terms[index].id })) }]);
  await assignAttributes(naranjoAdmin, tea.id, [
    termValue(brand, 0), quantityValue(mass, '1000', 'g'), termValue(edition, 0),
    quantityValue(presentation, '1.25', 'L', tea.variants[0].variantId),
  ]);
  await assignAttributes(naranjoAdmin, bread.id, [termValue(brand, 1)]);
  assert.deepEqual((await get(naranjo, '/listings/leche?discovery=1')).attributes, [], 'Draft attributes remain private');
  const draftAttributes = await naranjoAdmin.read('/attributes');
  await naranjoAdmin.mutate('POST', '/attributes/publications', { expectedVersion: draftAttributes.draftVersion }, 201);

  const order = [bread.id, tea.id, milk.id];
  const collection = await collectionRound(naranjoAdmin, { memberIds: order, title: 'Para la once' });
  await collectionRound(brumaAdmin, { memberIds: [cushion.id], title: 'Textiles de otoño' });
  await collectionRound(naranjoAdmin, { memberIds: [milk.id], slug: 'solo-leche', title: 'Sólo leche' });
  assert.equal((await get(bruma, publicCollection)).title, 'Textiles de otoño');
  await get(bruma, collectionListing + '&f.marca=campo-claro', 400, 'INVALID_CATALOG_FILTER');
  assert.deepEqual(slugs(await get(naranjo, collectionListing + '&page=1')), ['pan', 'destacado', 'leche']);
  assert.equal((await get(naranjo, publicCollection)).title, 'Para la once');
  assert.ok((await get(naranjo, '/catalog/urls?discovery=1')).items.some(item => item.path === '/colecciones/' + collectionSlug));
  assert.ok(!(await get(naranjo, '/catalog/urls')).items.some(item => item.path.startsWith('/colecciones/')));

  const base = await get(naranjo, collectionListing);
  assert.equal(base.total, 3);
  assert.equal(filterCount(base, 'marca', 'campo-claro'), 2);
  assert.equal(filterCount(base, 'masa', 'masa-1000'), 2);
  for (const [locale, localized] of [['es-CL', '1,25 L'], ['en-US', '1.25 L']]) {
    await source.query('UPDATE ecommerce_stores SET default_locale=$1 WHERE id=$2', [locale, naranjo.storeId]);
    const localizedCatalog = await get(naranjo, collectionListing + '&f.presentacion=volumen-1250');
    assert.deepEqual(slugs(localizedCatalog), ['destacado']);
    const localizedOption = localizedCatalog.facets.find(facet => facet.key === 'presentacion')
      .options.find(option => option.value === 'volumen-1250');
    assert.equal(localizedOption.label, localized);
    const termOption = localizedCatalog.facets.find(facet => facet.key === 'edicion').options[0];
    assert.deepEqual(termOption, { value: 'volumen-1250', label: '1.25 L', count: 1 });
    const localizedDetail = await get(naranjo, '/listings/destacado?discovery=1');
    assert.equal(localizedDetail.variants[0].attributes.find(attribute => attribute.key === 'presentacion').value, localized);
    assert.equal(localizedDetail.attributes.find(attribute => attribute.key === 'edicion').value, '1.25 L');
  }
  await source.query("UPDATE ecommerce_stores SET default_locale='es-CL' WHERE id=$1", [naranjo.storeId]);
  const filters = '&f.marca=horno-sur&f.marca=campo-claro&f.marca=campo-claro&f.presentacion=volumen-1000';
  const one = await get(naranjo, collectionListing + filters);
  assert.equal(one.total, 1);
  assert.equal(one.items[0].variantId, litre.variantId);
  assert.deepEqual(one.items[0].priceFrom, litre.price);
  assert.equal(filterCount(one, 'marca', 'horno-sur'), 0);
  const both = await get(naranjo, collectionListing + '&f.presentacion=volumen-500&f.presentacion=volumen-1000');
  assert.deepEqual(slugs(both), ['leche']);
  assert.equal(both.items[0].variantId, undefined);
  assert.equal(both.items[0].hasPriceRange, true);
  assert.equal(filterCount(both, 'presentacion', 'volumen-500'), 1);
  assert.equal(filterCount(both, 'presentacion', 'volumen-1000'), 1);
  const none = await get(naranjo, collectionListing + '&f.presentacion=volumen-1000&f.envase=caja');
  assert.equal(none.total, 0, 'Both variant conditions must belong to one published SKU');
  assert.deepEqual(none.items, []);
  assert.equal(filterCount(none, 'envase', 'caja'), 0);
  assert.equal(filterCount(none, 'envase', 'botella'), 1);
  const outside = await get(naranjo, publicListing + '&collection=solo-leche&f.marca=horno-sur');
  assert.equal(outside.total, 0);
  assert.equal(filterCount(outside, 'marca', 'horno-sur'), 0, 'A selected value stays removable outside the base scope');
  await get(naranjo, collectionListing + '&f.marca=inexistente', 400, 'INVALID_CATALOG_FILTER');

  const detail = await get(naranjo, '/listings/leche?discovery=1');
  assert.ok(detail.attributes.some(attribute => attribute.key === 'marca' && attribute.value === 'Campo Claro'));
  assert.ok(detail.variants[0].attributes.some(attribute => attribute.key === 'presentacion' && attribute.value === '1 L'));
  assert.ok(detail.variants[0].attributes.some(attribute => attribute.key === 'envase' && attribute.value === 'Botella'));
  const litreCategory = expectResponse(await naranjo.admin.addCategory('Un litro', 'un-litro'), 201).category;
  const assign = '/ecommerce/businesses/' + naranjo.businessId + '/products/1/category-assignment';
  const before = expectResponse(await send('GET', assign, naranjo.actor), 200);
  expectResponse(await send('PUT', assign, naranjo.actor, {
    storeId: naranjo.storeId, expectedVersion: before.version, categoryIds: [bebidas.id, litreCategory.id],
  }, requestKey()), 200);
  assert.equal((await get(naranjo, publicListing + '&category=un-litro&f.presentacion=volumen-500')).total, 0);
  assert.deepEqual(slugs(await get(naranjo, publicListing + '&category=un-litro&f.presentacion=volumen-1000')), ['leche']);

  const first = await get(naranjo, collectionListing + '&limit=1');
  assert.equal(first.items[0].slug, 'pan');
  const seek = collectionListing + '&limit=1&cursor=' + first.nextCursor;
  assert.equal((await get(naranjo, seek)).items[0].slug, 'destacado');
  await get(bruma, seek, 400, 'INVALID_CURSOR');
  const reordered = await naranjoAdmin.mutate('PUT', '/collections/' + collection.id, {
    title: collection.title, slug: collection.slug, description: collection.description,
    memberIds: [...order].reverse(), expectedVersion: collection.version,
  }, 200);
  assert.deepEqual(slugs(await get(naranjo, collectionListing)), ['pan', 'destacado', 'leche']);
  const published = await naranjoAdmin.mutate('POST', '/collections/' + collection.id + '/publications',
    { action: 'publish', expectedVersion: reordered.version }, 201);
  await get(naranjo, seek, 409, 'CATALOG_CHANGED');
  const changes = await get(naranjo, '/catalog/cache?since=' + first.catalogRevision);
  assert.equal(changes.changes.at(-1).kind, 'catalog.collection_changed');
  assert.deepEqual(slugs(await get(naranjo, collectionListing)), ['leche', 'destacado', 'pan']);

  await source.query('UPDATE products SET is_publish=false WHERE business_id=$1 AND id IN (1,2,7,21)', [naranjo.businessId]);
  assert.equal((await get(naranjo, publicCollection)).hasListings, false);
  assert.deepEqual(slugs(await get(naranjo, collectionListing)), []);
  assert.deepEqual(slugs(await get(naranjo, '/collections')), []);
  assert.ok(!(await get(naranjo, '/catalog/urls?discovery=1')).items.some(item => item.path.startsWith('/colecciones/')));
  assert.deepEqual(slugs(await get(bruma, '/collections')), [collectionSlug]);
  await source.query('UPDATE products SET is_publish=true WHERE business_id=$1 AND id IN (1,2,7,21)', [naranjo.businessId]);
  assert.deepEqual(slugs(await get(naranjo, collectionListing)), ['leche', 'destacado', 'pan']);
  const renamed = await naranjoAdmin.mutate('PUT', '/collections/' + collection.id, {
    title: collection.title, slug: 'seleccion-de-once', description: collection.description,
    memberIds: [...order].reverse(), expectedVersion: published.version,
  }, 200);
  const next = await naranjoAdmin.mutate('POST', '/collections/' + collection.id + '/publications',
    { action: 'publish', expectedVersion: renamed.version }, 201);
  assert.deepEqual(await get(naranjo, publicCollection, 308), { redirectSlug: 'seleccion-de-once' });
  await naranjoAdmin.mutate('POST', '/collections/' + collection.id + '/publications',
    { action: 'archive', expectedVersion: next.version }, 201);
  await get(naranjo, publicCollection, 404, 'COLLECTION_NOT_FOUND');
  await get(naranjo, '/collections/seleccion-de-once', 404, 'COLLECTION_NOT_FOUND');
}, { extraMigrations: [migration] });

console.log('EC-F2: collections, isolation, normalized facets and same-SKU selection on Nest/PostgreSQL 16.');
