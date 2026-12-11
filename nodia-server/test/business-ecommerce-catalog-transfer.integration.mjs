import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { businessAccessTestSession } from './fixtures/business-access.fixture.mjs';
import { withCatalogTransferLab } from './fixtures/business-ecommerce-catalog-transfer.fixture.mjs';
import { expectResponse } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';

const format = 'nodia_catalog_v1';
const shopify = 'shopify_products_v1';
const baseNodiaHeader = ['listing_key', 'variant_key', 'slug', 'title', 'operation', 'currency', 'product_id', 'sku_code'];

function csv(columns, rows) {
  return [columns, ...rows].map(cells => {
    assert.equal(cells.length, columns.length);
    return cells.map(value => /[,"\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value).join(',');
  }).join('\n');
}

const currentShopify = csv(
  ['URL handle', 'Title', 'Description', 'SKU', 'Option1 name', 'Option1 value', 'Price', 'Cost per item',
    'Barcode', 'Inventory quantity', 'Product image URL', 'Charge tax', 'Currency'],
  [
    ['surtido', '=1+1 Despensa', '<p>Importación <b>editorial</b></p>', 'leche-naranjo', 'Envase', 'Botella',
      '15500', '510', '000001', '40', 'https://shopify.example.invalid/botella.jpg', 'TRUE', 'CLP'],
    ['surtido', '', '', 'cafe-naranjo', 'Envase', 'Bolsa', '11111', '711', '000002', '50', '', 'TRUE', ''],
    ['surtido', '', '', '', '', '', '', '', '', '', 'https://shopify.example.invalid/portada.jpg', '', ''],
    ['galletas', 'Galletas', '', 'galletas-naranjo', 'Default Title', 'Default Title', '777', '221', '', '100', '', 'TRUE', 'CLP'],
    ['pan', 'Pan de molde', '', 'NUEVO', '', '', '900.00', '459.00', '00000008', '102', '', 'TRUE', 'CLP'],
    ['limon', 'Limones', '', 'LIMON', '', '', '900.00', '450.00', '00000009', '', '', 'TRUE', ''],
    ['mate', 'Mate', '', 'MATE', '', '', '900.00', '450.00', '00000010', '', '', 'TRUE', 'USD'],
    ['duplicado', 'Código ambiguo', '', 'DUPLICADO', '', '', '', '', '', '', '', '', 'CLP'],
  ],
);

const legacyShopify = csv(
  ['Handle', 'Title', 'Body (HTML)', 'Variant SKU', 'Option1 Name', 'Option1 Value', 'Variant Price', 'Image Src'],
  [
    ['cestas', 'Cestas de madera', '<p>Dos tonos</p>', 'CESTA-A', 'Color', 'Arena', '1234.00', ''],
    ['cestas', '', '', 'CESTA-O', 'Color', 'Oliva', '4321.00', ''],
  ],
);

const snapshotProducts = ({ source }, scope) => source.query(
  'SELECT id::text,code,sale_price,offer_price,cost_price,cost_price_tax,stock::text,version '
  + 'FROM products WHERE business_id=$1 ORDER BY id', [scope.businessId],
);
const listingCount = async ({ source }, scope) => (
  await source.query('SELECT count(*)::int AS count FROM ecommerce_listings WHERE store_id=$1', [scope.storeId])
)[0].count;

function confirmInput(review, selectedGroupKeys) {
  return { expectedVersion: review.reviewVersion, reviewDigest: review.reviewDigest, selectedGroupKeys };
}

async function review(worker, scope, id) {
  await worker.runBatch();
  const current = expectResponse(await scope.detail(id), 200);
  assert.equal(current.state, 'review', JSON.stringify(current));
  assert.match(current.reviewDigest, /^[0-9a-f]{64}$/);
  return current;
}

async function apply(worker, scope, id, input, key, actor) {
  const accepted = expectResponse(await scope.confirm(id, input, key, actor), 202);
  assert.equal(accepted.state, 'applying');
  assert.ok(accepted.confirmationId);
  await worker.runBatch();
  const current = expectResponse(await scope.detail(id), 200);
  assert.equal(current.state, 'completed', JSON.stringify(current));
  return { accepted, current, groups: expectResponse(await scope.groups(id), 200).items };
}

async function verifyCurrentShopify(lab) {
  const { naranjo, bruma, worker, storage, source, send } = lab;
  const productsBefore = await snapshotProducts(lab, naranjo);
  const importKey = randomUUID();
  const input = { format: shopify, text: currentShopify, sourceAccountKey: 'shop-naranjo', key: importKey };
  expectResponse(await naranjo.upload({ format: shopify, text: currentShopify }), 400, 'IMPORT_SOURCE_REQUIRED');

  storage.loseNextPutResponse();
  expectResponse(await naranjo.upload(input), 503, 'IMPORT_STORAGE_UNAVAILABLE');
  const initial = expectResponse(await naranjo.upload(input), 202);
  assert.equal(initial.state, 'validating');
  assert.equal(initial.reviewVersion, '1');
  assert.deepEqual(expectResponse(await naranjo.upload(input), 202), initial);
  expectResponse(await naranjo.upload({ ...input, text: currentShopify + '\n' }), 409, 'IDEMPOTENCY_KEY_REUSED');

  const ready = await review(worker, naranjo, initial.id);
  assert.equal(ready.sourceSha256, createHash('sha256').update(currentShopify).digest('hex'));
  assert.equal(expectResponse(await naranjo.recent(), 200).items.length, 1);
  assert.equal(await listingCount(lab, naranjo), 0);
  assert.deepEqual(await snapshotProducts(lab, naranjo), productsBefore);
  assert.equal(ready.totals.validGroups, 2);
  assert.equal(ready.totals.invalidGroups, 4);

  const first = expectResponse(await naranjo.groups(initial.id, { limit: 1 }), 200);
  assert.equal(first.items.length, 1);
  assert.equal(first.nextCursor, first.items[0].key);
  const remaining = expectResponse(await naranjo.groups(initial.id, { cursor: first.nextCursor }), 200).items;
  assert.equal(remaining.length, 5);
  assert.ok(remaining.every(group => group.key !== first.nextCursor));
  const assortment = remaining.find(group => group.key === 'surtido');
  assert.deepEqual(assortment.skus.map(({ skuCode, options }) => ({ skuCode, options })), [
    { skuCode: 'leche-naranjo', options: [{ name: 'Envase', value: 'Botella' }] },
    { skuCode: 'cafe-naranjo', options: [{ name: 'Envase', value: 'Bolsa' }] },
  ]);
  const invalid = expectResponse(await naranjo.groups(initial.id, { state: 'error' }), 200).items;
  assert.deepEqual(invalid.map(group => group.key), ['duplicado', 'limon', 'mate', 'pan']);
  assert.ok(invalid[0].issues.some(issue => issue.code === 'SKU_AMBIGUOUS'));
  assert.ok(invalid[2].issues.some(issue => issue.code === 'CURRENCY_MISMATCH'));
  assert.ok(invalid[3].issues.some(issue => issue.code === 'SKU_NOT_FOUND'));

  expectResponse(await bruma.detail(initial.id), 404);
  expectResponse(await send(
    'GET', '/ecommerce/stores/' + naranjo.storeId + '/imports/' + initial.id + '?businessId=' + naranjo.businessId, bruma.actor,
  ), 404);

  const commercial = await naranjo.exportProducts(initial.id);
  assert.equal(commercial.status, 200);
  assert.match(commercial.headers.get('content-type'), /^text\/csv/);
  assert.deepEqual((await commercial.text()).trim().split('\n'), [
    'code,name,barcode,cost_price,cost_price_tax,sale_price,track_stock,cell_encoding',
    'LIMON,Limones,00000009,,,,false,apostrophe-v1',
    'MATE,Mate,00000010,,,,false,apostrophe-v1',
    'NUEVO,Pan de molde,00000008,459,,900,false,apostrophe-v1',
  ]);

  const choice = confirmInput(ready, ['surtido']);
  expectResponse(await naranjo.confirm(initial.id, { ...choice, expectedVersion: '2' }), 409, 'IMPORT_REVIEW_CHANGED');
  expectResponse(await naranjo.confirm(initial.id, { ...choice, reviewDigest: '0'.repeat(64) }), 409, 'IMPORT_REVIEW_CHANGED');
  expectResponse(await naranjo.confirm(initial.id, confirmInput(ready, ['surtido', 'pan'])), 409, 'IMPORT_GROUP_NOT_SELECTABLE');
  assert.equal(await listingCount(lab, naranjo), 0);

  const confirmKey = randomUUID();
  const committed = await apply(worker, naranjo, initial.id, choice, confirmKey);
  assert.equal(committed.current.totals.committedGroups, 1);
  assert.equal(committed.current.totals.validGroups, 1);
  const group = committed.groups.find(item => item.key === 'surtido');
  assert.deepEqual(group.sourceLines, [2, 3, 4]);
  assert.equal(group.state, 'committed');
  assert.deepEqual(expectResponse(await naranjo.confirm(initial.id, choice, confirmKey), 202), committed.accepted);
  expectResponse(await naranjo.confirm(initial.id, confirmInput(ready, ['galletas']), confirmKey), 409, 'IDEMPOTENCY_KEY_REUSED');
  assert.equal(await listingCount(lab, naranjo), 1);
  assert.deepEqual(await snapshotProducts(lab, naranjo), productsBefore);
  const listing = expectResponse(await naranjo.listing(group.result.listingId), 200);
  assert.equal(listing.title, '=1+1 Despensa');
  assert.deepEqual(listing.variants.map(({ product }) => product.price.amountMinor), ['1490', '0']);

  await source.query('UPDATE products SET sale_price=1500,version=version+1 WHERE business_id=$1 AND id=3', [naranjo.businessId]);
  const changed = await apply(worker, naranjo, initial.id, confirmInput(ready, ['galletas']));
  const conflictingGroup = changed.groups.find(item => item.key === 'galletas');
  assert.equal(conflictingGroup.state, 'conflict');
  assert.ok(conflictingGroup.issues.some(issue => issue.code === 'SKU_CHANGED'));
  assert.equal(await listingCount(lab, naranjo), 1);

  const allLinks = await source.query(
    'SELECT record_kind FROM ecommerce_catalog_external_links WHERE store_id=$1 ORDER BY record_kind',
    [naranjo.storeId],
  );
  assert.deepEqual(allLinks.map(link => link.record_kind), ['listing', 'variant', 'variant']);
  return listing;
}

async function verifyExportAndForeignReference(lab, initialListing) {
  const { naranjo, bruma, worker } = lab;
  const { parseCatalogTransfer, catalogTransferHeader, serializeCatalogTransferRow } =
    await import('../dist/ecommerce/catalog-transfer/transfer-format.js');
  const exported = await naranjo.exportCatalog();
  assert.equal(exported.status, 200);
  assert.equal(exported.headers.get('x-nodia-catalog-format'), format);
  assert.match(exported.headers.get('cache-control'), /private, no-store/);
  assert.match(exported.headers.get('content-disposition'), /attachment; filename="nodia-catalog-/);
  assert.match(exported.headers.get('x-nodia-catalog-exported-at'), /^\d{4}-\d{2}-\d{2}T/);
  const body = await exported.text();
  assert.ok(body.includes("'=1+1 Despensa"));
  const loaded = await parseCatalogTransfer(Readable.from([Buffer.from(body)]), format, 'CLP');
  assert.equal(loaded.groups.length, 1);
  const [group] = loaded.groups;
  assert.deepEqual(group.issues, []);
  assert.equal(group.key, initialListing.id);
  assert.equal(group.listingVersion, initialListing.version);
  assert.equal(group.title, '=1+1 Despensa');
  assert.deepEqual(group.variants.map(item => item.productId), ['1', '2']);

  const foreign = expectResponse(await bruma.upload({ format, text: body }), 202);
  const forbidden = await review(worker, bruma, foreign.id);
  assert.equal(forbidden.totals.validGroups, 0);
  assert.equal(forbidden.totals.invalidGroups, 1);
  assert.ok(expectResponse(await bruma.groups(foreign.id), 200).items[0].issues.some(issue => issue.code === 'SKU_NOT_FOUND'));

  // Match Bruma's independently owned SKU codes instead of carrying Naranjo's commercial IDs.
  const mapped = [
    catalogTransferHeader,
    ...group.variants.map(item => serializeCatalogTransferRow(group, { ...item, productId: undefined })),
    '',
  ].join('\n');
  const before = await snapshotProducts(lab, bruma);
  const first = expectResponse(await bruma.upload({ format, text: mapped }), 202);
  const ready = await review(worker, bruma, first.id);
  assert.equal(ready.totals.validGroups, 1);
  const committed = await apply(worker, bruma, first.id, confirmInput(ready, [group.key]));
  const imported = expectResponse(await bruma.listing(committed.groups[0].result.listingId), 200);
  assert.notEqual(imported.id, initialListing.id);
  assert.equal(imported.title, initialListing.title);
  assert.deepEqual(imported.variants.map(({ productId, product }) => [productId, product.price.amountMinor]), [
    ['4', '1790'], ['20', '2125'],
  ]);
  assert.deepEqual(await snapshotProducts(lab, bruma), before);

  const second = expectResponse(await bruma.upload({ format, text: mapped }), 202);
  const repeat = await review(worker, bruma, second.id);
  const repeated = await apply(worker, bruma, second.id, confirmInput(repeat, [group.key]));
  assert.deepEqual(repeated.groups[0].result, { listingId: imported.id, version: imported.version });
  const unchanged = expectResponse(await bruma.listing(imported.id), 200);
  assert.deepEqual(unchanged.variants.map(item => item.id), imported.variants.map(item => item.id));
  assert.equal(await listingCount(lab, bruma), 1);
}

async function verifyRollbackWithLegacyShopify(lab) {
  const { source, bruma, worker } = lab;
  const input = { format: shopify, sourceAccountKey: 'shop-bruma', text: legacyShopify };
  const upload = expectResponse(await bruma.upload(input), 202);
  const reviewed = await review(worker, bruma, upload.id);
  assert.equal(reviewed.totals.validGroups, 1);
  await source.query(
    'CREATE FUNCTION fixture_reject_variant() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN '
    + "IF NEW.product_id=22 THEN RAISE unique_violation USING CONSTRAINT='uq_ecommerce_variants_product'; "
    + 'END IF; RETURN NEW; END $$; '
    + 'CREATE TRIGGER fixture_reject_variant BEFORE INSERT ON ecommerce_variants '
    + 'FOR EACH ROW EXECUTE FUNCTION fixture_reject_variant()',
  );
  try {
    const blocked = await apply(worker, bruma, upload.id, confirmInput(reviewed, ['cestas']));
    assert.equal(blocked.current.totals.conflictGroups, 1);
    assert.ok(blocked.groups[0].issues.some(issue => issue.code === 'SKU_ALREADY_LINKED'));
    assert.deepEqual(await source.query(
      "SELECT id FROM ecommerce_listings WHERE store_id=$1 AND slug='cestas'", [bruma.storeId],
    ), []);
    assert.deepEqual(await source.query(
      "SELECT external_key FROM ecommerce_catalog_external_links WHERE store_id=$1 AND source_account_key='shop-bruma'",
      [bruma.storeId],
    ), []);
    assert.deepEqual(await source.query(
      'SELECT id FROM ecommerce_variants WHERE store_id=$1 AND product_id IN (21,22)', [bruma.storeId],
    ), []);
  } finally {
    await source.query('DROP TRIGGER fixture_reject_variant ON ecommerce_variants; DROP FUNCTION fixture_reject_variant()');
  }
  const retry = expectResponse(await bruma.upload(input), 202);
  const refreshed = await review(worker, bruma, retry.id);
  const recovered = await apply(worker, bruma, retry.id, confirmInput(refreshed, ['cestas']));
  const listed = expectResponse(await bruma.listing(recovered.groups[0].result.listingId), 200);
  assert.deepEqual(listed.variants.map(item => item.productId), ['21', '22']);
}

async function verifyRevokedSession(lab) {
  const { source, worker, naranjo } = lab;
  const upload = expectResponse(await naranjo.upload({ format, text: csv(baseNodiaHeader, [
    ['jugo', 'jugo', 'jugo', 'Jugo de naranja', 'link', 'CLP', '32', 'jugo'],
  ]) }), 202);
  const checked = await review(worker, naranjo, upload.id);
  const choice = confirmInput(checked, ['jugo']);
  expectResponse(await naranjo.confirm(upload.id, choice, randomUUID(), '3'), 202);
  await source.query('UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE public_id=$1',
    [businessAccessTestSession('3')]);
  await worker.runBatch();
  const blocked = expectResponse(await naranjo.detail(upload.id), 200);
  assert.equal(blocked.state, 'blocked_authority');
  assert.equal(blocked.totals.committedGroups, 0);
  assert.equal(await listingCount(lab, naranjo), 1);

  const completed = await apply(worker, naranjo, upload.id, choice);
  assert.equal(completed.current.totals.committedGroups, 1);
  assert.equal(await listingCount(lab, naranjo), 2);

  const [archived] = await source.query(
    'SELECT source_object_key FROM ecommerce_catalog_imports WHERE id=$1', [upload.id],
  );
  assert.ok(lab.storage.objects.has(archived.source_object_key));
  await source.query(
    "UPDATE ecommerce_catalog_imports SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
    [upload.id],
  );
  await worker.runBatch();
  assert.equal(lab.storage.objects.has(archived.source_object_key), false);
  assert.deepEqual(expectResponse(await naranjo.groups(upload.id), 200).items[0].result, completed.groups[0].result);
}

async function verifyChangedSkuRecovery({ naranjo, worker }) {
  const fresh = expectResponse(await naranjo.upload({
    format: shopify, sourceAccountKey: 'shop-naranjo',
    text: csv(['URL handle', 'Title', 'SKU'], [['galletas', 'Galletas', 'galletas-naranjo']]),
  }), 202);
  const reviewed = await review(worker, naranjo, fresh.id);
  assert.equal(reviewed.totals.validGroups, 1);
  const confirmed = await apply(worker, naranjo, fresh.id, confirmInput(reviewed, ['galletas']));
  const recovered = expectResponse(await naranjo.listing(confirmed.groups[0].result.listingId), 200);
  assert.deepEqual(recovered.variants.map(variant => variant.productId), ['3']);
}

async function verifyRollbackProtectsImportHistory({ source }) {
  const { CreateEcommerceCatalogTransfers1794360000000 } =
    await import('../dist/migrations/1794360000000-CreateEcommerceCatalogTransfers.js');
  const before = await source.query('SELECT count(*)::int AS count FROM ecommerce_catalog_imports');
  assert.ok(before[0].count > 0);
  const runner = source.createQueryRunner();
  try {
    await runner.startTransaction();
    await runner.query("SET LOCAL lock_timeout='2s'");
    await assert.rejects(
      new CreateEcommerceCatalogTransfers1794360000000().down(runner),
      /ecommerce:catalog_transfer_rollback_would_lose_history/,
    );
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.release();
  }
  assert.deepEqual(await source.query('SELECT count(*)::int AS count FROM ecommerce_catalog_imports'), before);
}

await withCatalogTransferLab(async lab => {
  const listing = await verifyCurrentShopify(lab);
  await verifyExportAndForeignReference(lab, listing);
  await verifyRollbackWithLegacyShopify(lab);
  await verifyRevokedSession(lab);
  await verifyChangedSkuRecovery(lab);
  await verifyRollbackProtectsImportHistory(lab);
});

console.log('Catalog transfer integration passed (two businesses, Shopify formats, scoped CSV, recovery and PostgreSQL group atomicity).');
