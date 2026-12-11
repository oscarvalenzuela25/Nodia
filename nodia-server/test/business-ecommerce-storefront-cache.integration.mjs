import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { expectResponse, seedPublicCatalog, withPublicCatalogLab } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';
import { readStorefrontDocument, warmStorefrontDocument, withStorefrontRuntime } from './fixtures/business-ecommerce-storefront-runtime.fixture.mjs';

await withPublicCatalogLab(async lab => {
  const { naranjo, bruma, reader, source, calls, pauseAcknowledgements } = lab;
  const { milk, cushion } = await seedPublicCatalog(lab);
  await withStorefrontRuntime(lab, async port => {
    const a = path => readStorefrontDocument(port, naranjo.host, path);
    const b = path => readStorefrontDocument(port, bruma.host, path);
    const homeA = await warmStorefrontDocument(a, '/', /Almacén Naranjo/);
    const homeB = await warmStorefrontDocument(b, '/', /Casa Bruma/);
    const assets = html => [...new Set(html.match(/\/assets\/[\w.-]+\.(?:js|css)/g))];
    assert.ok(assets(homeA).length > 0);
    assert.deepEqual(assets(homeA), assets(homeB), 'Both hosts use the same compiled assets');
    assert.ok(!homeA.includes(lab.rendererKey) && !homeB.includes(lab.rendererKey));

    const rowA = expectResponse(await reader(naranjo, '/listings/leche'), 200);
    const variant = rowA.variants[0].variantId;
    const anotherHostVariant = expectResponse(await reader(bruma, '/listings/cojin'), 200).variants[0].variantId;
    const htmlA = await warmStorefrontDocument(a, '/productos/leche?variante=' + variant, /Leche entera/);
    assert.match(htmlA, /https:\/\/a\.ecommerce\.test\/productos\/leche/);
    assert.match(htmlA, /application\/ld\+json/);
    assert.match(htmlA, /noindex/);
    assert.equal((await a('/productos/leche?variante=' + anotherHostVariant)).status, 404);
    await warmStorefrontDocument(a, '/productos/destacado', /Té negro en bolsitas/);
    await warmStorefrontDocument(b, '/productos/destacado', /Bandeja de madera/);
    await warmStorefrontDocument(b, '/productos/cojin', /Funda de cojín/);
    await warmStorefrontDocument(a, '/categorias/bebidas', /Leche entera/);
    assert.equal((await b('/categorias/bebidas')).status, 404);
    const search = await b('/buscar?q=cojin');
    assert.equal(search.status, 200);
    assert.match(search.body.toString(), /Funda de cojín/);
    assert.match(search.body.toString(), /noindex/);
    assert.equal(search.headers['x-nodia-document-cache'], undefined);
    assert.match(await warmStorefrontDocument(a, '/sitemap.xml', /productos\/leche/), /categorias\/bebidas/);
    assert.doesNotMatch((await b('/sitemap.xml')).body.toString(), /productos\/leche/);

    const detailReads = () => calls.filter(call => call.host === bruma.host && call.path === '/listings/cojin').length;
    const beforeReads = detailReads();
    const gatesBefore = calls.filter(call => call.host === bruma.host && call.path === '/catalog/cache' && call.method === 'GET').length;
    assert.equal((await b('/productos/cojin')).headers['x-nodia-document-cache'], 'hit');
    assert.equal(detailReads(), beforeReads);
    assert.ok(calls.filter(call => call.host === bruma.host && call.path === '/catalog/cache' && call.method === 'GET').length > gatesBefore);

    await source.query('UPDATE products SET sale_price=3199 WHERE id=1');
    const changed = await a('/productos/leche?variante=' + variant);
    assert.equal(changed.status, 200);
    assert.match(changed.body.toString(), /3[.\s]199/);
    assert.equal((await a('/productos/destacado')).headers['x-nodia-document-cache'], 'hit');
    assert.equal((await b('/productos/cojin')).headers['x-nodia-document-cache'], 'hit');
    assert.equal(detailReads(), beforeReads);

    pauseAcknowledgements(true);
    const withdrawn = expectResponse(await naranjo.admin.publish(milk.id, milk.publication.listingVersion, 'withdraw'), 200);
    assert.equal((await a('/productos/leche?variante=' + variant)).status, 404);
    assert.equal((await a(rowA.images[0].path)).status, 404);
    assert.doesNotMatch((await a('/sitemap.xml')).body.toString(), /productos\/leche/);
    assert.equal((await a('/')).headers['x-nodia-document-cache'], 'hit');
    const pending = () => source.query(`SELECT processed_at FROM ecommerce_outbox
      WHERE store_id=$1 AND revision=$2`, [naranjo.storeId, withdrawn.catalogRevision]);
    assert.deepEqual(await pending(), [{ processed_at: null }]);
    pauseAcknowledgements(false);
    for (let attempt = 0; attempt < 65 && !(await pending())[0].processed_at; attempt++) await delay(250);
    assert.ok((await pending())[0].processed_at, 'The next cache reconciliation acknowledges the withdrawal');

    await source.query(`UPDATE ecommerce_store_domains SET state='revoked',is_canonical=false,revoked_at=clock_timestamp()
      WHERE hostname=$1`, [naranjo.host]);
    assert.equal((await a('/')).status, 404);
    assert.equal((await b('/productos/cojin')).headers['x-nodia-document-cache'], 'hit');
    assert.equal(expectResponse(await reader(bruma, '/listings/cojin'), 200).id, cushion.id);
  });
});

console.log('EC-F1-05: one compiled storefront build, host-scoped hits, selective regeneration, delayed acknowledgement and retirement.');
