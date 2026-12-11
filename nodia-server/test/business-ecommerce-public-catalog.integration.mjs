import assert from 'node:assert/strict';
import {
  expectResponse, publishFixtureListing, seedPublicCatalog, simpleListing, withPublicCatalogLab,
} from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

function listingInput(current, changes) {
  const { summary, descriptionMarkdown, seoTitle, seoDescription, options, variants } = current;
  return {
    expectedVersion: current.version, title: current.title, slug: current.slug, summary, descriptionMarkdown,
    seoTitle, seoDescription, options,
    variants: variants.map(({ id, productId, values, isActive, weightGrams, dimensionsMm }) =>
      ({ id, productId, values, isActive, weightGrams, dimensionsMm })),
    ...changes,
  };
}

const query = parameters => '?' + new URLSearchParams(parameters);

async function searchPagination(lab) {
  const { source, naranjo, bruma, reader, worker } = lab;
  await source.query(`
    INSERT INTO products(id,business_id,name,code,sale_price)
    SELECT 1000+n,$1,'Café tostado','cafe-local-'||n,4290 FROM generate_series(1,25) AS series(n)
  `, [naranjo.businessId]);
  for (let number = 1; number <= 25; number++) {
    const input = simpleListing('cafe-local-' + number, 'Café tostado', String(1000 + number));
    await publishFixtureListing(naranjo, worker, input);
  }
  const first = expectResponse(await reader(naranjo, '/listings?page=1'), 200);
  const second = expectResponse(await reader(naranjo, '/listings?page=2'), 200);
  assert.equal(first.items.length, 24);
  assert.equal(first.hasNext, true);
  assert.equal(second.page, 2);
  assert.equal(second.items.length, 3);
  assert.equal(second.hasNext, false);
  assert.equal(new Set([...first.items, ...second.items].map(item => item.id)).size, 27);
  expectResponse(await reader(naranjo, '/listings?page=3'), 404, 'CATALOG_PAGE_NOT_FOUND');
  expectResponse(await reader(bruma, '/listings?page=2'), 404, 'CATALOG_PAGE_NOT_FOUND');

  const filters = { q: '   CAFE   ', sort: 'relevance', limit: '2' };
  const page = expectResponse(await reader(naranjo, '/listings' + query(filters)), 200);
  assert.equal(page.items.length, 2);
  assert.ok(page.items.every(item => item.title === 'Café tostado'));
  assert.ok(page.nextCursor);
  const nextFilter = query({ ...filters, cursor: page.nextCursor });
  const next = expectResponse(await reader(naranjo, '/listings' + nextFilter), 200);
  assert.ok(next.items.every(item => !page.items.some(firstItem => firstItem.id === item.id)));
  expectResponse(await reader(bruma, '/listings' + nextFilter), 400, 'INVALID_CURSOR');
  expectResponse(await reader(naranjo, '/listings' + query({ ...filters, q: 'Té', cursor: page.nextCursor })), 400, 'INVALID_CURSOR');
  const brumaSearch = expectResponse(await reader(bruma, '/listings?q=cojin'), 200);
  assert.deepEqual(brumaSearch.items.map(item => item.slug), ['cojin']);
  assert.deepEqual(expectResponse(await reader(bruma, '/listings?q=CAFE'), 200).items, []);
  const newest = expectResponse(await reader(naranjo, '/listings?sort=newest&limit=1'), 200);
  assert.equal(newest.items[0].slug, 'cafe-local-25');
  const nextNewest = expectResponse(await reader(naranjo,
    '/listings' + query({ sort: 'newest', limit: '1', cursor: newest.nextCursor })), 200);
  assert.equal(nextNewest.items[0].slug, 'cafe-local-24');
  return { page, nextFilter };
}

