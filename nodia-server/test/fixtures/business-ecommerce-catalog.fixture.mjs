import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const sku = {
  regular: '1',
  freeOffer: '2',
  missingOffer: '3',
  foreign: '4',
  historical: '9007199254740993',
};

const productRows = source => source.query('SELECT * FROM products ORDER BY id');

export async function seedCatalogProducts(source, businessId, otherBusinessId) {
  await source.query(`
    CREATE TABLE products (
      id bigint PRIMARY KEY,
      business_id uuid NOT NULL REFERENCES businesses(id),
      name varchar(255) NOT NULL,
      code varchar(255),
      barcode varchar(255),
      alias varchar(255),
      measurement_unit varchar(16) NOT NULL DEFAULT 'unit',
      stock numeric NOT NULL DEFAULT 5,
      sale_price integer NOT NULL,
      offer_price integer,
      is_offer_enabled boolean NOT NULL DEFAULT false,
      cost_price integer NOT NULL DEFAULT 420,
      cost_price_tax integer NOT NULL DEFAULT 500,
      is_active boolean NOT NULL DEFAULT true,
      is_publish boolean NOT NULL DEFAULT true,
      track_stock boolean NOT NULL DEFAULT true,
      allow_zero_stock_sales boolean NOT NULL DEFAULT false,
      version integer NOT NULL DEFAULT 4,
      publication_version integer NOT NULL DEFAULT 7,
      UNIQUE (business_id,id)
    )
  `);
  await source.query(
    `INSERT INTO products
       (id,business_id,name,code,barcode,sale_price,is_offer_enabled,offer_price,is_publish)
     VALUES ($1,$6,'Leche Naranjo','leche-naranjo','000100',1490,false,NULL,true),
            ($2,$6,'Café Naranjo','cafe-naranjo',NULL,3990,true,0,true),
            ($3,$6,'Galletas Naranjo','galletas-naranjo',NULL,1290,true,NULL,true),
            ($4,$7,'Leche Bruma','leche-naranjo','000100',1790,false,NULL,true),
            ($5,$6,'SKU histórico',NULL,NULL,990,false,NULL,false)`,
    [sku.regular, sku.freeOffer, sku.missingOffer, sku.foreign, sku.historical, businessId, otherBusinessId],
  );
  return productRows(source);
}

function catalogRoutes(send, { businessId, id }, actor) {
  const base = '/ecommerce/stores/' + id;
  const listings = base + '/listings';
  const query = parameters => '?' + new URLSearchParams({ businessId, ...parameters }).toString();
  const write = (method, path, body, key = randomUUID()) =>
    send(method, path, actor, { ...body, businessId }, { 'Idempotency-Key': key });
  return {
    candidates: (parameters = {}) => send('GET', base + '/sku-candidates' + query(parameters), actor),
    list: (parameters = {}) => send('GET', listings + query(parameters), actor),
    read: listingId => send('GET', listings + '/' + listingId + query(), actor),
    create: (body, key) => write('POST', listings, body, key),
    update: (listingId, body, key) => write('PUT', listings + '/' + listingId, body, key),
    receipt: (key, operation) => send('GET', base + '/receipts/' + key + query({ operation }), actor),
  };
}

const simpleListing = (slug, title, productId) => ({
  slug,
  title,
  options: [],
  variants: [{ productId, values: [] }],
});

function threeOptionListing() {
  const options = [
    { optionRef: 'tamano', name: 'Tamaño', values: [{ valueRef: 'medio', label: 'Mediano' }, { valueRef: 'grande', label: 'Grande' }] },
    { optionRef: 'receta', name: 'Receta', values: [{ valueRef: 'tradicional', label: 'Tradicional' }] },
    { optionRef: 'envase', name: 'Envase', values: [{ valueRef: 'bolsa', label: 'Bolsa' }] },
  ];
  const values = size => [
    { optionRef: 'tamano', valueRef: size },
    { optionRef: 'receta', valueRef: 'tradicional' },
    { optionRef: 'envase', valueRef: 'bolsa' },
  ];
  return {
    slug: 'despensa-naranjo',
    title: 'Despensa Naranjo',
    summary: 'Borrador editorial',
    descriptionMarkdown: '**Productos de prueba**',
    seoTitle: 'Despensa de Naranjo',
    seoDescription: 'Surtido sintético para el catálogo privado',
    options,
    variants: [
      { productId: sku.freeOffer, values: values('medio'), weightGrams: 500, dimensionsMm: { length: 30, width: 40, height: 50 } },
      { productId: sku.missingOffer, values: values('grande') },
    ],
  };
}

