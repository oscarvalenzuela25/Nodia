import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

/** Real HTTP authority and private projection against the disposable business fixture. */
export async function verifyProductDetail({ source, send, recorder, business, otherBusiness }) {
  const productId = '9007199254740993';
  const otherId = '9007199254740994';
  const coverId = randomUUID();
  const key = 'products/pd04/fixture-cover.jpg';
  const [provider] = await source.query(
    "INSERT INTO providers(business_id,name,fields) VALUES($1,'PD-04 supplier',$2) RETURNING id",
    [business, { fixture_private: 'not_part_of_product_detail' }],
  );
  // The second row simulates a legacy cross-business provider reference.
  await source.query(
    `INSERT INTO products(id,business_id,provider_id,name,code,cost_price,cost_price_tax,sale_price,stock,is_publish)
     VALUES($1,$3,$5,'PD-04 private product','PD-04',0,0,0,0,false),
           ($2,$4,$5,'PD-04 other product','PD-04-other',100,119,150,4,true)`,
    [productId, otherId, business, otherBusiness, provider.id],
  );
  await source.query(
    `INSERT INTO product_images(id,business_id,product_id,storage_key,mime_type,width,height,byte_size,
                               is_current,status,uploaded_by,reserved_product_version,gallery_position)
     VALUES($1,$2,$3,$4,'image/jpeg',640,480,2048,true,'ready',1,1,1),
           ($5,$2,$3,'products/pd04/replaced.jpg','image/jpeg',320,240,512,false,'ready',1,1,null)`,
    [coverId, business, productId, key, randomUUID()],
  );
  await source.query(
    'INSERT INTO business_collaborators(business_id,user_id,is_active) VALUES($1,2,true)',
    [business],
  );

  const path = (businessId = business, id = productId) =>
    `/businesses/${businessId}/products/${id}/detail`;
  const get = (actor, businessId = business, id = productId) =>
    send('GET', path(businessId, id), actor);
  const expectStatus = (response, status) => {
    assert.equal(response.status, status, JSON.stringify(response.body));
    return response.body;
  };
  const publicDenial = (response) => {
    const body = expectStatus(response, 404);
    assert.equal(Object.hasOwn(body, 'product') || Object.hasOwn(body, 'images'), false);
    assert.equal(JSON.stringify(body).includes(key), false);
    return { statusCode: body.statusCode, message: body.message, error: body.error };
  };

  const owner = await get('1');
  const view = expectStatus(owner, 200);
  assert.match(owner.headers.get('cache-control') ?? '', /private.*no-store/);
  assert.deepEqual(Object.keys(view).sort(), ['business', 'images', 'product', 'provider']);
  assert.deepEqual(view.business, { id: business, name: 'Synthetic business' });
  assert.deepEqual(view.provider, { id: provider.id, name: 'PD-04 supplier' });
  assert.deepEqual(
    [view.product.id, view.product.business_id, view.product.sale_price, view.product.stock, view.product.is_publish],
    [productId, business, 0, 0, false],
  );
  assert.equal(view.product.provider_id, provider.id);
  assert.deepEqual(view.images, [{
    id: coverId, position: 1, url: 'https://storage.example.test/pd04-signed-cover',
    mime_type: 'image/jpeg', width: 640, height: 480, byte_size: 2048,
  }]);
  assert.equal(JSON.stringify(view).includes(key), false);
  assert.equal(JSON.stringify(view).includes('fixture_private'), false);
  assert.deepEqual(recorder.signatures.at(-1), { key, expiresIn: 300 });

  // Actor 3 has no module assignment and obtains access via its current super_admin role.
  assert.deepEqual(expectStatus(await get('3'), 200), view);
  const noCover = expectStatus(await get('2', otherBusiness, otherId), 200);
  assert.deepEqual(noCover.images, []);
  assert.equal(noCover.provider, null);
  assert.equal(noCover.product.provider_id, null);

  const beforeDenied = recorder.signatures.length;
  const missing = publicDenial(await get('3', business, '999999999'));
  assert.equal(missing.message, 'business:resource_not_found');
  for (const [actor, businessId, id] of [
    ['2', business, productId], // Active collaborator with the module.
    ['1', otherBusiness, otherId], // Other business.
    ['1', business, otherId],
    ['3', otherBusiness, productId], // Even super_admin needs the exact pair.
  ]) {
    assert.deepEqual(publicDenial(await get(actor, businessId, id)), missing);
  }
  expectStatus(await get(null), 401);
  assert.equal(recorder.signatures.length, beforeDenied);
  assert.equal(expectStatus(await send('GET', '/products/' + productId, '2'), 200).id, productId);

  // Ownership changes while a URL is being signed. The previously resolved
  // owner must not receive the projection or the URL after the await.
  const started = Promise.withResolvers();
  const resume = Promise.withResolvers();
  recorder.storage.beforeSign = async () => {
    started.resolve();
    await resume.promise;
  };
  const inFlight = get('1');
  try {
    await Promise.race([
      started.promise,
      inFlight.then(() => { throw new Error('Expected the detail to wait for the cover signature'); }),
    ]);
    await source.query('UPDATE businesses SET owner_id=2 WHERE id=$1', [business]);
    await source.query('INSERT INTO business_collaborators(business_id,user_id,is_active) VALUES($1,1,true)', [business]);
  } finally {
    recorder.storage.beforeSign = undefined;
    resume.resolve();
  }
  assert.deepEqual(publicDenial(await inFlight), missing);
  assert.deepEqual(publicDenial(await get('1')), missing);
  expectStatus(await get('2'), 200);
  assert.equal(expectStatus(await send('GET', '/products/' + productId, '1'), 200).id, productId);

  await source.query('UPDATE businesses SET owner_id=4 WHERE id=$1', [business]);
  expectStatus(await get('4'), 403);
  await source.query('UPDATE user_roles SET is_active=false WHERE user_id=3');
  expectStatus(await get('3'), 403);
  await source.query('UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE user_id=2');
  expectStatus(await get('2'), 401);
}
