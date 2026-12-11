import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createCanvas } from '@napi-rs/canvas';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const actorHeaders = (key = randomUUID()) => ({ 'Idempotency-Key': key });

function sampleImage(color, format) {
  const canvas = createCanvas(52, 30);
  const context = canvas.getContext('2d');
  context.fillStyle = color;
  context.fillRect(0, 0, 52, 30);
  return canvas.encode(format);
}

export async function seedEditorialProductImages(source, storage, businessId, otherBusinessId) {
  await source.query(`CREATE TABLE product_images (
    id uuid PRIMARY KEY,
    business_id uuid NOT NULL REFERENCES businesses(id),
    product_id bigint REFERENCES products(id),
    status varchar(24) NOT NULL,
    is_current boolean NOT NULL,
    gallery_position smallint,
    mime_type varchar(80),
    byte_size integer,
    width integer,
    height integer,
    storage_key varchar(255) NOT NULL,
    sha256 char(64)
  )`);
  const images = [];
  for (const [scope, productId, color] of [[businessId, '1', '#d58641'], [otherBusinessId, '4', '#495aa8']]) {
    const id = randomUUID();
    const key = 'private-product-images/' + id + '.jpg';
    const bytes = await sampleImage(color, 'jpeg');
    storage.objects.set(key, bytes);
    await source.query(
      `INSERT INTO product_images VALUES ($1,$2,$3,'ready',true,NULL,'image/jpeg',$4,52,30,$5,$6)`,
      [id, scope, productId, bytes.length, key, sha256(bytes)],
    );
    images.push({ id, key, bytes });
  }
  return images;
}

function endpoints(send, scope, id, actor = '1') {
  const base = '/ecommerce/stores/' + scope.id + '/listings/' + id;
  const query = '?businessId=' + scope.businessId;
  const body = (fields) => ({ businessId: scope.businessId, ...fields });
  return {
    listing: () => send('GET', base + query, actor),
    update: (fields) => send('PUT', base, actor, body(fields), actorHeaders()),
    gallery: () => send('GET', base + '/media' + query, actor),
    attach: (expectedVersion, items, key) =>
      send('PUT', base + '/media', actor, body({ expectedVersion, items }), actorHeaders(key)),
    reserve: (expectedVersion, source, key) =>
      send('POST', base + '/media-uploads', actor, body({ expectedVersion, source }), actorHeaders(key)),
    upload: (uploadId, bytes) => {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), 'synthetic.png');
      return send('PUT', base + '/media-uploads/' + uploadId + '/content' + query, actor, form);
    },
    status: (uploadId) => send('GET', base + '/media-uploads/' + uploadId + query, actor),
    preview: (uploadId) => send('GET', base + '/media-uploads/' + uploadId + '/preview' + query, actor),
    candidates: () => send('GET', base + '/product-images' + query, actor),
    publications: () => send('GET', base + '/publications' + query, actor),
    change: (expectedVersion, action, key) =>
      send('POST', base + '/publications', actor, body({ expectedVersion, action }), actorHeaders(key)),
    archive: (expectedVersion, key) =>
      send('POST', base + '/archive', actor, body({ expectedVersion }), actorHeaders(key)),
    request: (id) => send('GET', base + '/publications/' + id + query, actor),
    receipt: (key, operation) => send(
      'GET', '/ecommerce/stores/' + scope.id + '/receipts/' + key + query + '&operation=' + operation, actor,
    ),
  };
}

async function readyUpload(worker, source, api, attempt, expectResponse) {
  for (let tries = 0; tries < 8; tries++) {
    const status = expectResponse(await api.status(attempt.uploadId), 200);
    if (status.state === 'ready') return status;
    assert.ok(['pending', 'uploaded'].includes(status.state), JSON.stringify(status));
    await source.query(
      'UPDATE ecommerce_listing_media SET retry_after=clock_timestamp() WHERE id=$1',
      [attempt.uploadId],
    );
    await worker.runNext();
  }
  assert.fail('Media did not reconcile in the laboratory');
}

async function derivativeFor(source, id) {
  const [row] = await source.query(
    "SELECT id,object_key,sha256 FROM ecommerce_media_derivatives WHERE media_id=$1 AND rendition='web'",
    [id],
  );
  assert.ok(row);
  return { key: row.object_key, path: '/ecommerce/storefront/media/' + row.id + '/' + row.sha256 };
}