function listingUpdate(listing, changes) {
  const {
    version, slug, title, summary, descriptionMarkdown, seoTitle, seoDescription, options, variants,
  } = listing;
  return {
    expectedVersion: version,
    slug, title, summary, descriptionMarkdown, seoTitle, seoDescription, options,
    variants: variants.map(({ id, productId, isActive, values, weightGrams, dimensionsMm }) => ({
      id, productId, isActive, values, weightGrams, dimensionsMm,
    })),
    ...changes,
  };
}

function assertSkuProjection(product, price, priceSource) {
  assert.deepEqual(product.price, price);
  assert.equal(product.priceSource, priceSource);
  for (const field of ['costPrice', 'costPriceTax', 'cost_price', 'cost_price_tax', 'stock']) {
    assert.equal(Object.hasOwn(product, field), false, 'SKU projection leaked ' + field);
  }
}

async function verifyVariantGraph(source, primary, expectResponse) {
  const draft = threeOptionListing();
  const listingsBefore = expectResponse(await primary.list(), 200).items;
  const [firstVariant, secondVariant] = draft.variants;
  expectResponse(await primary.create({
    ...draft,
    variants: [{ ...firstVariant, values: firstVariant.values.slice(0, 2) }, secondVariant],
  }), 400, 'INVALID_INPUT');
  expectResponse(await primary.create({
    ...draft,
    variants: [firstVariant, { ...secondVariant, values: firstVariant.values.toReversed() }],
  }), 409, 'VARIANT_COMBINATION_CONFLICT');
  assert.deepEqual(expectResponse(await primary.list(), 200).items, listingsBefore);

  const initial = expectResponse(await primary.create(draft), 201);
  assert.equal(initial.version, '1');
  assert.equal(initial.variantCount, 2);
  assert.equal(initial.seoTitle, draft.seoTitle);
  assertSkuProjection(initial.variants[0].product, { amountMinor: '0', currency: 'CLP' }, 'offer');
  assert.equal(initial.variants[0].product.publicationEligible, true);
  assert.deepEqual(initial.variants[0].dimensionsMm, { length: 30, width: 40, height: 50 });
  assertSkuProjection(initial.variants[1].product, null, null);
  assert.equal(initial.variants[1].product.publicationEligible, false);
  assert.ok(initial.variants[1].product.reasonCodes.includes('INVALID_OFFER_PRICE'));

  const proposed = listingUpdate(initial, {
    options: initial.options.toReversed().map((option, index) =>
      index === 2
        ? {
            ...option,
            name: 'Presentación',
            values: option.values.toReversed().map((value, valueIndex) =>
              valueIndex === 0 ? { ...value, label: 'Familiar' } : value),
          }
        : option),
  });
  const omittedValue = listingUpdate(initial, {
    variants: proposed.variants.map((variant, index) =>
      index === 0 ? { ...variant, values: variant.values.slice(1) } : variant),
  });
  expectResponse(await primary.update(initial.id, omittedValue), 400, 'INVALID_INPUT');
  const afterRejection = expectResponse(await primary.read(initial.id), 200);
  assert.equal(afterRejection.version, initial.version);
  assert.deepEqual(afterRejection.options, initial.options);

  const requestKey = randomUUID();
  const reordered = expectResponse(await primary.update(initial.id, proposed, requestKey), 200);
  assert.equal(reordered.version, '2');
  assert.deepEqual(reordered.options, proposed.options);
  assert.deepEqual(reordered.variants.map(({ id }) => id), initial.variants.map(({ id }) => id));
  assert.deepEqual(expectResponse(await primary.update(initial.id, proposed, requestKey), 200), reordered);
  assert.deepEqual(expectResponse(await primary.receipt(requestKey, 'update_listing'), 200).receipt.result, reordered);

  const competition = await Promise.all([
    primary.update(initial.id, listingUpdate(reordered, { title: 'Despensa Norte' })),
    primary.update(initial.id, listingUpdate(reordered, { title: 'Despensa Centro' })),
  ]);
  assert.deepEqual(competition.map(({ status }) => status).sort(), [200, 409]);
  const winner = expectResponse(competition.find(({ status }) => status === 200), 200);
  expectResponse(competition.find(({ status }) => status === 409), 409, 'VERSION_CONFLICT');
  const current = expectResponse(await primary.read(initial.id), 200);
  assert.equal(current.title, winner.title);
  assert.equal(current.version, '3');

  const optionId = initial.options[0].id;
  const replacement = listingUpdate(current, {
    options: current.options.map(option => option.id === optionId
      ? { ...option, values: [...option.values, { valueRef: 'pack', label: 'Pack' }] }
      : option),
  });
  const previous = replacement.variants[0];
  previous.values = previous.values.map(value => value.optionId === optionId
    ? { optionId, valueRef: 'pack' }
    : value);
  const changed = expectResponse(await primary.update(current.id, replacement), 200);
  assert.notEqual(changed.variants[0].id, previous.id);
  assert.equal(changed.variants[0].productId, previous.productId);
  assert.equal(changed.variants[1].id, current.variants[1].id);
  const [retired] = await source.query(
    'SELECT is_active, archived_at IS NOT NULL AS archived FROM ecommerce_variants WHERE id=$1',
    [previous.id],
  );
  assert.deepEqual(retired, { is_active: false, archived: true });
  const [historicalCombination] = await source.query(
    'SELECT count(*)::int AS values FROM ecommerce_variant_values WHERE variant_id=$1', [previous.id],
  );
  assert.equal(historicalCombination.values, 3);
}

