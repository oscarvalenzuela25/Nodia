// Compiled Server lab with real migrations, merchant sessions, publications and inventory.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { businessAccessTestSession } from './business-access.fixture.mjs';
import {
  catalogAdministrator, expectResponse, publishFixtureListing, simpleListing,
} from './business-ecommerce-public-catalog.fixture.mjs';

export async function seedActors(source) {
  await source.query(`
    INSERT INTO users(id,email,name)
      SELECT id,id::text || '@example.invalid','Synthetic actor' FROM generate_series(1,4) AS id;
    WITH group_id AS (
      INSERT INTO module_groups(key,sort_order) VALUES('inventory-test',100) RETURNING id
    ), module_id AS (
      INSERT INTO modules(module_group_id,key,link,sort_order)
        SELECT id,'inventory-test','/business',100 FROM group_id RETURNING id
    )
    INSERT INTO user_modules(user_id,module_id) SELECT u.id,m.id FROM users u CROSS JOIN module_id m WHERE u.id IN (1,2,4);
    INSERT INTO roles(key) VALUES ('super_admin') ON CONFLICT DO NOTHING;
    INSERT INTO user_roles(user_id,role_id) SELECT 3,id FROM roles WHERE key='super_admin';
  `);
  for (const id of ['1', '2', '3', '4']) {
    await source.query(`INSERT INTO auth_sessions(public_id,user_id,refresh_token_hash,expires_at)
      VALUES($1,$2,$3,clock_timestamp()+interval '1 day')`,
    [businessAccessTestSession(id), id, randomBytes(32).toString('hex')]);
  }
}

export async function createShop(source, send, actor, name, rendererKey, support) {
  const businessId = randomUUID();
  const host = name + '-inventory.example.test';
  await source.query('INSERT INTO businesses(id,name,owner_id) VALUES($1,$2,$3)', [businessId, name, actor]);
  const { store } = expectResponse(await send('POST', '/ecommerce/stores', actor, {
    businessId, displayName: name, defaultLocale: 'es-CL', baseCurrency: 'CLP',
    timeZone: 'America/Santiago', templateKey: 'standard',
  }, { 'Idempotency-Key': randomUUID() }), 201);
  await source.query(`INSERT INTO ecommerce_store_domains(business_id,store_id,hostname,state,is_canonical)
    VALUES ($1,$2,$3,'active',true)`, [businessId, store.id, host]);
  const scope = { businessId, storeId: store.id };
  const admin = catalogAdministrator(send, { ...scope, actor });
  const { draft } = expectResponse(await admin.readDraft(), 200);
  expectResponse(await admin.saveDraft({
    expectedVersion: draft.version, appearance: draft.appearance,
    sections: {
      ...draft.sections, home: { title: name, text: 'Inventory lab' },
      products: { title: 'Products', text: 'Inventory lab products' },
      ...(support && { contact: { enabled: true, title: 'Contacto', text: 'Soporte del laboratorio',
        email: support, phone: '', address: '', hours: '' } }),
    },
  }), 200);
  const publication = expectResponse(await admin.contentPublications(), 200);
  expectResponse(await admin.changeContentPublication({
    action: 'publish', expectedVersion: publication.draftVersion,
    expectedStoreVersion: publication.storeVersion, expectedPublicationRevision: '0',
  }), 201);
  const path = '/ecommerce/stores/' + store.id;
  const current = () => send('GET', path + '?businessId=' + businessId, actor);
  const state = expectResponse(await current(), 200);
  assert.equal(expectResponse(await admin.activate(state.store.version), 200).store.state, 'active');
  const viewer = { 'X-Nodia-Storefront-Host': host, 'X-Nodia-Storefront-Key': rendererKey };
  const bootstrap = expectResponse(await send('GET', '/ecommerce/storefront/bootstrap', null, undefined, viewer), 200);
  assert.equal(bootstrap.acceptsNewOrders, false);
  return { source, send, actor, scope, path, current, viewer, admin };
}

export async function publishedProduct(shop, code, { base = 1200, units = 1, offer } = {}) {
  const { source, send, actor, scope: { businessId, storeId } } = shop;
  const product = expectResponse(await send('POST', '/products', actor, {
    business_id: businessId, code, name: code, cost_price: 100, cost_price_tax: 119,
    sale_price: base, track_stock: true, stock: units, measurement_unit: 'unit', allow_zero_stock_sales: false,
    ...(offer === undefined ? {} : { offer_price: offer, is_offer_enabled: true }),
  }), 201);
  const productId = String(product.id);
  const [original] = await source.query('SELECT version,publication_version FROM products WHERE id=$1', [productId]);
  expectResponse(await send('PUT', '/businesses/' + businessId + '/products/' + productId + '/detail', actor, {
    request_key: randomUUID(), expected_version: original.version, expected_publication_version: original.publication_version,
    changes: { is_publish: true }, image_ids: [],
  }), 200);
  const listing = await publishFixtureListing(shop, undefined, simpleListing(code, 'SKU ' + code, productId));
  const [{ variantId }] = await source.query(`SELECT variant_id AS "variantId" FROM ecommerce_public_variants
    WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND product_id=$4`,
  [businessId, storeId, listing.id, productId]);
  return { productId, variantId };
}