async function primaryUpload({ source, storage, worker, api, foreignImage, expectResponse, version }) {
  const bytes = await sampleImage('#6a9a56', 'png');
  const upload = { kind: 'upload', mimeType: 'image/png', byteSize: bytes.length };
  const key = randomUUID();
  expectResponse(await api.reserve(version, { kind: 'productImage', imageId: foreignImage.id }), 404);
  const reserved = expectResponse(await api.reserve(version, upload, key), 201);
  assert.equal(reserved.state, 'pending');
  assert.deepEqual(expectResponse(await api.reserve(version, upload, key), 201), reserved);
  assert.deepEqual(expectResponse(await api.receipt(key, 'reserve_listing_media'), 200).receipt.result, reserved);
  expectResponse(await api.preview(reserved.uploadId), 404);

  storage.loseNextPutResponse();
  expectResponse(await api.upload(reserved.uploadId, bytes), 503);
  const status = await readyUpload(worker, source, api, reserved, expectResponse);
  assert.deepEqual(status.dimensions, { width: 52, height: 30 });
  const derivative = await derivativeFor(source, reserved.uploadId);
  assert.ok(storage.objects.has(derivative.key));
  const ownedPuts = storage.calls.filter(call => call.method === 'PUT' &&
    call.key.includes(reserved.uploadId) && call.key !== derivative.key);
  assert.equal(ownedPuts.length, 1, 'Ambiguous PUT must be observed, not sent again');
  const preview = expectResponse(await api.preview(reserved.uploadId), 200);
  assert.deepEqual(preview, storage.objects.get(derivative.key));
  return { uploadId: reserved.uploadId, ...derivative };
}