async function verifyCatalogGrant(send, primary, store, expectResponse) {
  const path = '/ecommerce/stores/' + store.id + '/staff/4';
  const grant = (expectedVersion, capabilities) => send(
    'PUT', path, '1', { businessId: store.businessId, expectedVersion, capabilities },
    { 'Idempotency-Key': randomUUID() },
  );
  // verifyStaff previously installed the business-module assignment for the synthetic collaborator.
  const delegate = catalogRoutes(send, store, '4');
  const command = simpleListing('sku-historico', 'SKU histórico enlazado', sku.historical);
  // The full option capacity can exceed Express's default body limit in UTF-8.
  command.options = ['Tamaño', 'Receta', 'Envase'].map((name, ordinal) => ({
    optionRef: 'option-' + ordinal,
    name,
    values: Array.from({ length: 100 }, (_unused, index) => ({
      valueRef: 'value-' + index,
      label: '界'.repeat(116) + String(index).padStart(3, '0'),
    })),
  }));
  command.variants[0].values = command.options.map(({ optionRef, values }) => ({
    optionRef,
    valueRef: values[0].valueRef,
  }));
  assert.ok(Buffer.byteLength(JSON.stringify(command)) > 100 * 1024);
  const reader = expectResponse(await grant(store.version, ['store:read']), 200);
  expectResponse(await delegate.candidates(), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await delegate.list(), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await delegate.create(command), 403, 'STORE_CAPABILITY_REQUIRED');
  const writer = expectResponse(await grant(reader.store.version, ['store:read', 'catalog:write']), 200);
  assert.deepEqual(writer.staff.capabilities, ['store:read', 'catalog:write']);
  assert.equal(expectResponse(await delegate.candidates({ q: 'histórico' }), 200).items[0].id, sku.historical);

  const requestKey = randomUUID();
  const created = expectResponse(await delegate.create(command, requestKey), 201);
  assert.ok(created.variants[0].product.reasonCodes.includes('SKU_NOT_MARKED_FOR_PUBLICATION'));
  assert.deepEqual(created.options.map(({ values }) => values.length), [100, 100, 100]);
  assert.deepEqual(expectResponse(await delegate.create(command, requestKey), 201), created);
  const edit = listingUpdate(created, { title: 'SKU histórico revisado' });
  assert.ok(Buffer.byteLength(JSON.stringify(edit)) > 100 * 1024);
  const updated = expectResponse(await delegate.update(created.id, edit), 200);
  assert.equal(updated.version, '2');
  expectResponse(await delegate.create({
    ...command,
    slug: 'catalogo-fuera-del-limite',
    descriptionMarkdown: '🌿'.repeat(160000),
  }), 413, 'INPUT_TOO_LARGE');
  assert.deepEqual(expectResponse(await delegate.receipt(requestKey, 'create_listing'), 200).receipt.result, created);
  assert.equal(expectResponse(await primary.receipt(requestKey, 'create_listing'), 200).receipt, null);

  const downgrade = expectResponse(await grant(writer.store.version, ['store:read']), 200);
  expectResponse(await delegate.read(created.id), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await delegate.create(command, requestKey), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await delegate.receipt(requestKey, 'create_listing'), 403, 'STORE_CAPABILITY_REQUIRED');
  return expectResponse(await grant(downgrade.store.version, []), 200).store;
}

