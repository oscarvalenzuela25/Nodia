import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import { CheckModuleAccessUseCase } from '../dist/authorization/use-case/check-module-access.use-case.js';
import { ProductImageService } from '../dist/product-image/product-image.service.js';
import { ManageProductImageUseCase } from '../dist/product-image/use-case/manage-product-image.use-case.js';

export async function verifyProductDetailSave({ source, send, recorder, business, otherBusiness }) {
  const productId = '9007199254740989';
  await source.query(
    `INSERT INTO products(id,business_id,name,code,cost_price,cost_price_tax,sale_price,stock)
     VALUES($1,$2,'Legacy product for PD-05','PD-05',100,119,150,5)`,
    [productId, business],
  );
  await source.query('INSERT INTO business_collaborators(business_id,user_id,is_active) VALUES($1,2,true)', [business]);
  const path = `/businesses/${business}/products/${productId}/detail`;
  const galleryUploads = path + '/image-uploads';
  const legacyUploads = `/businesses/${business}/product-image-uploads`;
  const legacyCover = `/businesses/${business}/products/${productId}/image`;
  const get = (actor = '1') => send('GET', path + '?gallery=full', actor);
  const commit = (command, actor = '1') => send('PUT', path, actor, command);
  const recover = (key, actor = '1') => send('GET', path + '/changes/' + key, actor);
  const command = (version, changes, imageIds) => ({
    request_key: randomUUID(),
    expected_version: version,
    ...(changes ? { changes } : {}),
    ...(imageIds !== undefined ? { image_ids: imageIds } : {}),
  });
  const response = (result, status, message) => {
    assert.equal(result.status, status, JSON.stringify(result.body));
    if (message) assert.equal(result.body.message, message);
    return result.body;
  };
  const reserve = (version, key = randomUUID(), actor = '1') =>
    send('POST', galleryUploads, actor, { request_key: key, expected_product_version: version });
  const observe = (id, actor = '1') => send('GET', galleryUploads + '/' + id, actor);
  const canvas = createCanvas(32, 32);
  const context = canvas.getContext('2d');
  context.fillStyle = '#2a5780';
  context.fillRect(0, 0, 32, 32);
  const png = canvas.toBuffer('image/png');
  const content = (base, id, bytes = png, actor = '1') => {
    const form = new FormData();
    form.set('file', new Blob([bytes], { type: 'image/png' }), 'synthetic.png');
    return send('PUT', base + '/' + id + '/content', actor, form);
  };

  const initial = response(await get(), 200);
  assert.deepEqual(initial.images, []);
  response(await commit(command(1, { name: 'Denied' }), '2'), 404);
  response(await reserve(1, randomUUID(), '2'), 404);
  response(await commit(command(1, { name: 'No session' }), null), 401);
  response(await send('PUT', `/businesses/${otherBusiness}/products/${productId}/detail`, '3',
    command(1, { name: 'Foreign pair' })), 404);

  // A publication-only write does not change the observed commercial version.
  const publish = { ...command(1, { is_publish: true }), expected_publication_version: 1 };
  const published = response(await commit(publish, '3'), 200);
  assert.deepEqual(published.result, { product_id: productId, version: 1, publication_version: 2 });
  assert.deepEqual(response(await recover(publish.request_key, '3'), 200), published);
  assert.deepEqual(response(await recover(publish.request_key), 200),
    { status: 'unconfirmed', request_key: publish.request_key });

  const reservationKey = randomUUID();
  const first = response(await reserve(1, reservationKey), 201);
  assert.equal(first.status, 'pending');
  assert.equal(first.id, response(await reserve(1, reservationKey), 201).id);
  response(await observe(first.id, '2'), 404);
  response(await send('GET', legacyUploads + '/' + first.id, '1'), 404);
  response(await send('POST', legacyUploads + '/' + first.id + '/complete', '1',
    { expected_product_version: 1 }), 404);
  const beforeWrites = recorder.fetched.length;
  response(await content(galleryUploads, first.id, Buffer.from('invalid image')), 400, 'product:image_invalid');
  assert.equal(recorder.fetched.length, beforeWrites);
  recorder.storage.beforePut = () => { throw new Error('Synthetic lost object write response'); };
  try {
    response(await content(galleryUploads, first.id), 503, 'product:image_upload_unknown');
  } finally {
    recorder.storage.beforePut = undefined;
  }
  assert.equal(response(await observe(first.id), 200).status, 'ready');
  assert.equal(recorder.fetched.length, beforeWrites + 1);

  const gallery = [first.id];
  for (let index = 1; index < 10; index++) {
    const image = response(await reserve(1), 201);
    const loaded = response(await content(galleryUploads, image.id), 200);
    assert.equal(loaded.status, 'ready');
    gallery.push(loaded.id);
  }
  assert.deepEqual(response(await get(), 200).images, []);
  await Promise.all([
    commit(command(1, { name: 'Excess' }, [...gallery, randomUUID()])).then((result) => response(result, 400)),
    commit(command(1, { name: 'Duplicate' }, [gallery[0], gallery[0]])).then((result) => response(result, 400)),
  ]);
  const anotherActor = response(await reserve(1, randomUUID(), '3'), 201);
  response(await content(galleryUploads, anotherActor.id, png, '3'), 200);
  response(await commit(command(1, { name: 'Foreign asset' }, [first.id, anotherActor.id])),
    409, 'product:image_not_ready');
  assert.equal(response(await get(), 200).product.name, initial.product.name);

  const order = [...gallery].reverse();
  const save = command(1, { name: 'Saved fields and ten photos', stock: 7 }, order);
  const competing = command(1, { name: 'Concurrent edit' }, order);
  const [firstCommit, raced] = await Promise.all([commit(save), commit(competing)]);
  assert.deepEqual([firstCommit.status, raced.status].sort(), [200, 409]);
  const winner = firstCommit.status === 200 ? save : competing;
  const winningReceipt = response(firstCommit.status === 200 ? firstCommit : raced, 200);
  const rejected = firstCommit.status === 200 ? raced : firstCommit;
  response(rejected, 409, 'product:version_conflict');
  assert.deepEqual(response(await recover(winner.request_key), 200), winningReceipt);
  assert.deepEqual(response(await commit(winner), 200), winningReceipt);
  response(await commit({ ...winner, changes: { name: 'Edited request with same identity' } }), 409);
  const signaturesBeforeFull = recorder.signatures.length;
  const saved = response(await get(), 200);
  assert.equal(recorder.signatures.length - signaturesBeforeFull, 10);
  assert.equal(saved.product.name, winner.changes.name);
  assert.equal(saved.product.version, 2);
  assert.equal(saved.product.publication_version, 2);
  assert.deepEqual(saved.images.map((image) => [image.id, image.position]), order.map((id, index) => [id, index + 1]));
  const signaturesBeforeCover = recorder.signatures.length;
  const previousClient = response(await send('GET', path), 200);
  assert.deepEqual(previousClient, { ...saved, images: saved.images.slice(0, 1) });
  assert.equal(recorder.signatures.length - signaturesBeforeCover, 1);
  assert.deepEqual(response(await send('GET', path + '?gallery=unknown'), 200), previousClient);
  response(await get('2'), 404);
  assert.equal(response(await send('GET', legacyCover), 200).id, order[0]);
  const noChange = response(await commit(command(2, { name: saved.product.name }, order)), 200);
  assert.deepEqual(noChange.result, winningReceipt.result);
  const [versionLogs] = await source.query(
    'SELECT count(*)::int AS count FROM product_logs WHERE product_id=$1 AND product_version=2',
    [productId],
  );
  assert.equal(versionLogs.count, 1);

  const oldAttempt = response(await reserve(2), 201);
  response(await content(galleryUploads, oldAttempt.id), 200);
  await source.query(`UPDATE product_images SET retry_after=clock_timestamp()-interval '1 second'
    WHERE product_id=$1 AND (id=$2 OR gallery_position IS NOT NULL)`, [productId, oldAttempt.id]);
  const worker = new ManageProductImageUseCase(new ProductImageService(source), recorder.storage,
    new CheckModuleAccessUseCase(source));
  assert.equal((await worker.cleanup()).cleaned, 1);
  const activeImages = await source.query(`SELECT storage_key FROM product_images
    WHERE product_id=$1 AND gallery_position IS NOT NULL AND status='ready'`, [productId]);
  assert.equal(activeImages.length, 10);
  assert.ok(activeImages.every(({ storage_key }) => recorder.objects.has(storage_key)));

  // Force an error at receipt persistence, after the gallery and fields were staged in the transaction.
  await source.query(`CREATE FUNCTION fail_pd05_test_receipt() RETURNS trigger LANGUAGE plpgsql
    AS $$ BEGIN RAISE EXCEPTION 'Synthetic receipt write failure'; END $$;
    CREATE TRIGGER fail_pd05_test_receipt BEFORE INSERT ON product_detail_mutation_requests
    FOR EACH ROW EXECUTE FUNCTION fail_pd05_test_receipt()`);
  const rollBack = command(2, { name: 'Must roll back' }, []);
  try {
    response(await commit(rollBack), 500);
  } finally {
    await source.query(`DROP TRIGGER fail_pd05_test_receipt ON product_detail_mutation_requests;
      DROP FUNCTION fail_pd05_test_receipt()`);
  }
  assert.deepEqual(response(await recover(rollBack.request_key), 200),
    { status: 'unconfirmed', request_key: rollBack.request_key });
  const afterRollback = response(await get(), 200);
  assert.equal(afterRollback.product.name, winner.changes.name);
  assert.deepEqual(afterRollback.images.map(({ id }) => id), order);

  // The singular writer can replace and remove the cover without orphaning secondary images.
  const replacement = response(await send('POST', legacyUploads, '1', {
    product_id: productId, request_key: randomUUID(), expected_product_version: 2,
  }), 201);
  response(await content(legacyUploads, replacement.id), 200);
  response(await send('POST', legacyUploads + '/' + replacement.id + '/complete', '1',
    { expected_product_version: 2 }), 201);
  const replaced = response(await get(), 200);
  assert.deepEqual(replaced.images.map(({ id }) => id), [replacement.id, ...order.slice(1)]);
  response(await send('DELETE', legacyCover, '1', { expected_product_version: replaced.product.version }), 200);
  const promoted = response(await get(), 200);
  assert.deepEqual(promoted.images.map(({ id }) => id), order.slice(1));
  assert.deepEqual(response(await send('DELETE', legacyCover, '1', {
    expected_product_version: replaced.product.version,
  }), 200), { removed: true, product_version: promoted.product.version });
  assert.equal(response(await send('GET', legacyCover), 200).id, order[1]);
  assert.equal((await source.query(`SELECT count(*)::int AS count FROM product_images
    WHERE product_id=$1 AND gallery_position IS NOT NULL AND status='ready'`, [productId]))[0].count, 9);
  response(await commit(command(promoted.product.version, undefined, [])), 200);
  assert.deepEqual(response(await get(), 200).images, []);
  await source.query('DELETE FROM business_collaborators WHERE business_id=$1 AND user_id=2', [business]);
}