await withPublicCatalogLab(async lab => {
  const { source, reader, acknowledge, naranjo, bruma } = lab;
  expectResponse(await reader(naranjo, '/listings?page=1', '0'.repeat(64)), 403, 'STOREFRONT_ACCESS_DENIED');
  expectResponse(await reader({ host: 'inexistente.ecommerce.test' }, '/listings?page=1'), 404, 'STORE_NOT_FOUND');
  assert.deepEqual(expectResponse(await reader(naranjo, '/listings?page=1'), 200).items, []);
  for (const suffix of ['/listings?page=1&limit=2', '/listings?q=x', '/listings?limit=49', '/listings?page=1&page=2',
    '/listings?locale=es', '/listings' + query({ q: 'p'.repeat(121) })]) {
    expectResponse(await reader(naranjo, suffix), 400, 'INVALID_CATALOG_FILTER');
  }
  const { milk, bebidas } = await seedPublicCatalog(lab);
  const sameSlug = await Promise.all([reader(naranjo, '/listings/destacado'), reader(bruma, '/listings/destacado')]);
  assert.deepEqual(sameSlug.map(res => expectResponse(res, 200).title), ['Té negro en bolsitas', 'Bandeja de madera']);
  expectResponse(await reader(naranjo, '/listings/cojin'), 404, 'LISTING_NOT_FOUND');
  expectResponse(await reader(bruma, '/categories/bebidas'), 404, 'CATEGORY_NOT_FOUND');
  const initial = expectResponse(await reader(naranjo, '/listings/leche'), 200);
  assert.equal(initial.title, 'Leche entera');
  assert.equal(initial.variants.length, 2);
  assert.equal(initial.images[0].altText, 'Portada de prueba de Almacén Naranjo');
  assert.ok(!JSON.stringify(initial).match(/businessId|productId|cost_price|objectKey/));
  const milkFromCategory = expectResponse(await reader(naranjo, '/listings?page=1&category=bebidas'), 200);
  assert.equal(milkFromCategory.items.length, 1, 'A product with two category members appears once');
  assert.deepEqual(milkFromCategory.items[0].priceFrom, { amountMinor: '890', currency: 'CLP' });
  expectResponse(await reader(naranjo, initial.images[0].path), 200);
  expectResponse(await reader(bruma, initial.images[0].path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');

  const { page, nextFilter } = await searchPagination(lab);
  const beforePricing = expectResponse(await reader(naranjo, '/catalog/cache'), 200);
  const beforeBruma = expectResponse(await reader(bruma, '/catalog/cache'), 200);
  await source.transaction(async manager => {
    await manager.query('UPDATE products SET is_offer_enabled=true,offer_price=0,stock=0 WHERE id=2');
    await manager.query('UPDATE products SET sale_price=1520 WHERE id=1');
  });
  const priceDelta = expectResponse(await reader(naranjo, '/catalog/cache?since=' + beforePricing.catalogRevision), 200);
  assert.equal(BigInt(priceDelta.catalogRevision) - BigInt(beforePricing.catalogRevision), 1n);
  assert.equal(priceDelta.changes.length, 1);
  assert.equal(priceDelta.changes[0].kind, 'catalog.product_visibility_or_price_changed');
  assert.deepEqual(priceDelta.changes[0].listingSlugs, ['leche']);
  assert.equal(expectResponse(await reader(bruma, '/catalog/cache'), 200).catalogRevision, beforeBruma.catalogRevision);
  assert.equal((await acknowledge(naranjo, priceDelta.catalogRevision, '0'.repeat(64))).status, 403);
  assert.equal((await acknowledge(naranjo, String(BigInt(priceDelta.catalogRevision) + 1n))).status, 409);
  for (let times = 0; times < 2; times++) assert.equal((await acknowledge(naranjo, priceDelta.catalogRevision)).status, 204);
  assert.equal((await source.query(`SELECT count(*)::int AS count FROM ecommerce_outbox
    WHERE business_id=$1 AND revision<=$2 AND processed_at IS NULL`, [naranjo.businessId, priceDelta.catalogRevision]))[0].count, 0);
  assert.ok(priceDelta.catalogRevision !== page.catalogRevision);
  expectResponse(await reader(naranjo, '/listings' + nextFilter), 409, 'CATALOG_CHANGED');
  const visiblePricing = expectResponse(await reader(naranjo, '/listings/leche'), 200);
  assert.deepEqual(visiblePricing.variants.map(variant => [variant.price.amountMinor, variant.availability]),
    [['1520', 'in_stock'], ['0', 'out_of_stock']]);
  await source.query('UPDATE products SET offer_price=NULL WHERE id=2');
  const hiddenOffer = expectResponse(await reader(naranjo, '/listings/leche'), 200);
  assert.equal(hiddenOffer.variants.length, 1);
  assert.deepEqual(hiddenOffer.options[0].values.map(value => value.label), ['1 L']);
  await source.query('UPDATE products SET stock=0.25 WHERE id=1');
  assert.equal(expectResponse(await reader(naranjo, '/listings/leche'), 200).variants[0].availability, 'in_stock');
  await source.query('UPDATE products SET is_publish=false WHERE id=1');
  expectResponse(await reader(naranjo, '/listings/leche'), 404, 'LISTING_NOT_FOUND');
  expectResponse(await reader(naranjo, initial.images[0].path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  await source.query('UPDATE products SET is_publish=true WHERE id=1');

  const categoryVersion = expectResponse(await naranjo.admin.editCategory(bebidas.id, {
    name: 'Lácteos', slug: 'lacteos', expectedVersion: bebidas.version,
  }), 200).category;
  assert.equal(categoryVersion.slug, 'lacteos');
  assert.deepEqual(expectResponse(await reader(naranjo, '/categories/bebidas'), 308), { redirectSlug: 'lacteos' });
  assert.equal(expectResponse(await reader(naranjo, '/listings?page=1&category=lacteos'), 200).items.length, 1);
  expectResponse(await naranjo.admin.addCategory('Otro dueño de URL', 'bebidas'), 409, 'SLUG_CONFLICT');

  const draft = expectResponse(await naranjo.admin.readListing(milk.id), 200);
  const edit = expectResponse(await naranjo.admin.editListing(milk.id, listingInput(draft, {
    slug: 'leche-entera', title: 'Leche entera de Naranjo',
  })), 200);
  assert.equal(expectResponse(await reader(naranjo, '/listings/leche'), 200).title, initial.title);
  const secondPublication = expectResponse(await naranjo.admin.publish(milk.id, edit.version), 201);
  assert.deepEqual(expectResponse(await reader(naranjo, '/listings/leche'), 308), { redirectSlug: 'leche-entera' });
  const urls = expectResponse(await reader(naranjo, '/catalog/urls'), 200).items.map(item => item.path);
  assert.ok(urls.includes('/categorias/lacteos') && urls.includes('/productos/leche-entera'));
  assert.ok(!urls.includes('/categorias/bebidas') && !urls.includes('/productos/leche') && !urls.includes('/productos/cojin'));
  await source.query("UPDATE ecommerce_stores SET base_currency='USD', default_locale='en-US' WHERE id=$1", [naranjo.storeId]);
  const changedSettings = expectResponse(await reader(naranjo, '/catalog/cache'), 200);
  assert.deepEqual([changedSettings.currency, changedSettings.locale], ['USD', 'en-US']);
  assert.deepEqual(expectResponse(await reader(naranjo, '/listings?page=1'), 200).items, []);
  await source.query("UPDATE ecommerce_stores SET base_currency='CLP', default_locale='es-CL' WHERE id=$1", [naranjo.storeId]);
  expectResponse(await naranjo.admin.publish(milk.id, secondPublication.listingVersion, 'withdraw'), 200);
  expectResponse(await reader(naranjo, '/listings/leche-entera'), 404, 'LISTING_NOT_FOUND');
  expectResponse(await reader(naranjo, '/listings/leche'), 404, 'LISTING_NOT_FOUND');
  expectResponse(await reader(bruma, '/listings/cojin'), 200);

  const beforeRebuild = expectResponse(await reader(naranjo, '/catalog/cache'), 200).catalogRevision;
  const reindex = revisionKey => source.query('SELECT ecommerce_rebuild_public_catalog($1,$2,$3)::text AS revision',
    [naranjo.businessId, naranjo.storeId, revisionKey]);
  const rebuildKey = '69dcd429-b190-42c9-9dce-65fbd9c84615';
  const rebuilt = await reindex(rebuildKey);
  assert.equal(BigInt(rebuilt[0].revision) - BigInt(beforeRebuild), 1n);
  assert.deepEqual(await reindex(rebuildKey), rebuilt);
  const rebuildDelta = expectResponse(await reader(naranjo, '/catalog/cache?since=' + beforeRebuild), 200);
  assert.deepEqual(rebuildDelta.changes.map(event => event.kind), ['catalog.rebuilt']);
  expectResponse(await reader(naranjo, '/listings/leche-entera'), 404, 'LISTING_NOT_FOUND');
  expectResponse(await reader(naranjo, '/listings/destacado'), 200);

  const alias = { host: 'alias.ecommerce.test' };
  await source.query(`INSERT INTO ecommerce_store_domains(business_id,store_id,hostname,state,is_canonical)
    VALUES($1,$2,$3,'active',false)`, [naranjo.businessId, naranjo.storeId, alias.host]);
  assert.deepEqual(expectResponse(await reader(alias, '/catalog/cache'), 308), { canonicalHost: naranjo.host });
  await source.query(`UPDATE ecommerce_store_domains SET state='revoked',is_canonical=false,revoked_at=clock_timestamp()
    WHERE hostname=$1`, [naranjo.host]);
  expectResponse(await reader(naranjo, '/catalog/cache?since=' + priceDelta.catalogRevision), 404, 'STORE_NOT_FOUND');
  expectResponse(await reader(bruma, '/catalog/cache'), 200);
});

console.log('EC-F1-05: public listings, categories, search, revisions, aliases and storage on compiled Nest/PostgreSQL 16.');