export async function verifyEditorial({
  source, storage, worker, send, primaryStore, otherStore, otherBusinessId, rendererKey, legacyImages, expectResponse,
}) {
  const primaryHost = primaryStore.canonicalHostname;
  const secondaryHost = 'b.ecommerce.test';
  const primary = primaryStore;
  const secondary = { id: otherStore, businessId: otherBusinessId };
  const storePath = '/ecommerce/stores/' + otherStore;
  const before = expectResponse(await send('GET', storePath + '?businessId=' + otherBusinessId, '2'), 200).store;
  expectResponse(await send('POST', storePath + '/transitions', '2', {
    businessId: otherBusinessId, expectedVersion: before.version, action: 'activate',
  }, actorHeaders()), 200);
  const listingId = async (store) => (await source.query(
    "SELECT id FROM ecommerce_listings WHERE business_id=$1 AND store_id=$2 AND slug='leche'",
    [store.businessId, store.id],
  ))[0].id;
  const id = await listingId(primary);
  const secondaryId = await listingId(secondary);
  const api = endpoints(send, primary, id);
  const other = endpoints(send, secondary, secondaryId, '2');
  const publicMedia = (path, host = primaryHost, key = rendererKey) =>
    send('GET', path, null, undefined, {
      'X-Nodia-Storefront-Host': host, 'X-Nodia-Storefront-Key': key,
    });
  const metadata = expectResponse(await api.publications(), 200);
  assert.equal(metadata.current, null);
  assert.deepEqual(metadata.issues, []);
  await source.query(`INSERT INTO products (id,business_id,name,code,sale_price,is_publish)
     VALUES (5,$1,'Leche Naranjo formato extra','leche-naranjo-alternativa',1690,true)`, [primary.businessId]);
  const initialDraft = expectResponse(await api.listing(), 200);
  const expanded = expectResponse(await api.update({
    expectedVersion: initialDraft.version, slug: initialDraft.slug, title: initialDraft.title,
    options: [{ optionRef: 'format', name: 'Formato', values: [
      { valueRef: 'one', label: '1 L' }, { valueRef: 'two', label: '2 L' },
    ] }],
    variants: [
      { productId: '1', values: [{ optionRef: 'format', valueRef: 'one' }] },
      { productId: '5', values: [{ optionRef: 'format', valueRef: 'two' }] },
    ],
  }), 200);
  const version = expanded.version;
  assert.equal(expectResponse(await api.publications(), 200).eligibleVariants, 2);
  const candidates = expectResponse(await api.candidates(), 200);
  assert.deepEqual(candidates.items.map(({ imageId }) => imageId), [legacyImages[0].id]);
  expectResponse(await endpoints(send, primary, id, '2').gallery(), 404);

  const uploaded = await primaryUpload({
    source, storage, worker, api, foreignImage: legacyImages[1], expectResponse, version,
  });
  const imported = expectResponse(await api.reserve(version, { kind: 'productImage', imageId: legacyImages[0].id }), 201);
  await readyUpload(worker, source, api, imported, expectResponse);
  const importDerivative = await derivativeFor(source, imported.uploadId);

  const secondVersion = expectResponse(await other.publications(), 200).listingVersion;
  const secondaryUpload = expectResponse(
    await other.reserve(secondVersion, { kind: 'productImage', imageId: legacyImages[1].id }), 201,
  );
  await readyUpload(worker, source, other, secondaryUpload, expectResponse);
  const otherDerivative = await derivativeFor(source, secondaryUpload.uploadId);
  expectResponse(await api.attach(version, [{ mediaId: secondaryUpload.uploadId, position: 1, altText: 'Ajena' }]), 404);
  const otherGallery = expectResponse(await other.attach(secondVersion, [
    { mediaId: secondaryUpload.uploadId, position: 1, altText: 'Portada Bruma' },
  ]), 200);
  expectResponse(await other.change(otherGallery.listingVersion, 'publish'), 201);

  const items = [
    { mediaId: imported.uploadId, position: 1, altText: 'Portada Naranjo' },
    { mediaId: uploaded.uploadId, position: 2, altText: 'Fotografía Naranjo' },
  ];
  expectResponse(await api.attach(version, [{ ...items[0], altText: ' ' }]), 400);
  const gallery = expectResponse(await api.attach(version, items), 200);
  assert.deepEqual(gallery.items.map(({ mediaId, altText }) => ({ mediaId, altText })),
    items.map(({ mediaId, altText }) => ({ mediaId, altText })));
  expectResponse(await publicMedia(uploaded.path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  expectResponse(await api.change(version, 'publish'), 409, 'VERSION_CONFLICT');

  const key = randomUUID();
  await source.query(`
    CREATE FUNCTION fail_editorial_fixture_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'fixture publication receipt failure'; END; $$;
    CREATE TRIGGER fail_editorial_fixture_receipt BEFORE INSERT ON ecommerce_admin_receipts
      FOR EACH ROW WHEN (NEW.operation='publish_listing') EXECUTE FUNCTION fail_editorial_fixture_receipt();
  `);
  try {
    expectResponse(await api.change(gallery.listingVersion, 'publish', key), 500);
  } finally {
    await source.query(`
      DROP TRIGGER fail_editorial_fixture_receipt ON ecommerce_admin_receipts;
      DROP FUNCTION fail_editorial_fixture_receipt();
    `);
  }
  const rolledBack = expectResponse(await api.publications(), 200);
  assert.equal(rolledBack.listingVersion, gallery.listingVersion);
  assert.equal(rolledBack.current, null);
  assert.deepEqual(rolledBack.revisions, []);
  assert.deepEqual(expectResponse(await api.preview(uploaded.uploadId), 200), storage.objects.get(uploaded.key));
  expectResponse(await publicMedia(uploaded.path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');

  const published = expectResponse(await api.change(gallery.listingVersion, 'publish', key), 201);
  assert.equal(published.status, 'published');
  assert.equal(published.catalogRevision, '1');
  expectResponse(await api.archive(published.listingVersion), 409, 'PUBLICATION_WITHDRAW_REQUIRED');
  assert.deepEqual(expectResponse(await api.change(gallery.listingVersion, 'publish', key), 201), published);
  assert.deepEqual(expectResponse(await api.request(published.id), 200), published);
  assert.deepEqual(expectResponse(await api.receipt(key, 'publish_listing'), 200).receipt.result, published);
  const [frozen] = await source.query(
    'SELECT snapshot FROM ecommerce_catalog_publications WHERE id=$1', [published.publicationId],
  );
  assert.equal(frozen.snapshot.schemaVersion, 1);
  assert.equal(frozen.snapshot.images[0].altText, 'Portada Naranjo');
  assert.deepEqual(frozen.snapshot.variants.map(variant => variant.price.amountMinor), ['1490', '1690']);
  assert.ok(!JSON.stringify(frozen).includes(importDerivative.key));
  assert.deepEqual(expectResponse(await publicMedia(importDerivative.path), 200), legacyImages[0].bytes);
  assert.deepEqual(expectResponse(await publicMedia(otherDerivative.path, secondaryHost), 200), legacyImages[1].bytes);
  expectResponse(await publicMedia(uploaded.path, secondaryHost), 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  expectResponse(await publicMedia(otherDerivative.path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  expectResponse(await publicMedia(uploaded.path, primaryHost, '0'.repeat(64)), 403, 'STOREFRONT_ACCESS_DENIED');

  const reordered = expectResponse(await api.attach(published.listingVersion, [
    { ...items[1], position: 1 }, { ...items[0], position: 2 },
  ]), 200);
  assert.equal(reordered.items[0].mediaId, uploaded.uploadId);
  assert.equal((await source.query(
    'SELECT snapshot FROM ecommerce_catalog_publications WHERE id=$1', [published.publicationId],
  ))[0].snapshot.images[0].altText, 'Portada Naranjo');

  // Availability stays visible at zero stock, but publication authority in Products remains live.
  await source.query('UPDATE products SET stock=0 WHERE id=1');
  expectResponse(await publicMedia(uploaded.path), 200);
  await source.query('UPDATE products SET is_publish=false WHERE id=1');
  expectResponse(await publicMedia(uploaded.path), 200);
  await source.query('UPDATE products SET is_publish=false WHERE id=5');
  expectResponse(await publicMedia(uploaded.path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  expectResponse(await api.change(reordered.listingVersion, 'publish'), 409, 'PUBLICATION_INELIGIBLE');
  await source.query('UPDATE products SET stock=5,is_publish=true WHERE id IN (1,5)');

  const orphanBytes = await sampleImage('#8791bd', 'png');
  const orphan = expectResponse(await api.reserve(reordered.listingVersion, {
    kind: 'upload', mimeType: 'image/png', byteSize: orphanBytes.length,
  }), 201);
  const uploadedOrphan = expectResponse(await api.upload(orphan.uploadId, orphanBytes), 200);
  assert.ok(['uploaded', 'ready'].includes(uploadedOrphan.state));
  await readyUpload(worker, source, api, orphan, expectResponse);
  const orphanDerivative = await derivativeFor(source, orphan.uploadId);
  await source.query(`UPDATE ecommerce_listing_media SET expires_at=clock_timestamp()-interval '1 second',
    retry_after=clock_timestamp() WHERE id=$1`, [orphan.uploadId]);
  await worker.runNext();
  assert.equal(expectResponse(await api.status(orphan.uploadId), 200).state, 'retired');
  assert.ok(!storage.objects.has(orphanDerivative.key));
  expectResponse(await publicMedia(importDerivative.path), 200);

  const staff = (store, capabilities) => send('PUT', '/ecommerce/stores/' + store.id + '/staff/4',
    '1', { businessId: store.businessId, expectedVersion: store.version, capabilities }, actorHeaders());
  const delegated = expectResponse(await staff(primary, ['store:read', 'catalog:publish']), 200).store;
  const publisher = endpoints(send, primary, id, '4');
  expectResponse(await publisher.publications(), 200);
  expectResponse(await publisher.attach(reordered.listingVersion, []), 403, 'STORE_CAPABILITY_REQUIRED');

  const gate = storage.holdRead(uploaded.key);
  const inFlight = publicMedia(uploaded.path);
  const withdrawalKey = randomUUID();
  let withdrawn;
  try {
    await Promise.race([gate.entered, delay(1800).then(() => assert.fail('Media read never reached storage'))]);
    withdrawn = expectResponse(await publisher.change(reordered.listingVersion, 'withdraw', withdrawalKey), 200);
  } finally {
    gate.release();
  }
  assert.equal(withdrawn.status, 'withdrawn');
  assert.equal(withdrawn.catalogRevision, '2');
  expectResponse(await inFlight, 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  expectResponse(await publicMedia(uploaded.path), 404, 'STOREFRONT_MEDIA_NOT_FOUND');
  assert.ok(storage.objects.has(uploaded.key), 'A retired revision stays private during cleanup');
  expectResponse(await publicMedia(otherDerivative.path, secondaryHost), 200);
  assert.equal(expectResponse(await api.publications(), 200).current, null);
  assert.deepEqual(expectResponse(await publisher.change(reordered.listingVersion, 'withdraw', withdrawalKey), 200), withdrawn);
  const revoked = expectResponse(await staff(delegated, ['store:read']), 200).store;
  expectResponse(await publisher.request(withdrawn.id), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await publisher.receipt(withdrawalKey, 'withdraw_listing'), 403, 'STORE_CAPABILITY_REQUIRED');
  expectResponse(await publisher.change(reordered.listingVersion, 'withdraw', withdrawalKey), 403, 'STORE_CAPABILITY_REQUIRED');
  const archiveKey = randomUUID();
  const archived = expectResponse(await api.archive(withdrawn.listingVersion, archiveKey), 200);
  assert.equal(archived.state, 'archived');
  assert.ok(archived.variants.every(variant => !variant.isActive));
  assert.deepEqual(expectResponse(await api.archive(withdrawn.listingVersion, archiveKey), 200), archived);
  assert.deepEqual(expectResponse(await api.receipt(archiveKey, 'archive_listing'), 200).receipt.result, archived);
  assert.deepEqual(await source.query(
    `SELECT event_type,revision::text FROM ecommerce_outbox WHERE store_id=$1 ORDER BY ecommerce_outbox.revision`,
    [primary.id],
  ), [{ event_type: 'listing.published', revision: '1' }, { event_type: 'listing.withdrawn', revision: '2' }]);
  return expectResponse(await staff(revoked, []), 200).store;
}