export async function verifyEcommerceCatalog({
  source, send, primaryStore, otherStore, otherBusinessId, rendererKey, expectResponse, originalProducts,
}) {
  const { businessId, id, canonicalHostname } = primaryStore;
  const other = expectResponse(await send('POST', '/ecommerce/stores', '2', {
    businessId: otherBusinessId, displayName: 'Casa Bruma', defaultLocale: 'es-CL', baseCurrency: 'CLP',
    timeZone: 'America/Santiago', templateKey: 'standard',
  }, { 'Idempotency-Key': randomUUID() }), 201).store;
  assert.equal(other.id, otherStore);
  const primary = catalogRoutes(send, primaryStore, '1');
  const secondary = catalogRoutes(send, other, '2');

  const publicProjection = {
    displayName: 'Almacén Naranjo publicado', locale: 'es-CL', currency: 'CLP',
    timeZone: 'America/Santiago', templateKey: 'standard', templateVersion: 1,
    theme: { background: '#fffdfa', accent: '#995312' },
    content: {
      home: { title: 'Almacén Naranjo', text: 'Bienvenida publicada.' },
      products: { title: 'Productos', text: '' },
      about: null,
    },
  };
  await source.query(
    'INSERT INTO ecommerce_storefront_publications (business_id,store_id,revision,projection) VALUES ($1,$2,1,$3)',
    [businessId, id, publicProjection],
  );
  const publicBootstrap = () => send('GET', '/ecommerce/storefront/bootstrap', null, undefined, {
    'X-Nodia-Storefront-Host': canonicalHostname,
    'X-Nodia-Storefront-Key': rendererKey,
  });
  const publishedBefore = expectResponse(await publicBootstrap(), 200);

  expectResponse(await catalogRoutes(send, primaryStore, null).list(), 401);
  expectResponse(await catalogRoutes(send, primaryStore, '2').candidates(), 404);
  assert.deepEqual(expectResponse(await primary.candidates({ q: 'Bruma' }), 200).items, []);
  const matches = expectResponse(await primary.candidates({ q: '000100' }), 200).items;
  assert.deepEqual(matches.map(product => product.id), [sku.regular]);
  assertSkuProjection(matches[0], { amountMinor: '1490', currency: 'CLP' }, 'regular');
  assert.equal(matches[0].linkedVariantId, null);
  const skuPage = expectResponse(await primary.candidates({ limit: '2' }), 200);
  assert.equal(skuPage.nextCursor, sku.freeOffer);
  const moreSkus = expectResponse(await primary.candidates({ limit: '2', cursor: skuPage.nextCursor }), 200);
  assert.deepEqual(
    [...skuPage.items, ...moreSkus.items].map(({ id }) => id),
    [sku.regular, sku.freeOffer, sku.missingOffer, sku.historical],
  );
  assert.equal(moreSkus.nextCursor, null);
  assert.deepEqual(expectResponse(await secondary.candidates({ q: 'leche-naranjo' }), 200).items.map(({ id }) => id), [sku.foreign]);
  assert.deepEqual(expectResponse(await primary.list(), 200), { items: [], nextCursor: null });

  const draft = simpleListing('leche', 'Leche Naranjo editorial', sku.regular);
  expectResponse(await primary.create({ ...draft, title: '\u2708\uFE0F'.repeat(81) }), 400);
  expectResponse(await primary.create({ ...draft, variants: [{ productId: sku.foreign, values: [] }] }), 404);
  assert.deepEqual(expectResponse(await primary.list(), 200).items, []);
  const requestKey = randomUUID();
  const created = expectResponse(await primary.create(draft, requestKey), 201);
  assert.equal(created.state, 'draft');
  assert.equal(created.variantCount, 1);
  assert.equal(created.requestKey, requestKey);
  assert.deepEqual(expectResponse(await primary.list({ q: 'leche-naranjo' }), 200).items.map(({ id }) => id), [created.id]);
  assert.deepEqual(created.variants[0].values, []);
  assertSkuProjection(created.variants[0].product, { amountMinor: '1490', currency: 'CLP' }, 'regular');
  const linked = expectResponse(await primary.candidates({ q: 'leche-naranjo' }), 200).items[0];
  assert.equal(linked.linkedVariantId, created.variants[0].id);
  await assert.rejects(source.query(
    'UPDATE products SET business_id=$1 WHERE id=$2',
    [otherBusinessId, sku.regular],
  ), { code: '23503', constraint: 'fk_ecommerce_variants_product' });
  await assert.rejects(source.query(
    `INSERT INTO ecommerce_variants
       (business_id,store_id,listing_id,product_id,combination_key,position,is_active)
     VALUES ($1,$2,$3,$4,repeat('c',64),99,false)`,
    [businessId, id, created.id, sku.foreign],
  ), { code: '23503' });

  expectResponse(await primary.create(simpleListing(draft.slug, 'Duplicado', sku.freeOffer)), 409, 'SLUG_CONFLICT');
  expectResponse(await primary.create({ ...draft, slug: 'leche-otra-ficha' }), 409, 'SKU_ALREADY_LINKED');
  const foreign = expectResponse(await secondary.create(simpleListing(draft.slug, 'Leche Bruma editorial', sku.foreign)), 201);
  assert.notEqual(foreign.id, created.id);
  expectResponse(await secondary.read(created.id), 404);
  assert.deepEqual(expectResponse(await secondary.list(), 200).items.map(({ id }) => id), [foreign.id]);

  await verifyVariantGraph(source, primary, expectResponse);
  const store = await verifyCatalogGrant(send, primary, primaryStore, expectResponse);
  const firstPage = expectResponse(await primary.list({ limit: '2' }), 200);
  assert.equal(firstPage.items.length, 2);
  assert.ok(firstPage.nextCursor);
  const secondPage = expectResponse(await primary.list({ limit: '2', cursor: firstPage.nextCursor }), 200);
  assert.equal(secondPage.nextCursor, null);
  assert.equal(secondPage.items.length, 1);
  assert.equal(new Set([...firstPage.items, ...secondPage.items].map(({ id }) => id)).size, 3);
  assert.deepEqual(expectResponse(await primary.list({ status: 'archived' }), 200).items, []);
  assert.deepEqual(expectResponse(await publicBootstrap(), 200), publishedBefore);
  assert.deepEqual(await productRows(source), originalProducts);
  return store;
}
