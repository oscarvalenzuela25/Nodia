import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

/** Uses the Product and Sale controllers against the disposable POS database. */
export async function verifyProductPublication({ db, check, httpBase }) {
  const business = randomUUID();
  await db.query('INSERT INTO businesses(id,owner_id) VALUES($1,3)', [business]);
  const request = async (path, method = 'GET', body, status = 200) => {
    const response = await fetch(`${httpBase}/${path}`, {
      method,
      ...(body === undefined ? {} : {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
    const data = await response.json();
    assert.equal(response.status, status, `${method} ${path} ${JSON.stringify(data)}`);
    return data;
  };
  const lookup = barcode => request(`products/by-barcode?${new URLSearchParams({ business_id: business, barcode })}`);
  const catalog = () => request(`products?${new URLSearchParams({
    includes: 'false', 'q[business_id_eq]': business, 'q[is_active_eq]': 'true',
  })}`);
  const checkout = (product, status = 201) => {
    const key = randomUUID();
    const sale = request(`businesses/${business}/sales/checkout`, 'POST', {
      request_key: key,
      payment_method: 'cash',
      items: [{ product_id: product.id, quantity: 1, expected_product_version: product.version, expected_unit_price: '1500' }],
    }, status);
    return { key, sale };
  };
  const change = (product, is_publish, status = 200) => request(`products/${product.id}`, 'PUT', {
    expected_version: product.version,
    expected_publication_version: product.publication_version,
    is_publish,
  }, status);
  const draft = { business_id: business, name: 'PD-02 product', cost_price: 800, cost_price_tax: 952, sale_price: 1500, stock: 5 };
  let active, inactive;

  await check('catalog HTTP validates initial and partial publication strictly, including false and omission', async () => {
    active = await request('products', 'POST', { ...draft, barcode: '000079000001' }, 201);
    inactive = await request('products', 'POST', { ...draft, name: 'PD-02 inactive', barcode: '000079000002', is_active: false, is_publish: false }, 201);
    assert.deepEqual([active.is_publish, active.publication_version, inactive.is_publish], [false, 1, false]);
    assert.deepEqual((await catalog()).data.map(row => row.id), [active.id]);
    for (const value of [true, null, 'false', 0]) {
      await request('products', 'POST', { ...draft, is_publish: value }, 400);
    }
    for (const value of [null, 'true', 'false', 0]) {
      await change(active, value, 400);
    }
    await request(`products/${active.id}`, 'PUT', { is_publish: true, expected_version: active.version }, 400);
    await request(`products/${active.id}`, 'PUT', { expected_publication_version: active.publication_version }, 400);
    await request('products/bulk', 'PUT', {
      items: [{ id: active.id, expected_version: active.version, is_publish: true }],
    }, 400);
  });

  await check('publishing preserves prices, activity, stock, preexisting carts and historical sale receipts', async () => {
    const before = await lookup(active.barcode);
    const published = await change(before, true);
    assert.deepEqual(
      [published.is_publish, published.publication_version, published.version, published.sale_price, published.stock, published.is_active],
      [true, before.publication_version + 1, before.version, 1500, 5, true],
    );
    assert.deepEqual((await catalog()).data.map(row => row.id), [active.id]);
    const repeated = await change(published, true);
    assert.deepEqual([repeated.version, repeated.publication_version], [published.version, published.publication_version]);
    await change(before, false, 409);
    const { key, sale } = checkout(before);
    const sold = await sale;
    assert.equal(sold.total_amount, '1500');
    assert.equal(sold.items[0].product_barcode_snapshot, before.barcode);
    assert.equal(Object.hasOwn(sold.items[0], 'is_publish'), false);
    const receipt = await request(`businesses/${business}/sale-mutation-requests/${key}`);
    assert.deepEqual(receipt.sale, sold);
    const after = await lookup(active.barcode);
    assert.deepEqual([after.is_publish, after.stock], [true, 4]);

    const edited = await request(`products/${after.id}`, 'PUT', { expected_version: after.version, alias: 'PD-02 revised' });
    assert.deepEqual([edited.is_publish, edited.publication_version], [true, after.publication_version]);
    const unpublished = await change(edited, false);
    assert.equal(unpublished.is_publish, false);
    assert.equal(unpublished.version, edited.version);
    assert.equal((await checkout(edited).sale).total_amount, '1500');
    assert.equal((await lookup(active.barcode)).stock, 3);

    const history = await request(`product-logs?${new URLSearchParams({
      includes: 'false', 'q[product_id_eq]': active.id, 'q[s]': 'created_at desc',
    })}`);
    const audit = history.data
      .filter(event => event.event_type === 'publication')
      .map(({ is_publish, event_type, changed_fields }) => ({ is_publish, event_type, changed_fields }));
    assert.deepEqual(audit, [false, true].map(is_publish => ({
      is_publish, event_type: 'publication', changed_fields: ['is_publish'],
    })));
  });

  await check('inactive products remain outside POS and cannot be checked out in either publication state', async () => {
    const unpublished = await lookup(inactive.barcode);
    assert.equal(unpublished.is_active, false);
    for (const product of [unpublished, await change(unpublished, true)]) {
      assert.deepEqual((await catalog()).data.map(row => row.id), [active.id]);
      assert.equal((await checkout(product, 409).sale).message, 'business:sale_product_unavailable');
      assert.equal((await lookup(inactive.barcode)).stock, 5);
    }
  });
}
