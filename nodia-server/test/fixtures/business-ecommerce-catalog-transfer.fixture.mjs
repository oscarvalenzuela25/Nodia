import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { seedCatalogProducts } from './business-ecommerce-catalog.fixture.mjs';
import { seedEditorialProductImages } from './business-ecommerce-editorial.fixture.mjs';
import { startEditorialStorageFixture } from './business-ecommerce-editorial-storage.fixture.mjs';
import { expectResponse } from './business-ecommerce-public-catalog.fixture.mjs';

const migrationNames = [
  '1794260000000-CreateEcommerceStores',
  '1794270000000-CreateEcommerceDraftAndCategories',
  '1794280000000-CreateEcommerceProductCategories',
  '1794290000000-CreateEcommerceStorefrontBootstrap',
  '1794300000000-AddEcommerceStoreAdministration',
  '1794310000000-AddEcommerceDomainVerification',
  '1794320000000-CreateEcommerceCatalogDrafts',
  '1794330000000-CreateEcommerceEditorialPublications',
  '1794340000000-CreateEcommercePublicCatalog',
  '1794350000000-CreateEcommerceStorefrontContent',
  '1794360000000-CreateEcommerceCatalogTransfers',
];

function transferRoutes(send, fetchCsv, scope) {
  const path = '/ecommerce/stores/' + scope.storeId;
  const scopedPath = (suffix, params) =>
    path + suffix + '?' + new URLSearchParams({ businessId: scope.businessId, ...params });
  const read = (suffix, params, actor = scope.actor) => send('GET', scopedPath(suffix, params), actor);
  return {
    upload({ format, text, sourceAccountKey, key = randomUUID() }, actor = scope.actor) {
      const form = new FormData();
      form.set('businessId', scope.businessId);
      form.set('format', format);
      if (sourceAccountKey !== undefined) form.set('sourceAccountKey', sourceAccountKey);
      form.set('file', new Blob([text], { type: 'text/csv' }), 'catalogo.csv');
      return send('POST', path + '/imports', actor, form, { 'Idempotency-Key': key });
    },
    recent: () => read('/imports'),
    detail: id => read('/imports/' + id),
    groups: (id, params) => read('/imports/' + id + '/groups', params),
    confirm: (id, input, key = randomUUID(), actor = scope.actor) =>
      send('POST', path + '/imports/' + id + '/confirm', actor,
        { businessId: scope.businessId, ...input }, { 'Idempotency-Key': key }),
    listing: id => read('/listings/' + id),
    exportCatalog: () => fetchCsv(scopedPath('/catalog-exports', { format: 'nodia_catalog_v1' }), scope.actor),
    exportProducts: id => fetchCsv(scopedPath('/imports/' + id + '/products-csv'), scope.actor),
  };
}

export async function withCatalogTransferLab(run) {
  process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
  process.env.NODE_ENV = 'test';
  process.env.RATE_LIMIT_STORAGE = 'memory';
  const storage = await startEditorialStorageFixture();
  Object.assign(process.env, storage.env);

  try {
    const migrations = await Promise.all(migrationNames.map(async name => {
      const [stamp, migration] = name.split('-');
      return (await import('../../dist/migrations/' + name + '.js'))[migration + stamp];
    }));
    const { EcommerceModule } = await import('../../dist/ecommerce/ecommerce.module.js');
    const { CatalogImportWorker } = await import('../../dist/ecommerce/catalog-transfer/catalog-import.worker.js');
    const { withBusinessHttpLab } = await import('./business-cash-http.fixture.mjs');
    const business = randomUUID();
    const otherBusiness = randomUUID();

    await withBusinessHttpLab({
      database: 'ecommerce_transfer_test',
      marker: 'nodia_ecommerce_catalog_transfer_disposable',
      migrations, modules: [EcommerceModule], business, otherBusiness,
    }, async ({ source, startHttp }) => {
      await source.query('CREATE UNIQUE INDEX uq_business_collaborator_user ON business_collaborators(business_id,user_id)');
      await seedCatalogProducts(source, business, otherBusiness);
      await seedEditorialProductImages(source, storage, business, otherBusiness);
      await source.query(
        "UPDATE products SET code='leche-naranjo',name='Leche Bruma' WHERE id=4 AND business_id=$1",
        [otherBusiness],
      );
      await source.query(
        "INSERT INTO products(id,business_id,name,code,sale_price) VALUES (20,$1,'Café Bruma','cafe-naranjo',2125), "
        + "(21,$1,'Cesta Arena','CESTA-A',1234),(22,$1,'Cesta Oliva','CESTA-O',3210),"
        + "(30,$2,'Duplicado uno','DUPLICADO',1200),(31,$2,'Duplicado dos','DUPLICADO',1250),"
        + "(32,$2,'Jugo Naranjo','jugo',1110)",
        [otherBusiness, business],
      );
      const applied = await source.runMigrations();
      assert.equal(applied.length, migrations.length);

      let app;
      const authorization = new Map();
      const send = await startHttp({
        configureApp(configured) {
          app = configured;
          // The existing JSON harness creates real synthetic sessions. Retain only those credentials
          // in this process so the CSV download can use the same HTTP authorization.
          app.use('/api/v1/ecommerce/stores', (request, _response, next) => {
            const actor = request.headers['x-catalog-transfer-fixture-actor'];
            if (['1', '2'].includes(actor) && typeof request.headers.authorization === 'string') {
              authorization.set(actor, request.headers.authorization);
            }
            next();
          });
        },
      });
      const origin = await app.getUrl();
      const worker = app.get(CatalogImportWorker);
      // Exercise the actual worker in deterministic batches for race, rollback and revocation cases.
      await worker.onModuleDestroy();
      const fetchCsv = (path, actor) => {
        assert.ok(authorization.has(actor));
        return fetch(origin + '/api/v1' + path, {
          headers: { Authorization: authorization.get(actor) }, signal: AbortSignal.timeout(8_000),
        });
      };
      const createStore = async (businessId, displayName, actor) => {
        const accepted = expectResponse(await send('POST', '/ecommerce/stores', actor, {
          businessId, displayName, defaultLocale: 'es-CL', baseCurrency: 'CLP',
          timeZone: 'America/Santiago', templateKey: 'standard',
        }, {
          'Idempotency-Key': randomUUID(),
          'X-Catalog-Transfer-Fixture-Actor': actor,
        }), 201);
        const scope = { businessId, storeId: accepted.store.id, actor };
        return { ...scope, ...transferRoutes(send, fetchCsv, scope) };
      };
      const naranjo = await createStore(business, 'Almacén Naranjo', '1');
      const bruma = await createStore(otherBusiness, 'Casa Bruma', '2');
      await run({ source, storage, send, worker, naranjo, bruma });
    });
  } finally {
    await storage.close();
  }
}
