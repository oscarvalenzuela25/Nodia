import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { seedCatalogProducts } from './business-ecommerce-catalog.fixture.mjs';
import { seedEditorialProductImages } from './business-ecommerce-editorial.fixture.mjs';
import { startEditorialStorageFixture } from './business-ecommerce-editorial-storage.fixture.mjs';

const migrationModules = [
  '1794260000000-CreateEcommerceStores',
  '1794270000000-CreateEcommerceDraftAndCategories',
  '1794280000000-CreateEcommerceProductCategories',
  '1794290000000-CreateEcommerceStorefrontBootstrap',
  '1794300000000-AddEcommerceStoreAdministration',
  '1794310000000-AddEcommerceDomainVerification',
  '1794320000000-CreateEcommerceCatalogDrafts',
  '1794330000000-CreateEcommerceEditorialPublications',
  '1794340000000-CreateEcommercePublicCatalog',
];

const prefix = '/ecommerce/storefront';
const requestKey = () => ({ 'Idempotency-Key': randomUUID() });

export function expectResponse(response, status, code) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  if (code) assert.equal(response.body.code, code);
  return response.body;
}

export function catalogAdministrator(send, scope) {
  const path = '/ecommerce/stores/' + scope.storeId;
  const read = (suffix, params) => send('GET',
    path + suffix + '?' + new URLSearchParams({ businessId: scope.businessId, ...params }), scope.actor);
  const write = (method, suffix, data, key = requestKey()) =>
    send(method, path + suffix, scope.actor, { businessId: scope.businessId, ...data }, key);
  return {
    activate: expectedVersion => write('POST', '/transitions', { expectedVersion, action: 'activate' }),
    readDraft: () => read('/content'),
    saveDraft: input => write('PUT', '/content/draft', input),
    previewContent: params => read('/content/preview', params),
    contentPublications: () => read('/content/publications'),
    changeContentPublication: (input, key) => write('POST', '/content/publications', input,
      key ? { 'Idempotency-Key': key } : undefined),
    contentReceipt: key => read('/receipts/' + key, { operation: 'publish_store_content' }),
    brandImages: params => read('/content/brand-images', params),
    brandImage: id => read('/content/brand-images/' + id),
    readListing: id => read('/listings/' + id),
    createListing: input => write('POST', '/listings', input),
    editListing: (id, input) => write('PUT', '/listings/' + id, input),
    publish: (id, expectedVersion, action = 'publish') =>
      write('POST', '/listings/' + id + '/publications', { expectedVersion, action }),
    addCategory: (name, slug) => write('POST', '/categories', { name, slug }),
    editCategory: (id, input) => write('PATCH', '/categories/' + id, input),
    assign: (productId, categoryIds) => send(
      'PUT', '/ecommerce/businesses/' + scope.businessId + '/products/' + productId + '/category-assignment',
      scope.actor, { storeId: scope.storeId, expectedVersion: '0', categoryIds }, requestKey(),
    ),
    reservePhoto: (id, expectedVersion, imageId) =>
      write('POST', '/listings/' + id + '/media-uploads', { expectedVersion, source: { kind: 'productImage', imageId } }),
    status: (id, uploadId) => read('/listings/' + id + '/media-uploads/' + uploadId),
    attach: (id, expectedVersion, mediaId) => write('PUT', '/listings/' + id + '/media', {
      expectedVersion, items: [{ mediaId, position: 1, altText: 'Portada de prueba de ' + scope.displayName }],
    }),
  };
}

async function createStore(source, send, scope, editorial) {
  const settings = {
    businessId: scope.businessId, displayName: scope.displayName, defaultLocale: 'es-CL',
    baseCurrency: 'CLP', timeZone: 'America/Santiago', templateKey: 'standard',
  };
  const { store } = expectResponse(await send('POST', '/ecommerce/stores', scope.actor, settings, requestKey()), 201);
  await source.query(`
    INSERT INTO ecommerce_store_domains(business_id,store_id,hostname,state,is_canonical)
    VALUES($1,$2,$3,'active',true)
  `, [scope.businessId, store.id, scope.host]);
  const result = { ...scope, storeId: store.id, initialStoreVersion: store.version };
  if (editorial) return { ...result, admin: catalogAdministrator(send, result) };
  expectResponse(await send('POST', '/ecommerce/stores/' + store.id + '/transitions', scope.actor, {
    businessId: scope.businessId, expectedVersion: store.version, action: 'activate',
  }, requestKey()), 200);
  const projection = {
    displayName: scope.displayName, locale: settings.defaultLocale, currency: settings.baseCurrency,
    timeZone: settings.timeZone, templateKey: 'standard', templateVersion: 1,
    theme: { background: scope.background, accent: scope.accent },
    content: {
      home: { title: scope.home, text: scope.intro },
      products: { title: 'Productos', text: scope.intro },
      about: scope.about ? { title: 'Nosotros', text: scope.about } : null,
    },
  };
  await source.query(`
    INSERT INTO ecommerce_storefront_publications(business_id,store_id,revision,projection)
    VALUES($1,$2,1,$3::jsonb)
  `, [scope.businessId, store.id, JSON.stringify(projection)]);
  return { ...result, admin: catalogAdministrator(send, result) };
}

export function simpleListing(slug, title, productId, summary = null) {
  return { slug, title, summary, options: [], variants: [{ productId, values: [] }] };
}

export async function publishFixtureListing(scope, worker, input, legacyImage) {
  const listing = expectResponse(await scope.admin.createListing(input), 201);
  let version = listing.version;
  if (legacyImage) {
    const reserve = expectResponse(await scope.admin.reservePhoto(listing.id, version, legacyImage.id), 201);
    for (let attempt = 0; attempt < 18; attempt++) {
      await worker.runNext();
      const status = expectResponse(await scope.admin.status(listing.id, reserve.uploadId), 200);
      if (status.state === 'ready') break;
      assert.ok(['pending', 'uploaded'].includes(status.state));
      await delay(100);
    }
    version = expectResponse(await scope.admin.attach(listing.id, version, reserve.uploadId), 200).listingVersion;
  }
  return { ...listing, publication: expectResponse(await scope.admin.publish(listing.id, version), 201) };
}

function versionedListing(slug, title, name, values) {
  return {
    slug, title, summary: 'Selección editorial de la tienda.',
    options: [{ name, optionRef: 'option', values: values.map(([, label], index) => ({ label, valueRef: 'v' + index })) }],
    variants: values.map(([productId], index) => ({ productId, values: [{ optionRef: 'option', valueRef: 'v' + index }] })),
  };
}

export async function seedPublicCatalog({ naranjo, bruma, worker, legacyImages }) {
  const bebidas = expectResponse(await naranjo.admin.addCategory('Bebidas', 'bebidas'), 201).category;
  const textiles = expectResponse(await bruma.admin.addCategory('Textiles', 'textiles'), 201).category;
  for (const productId of ['1', '2']) expectResponse(await naranjo.admin.assign(productId, [bebidas.id]), 200);
  for (const productId of ['4', '6']) expectResponse(await bruma.admin.assign(productId, [textiles.id]), 200);
  const milk = await publishFixtureListing(naranjo, worker, versionedListing(
    'leche', 'Leche entera', 'Presentación', [['1', '1 L'], ['2', '500 mL']],
  ), legacyImages[0]);
  const cushion = await publishFixtureListing(bruma, worker, versionedListing(
    'cojin', 'Funda de cojín', 'Color', [['4', 'Arena'], ['6', 'Oliva']],
  ), legacyImages[1]);
  await publishFixtureListing(naranjo, worker, simpleListing('destacado', 'Té negro en bolsitas', '7'));
  await publishFixtureListing(bruma, worker, simpleListing('destacado', 'Bandeja de madera', '8'));
  return { milk, cushion, bebidas, textiles };
}

export async function withPublicCatalogLab(run, { editorial = false, reference = false, extraMigrations = [] } = {}) {
  process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
  process.env.NODE_ENV = 'test';
  process.env.RATE_LIMIT_STORAGE = 'memory';
  const rendererKey = randomBytes(32).toString('hex');
  process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;
  const storage = await startEditorialStorageFixture();
  Object.assign(process.env, storage.env);
  try {
    const names = [
      ...migrationModules,
      ...(editorial ? ['1794350000000-CreateEcommerceStorefrontContent'] : []),
      ...(reference ? [
        '1794380000000-CreateEcommerceReferenceBusiness',
        '1794390000000-CreateEcommerceReferenceDemoScenarios',
      ] : []),
      ...extraMigrations,
    ];
    const migrations = await Promise.all(names.map(async name => {
      const parts = name.split('-');
      const module = await import('../../dist/migrations/' + name + '.js');
      return module[parts[1] + parts[0]];
    }));
    const { EcommerceModule } = await import('../../dist/ecommerce/ecommerce.module.js');
    const { EcommerceMediaWorker } = await import('../../dist/ecommerce/media/ecommerce-media.worker.js');
    const { withBusinessHttpLab } = await import('./business-cash-http.fixture.mjs');
    const business = randomUUID();
    const otherBusiness = randomUUID();
    await withBusinessHttpLab({
      database: 'ecommerce_public_catalog_test',
      marker: 'nodia_ecommerce_public_catalog_disposable',
      migrations,
      modules: [EcommerceModule],
      business,
      otherBusiness,
    }, async ({ source, startHttp }) => {
      await source.query('CREATE UNIQUE INDEX uq_business_collaborator_user ON business_collaborators(business_id,user_id)');
      if (reference) {
        await source.query(`
          ALTER TABLE module_groups ADD COLUMN key text;
          UPDATE module_groups SET key='general_settings' WHERE id=1;
          ALTER TABLE modules ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 2),
            ADD COLUMN icon text, ADD COLUMN sort_order integer, ADD UNIQUE (key);
          CREATE TABLE translations (
            source_entity text, source_id text, source_key text, locale text, value text, is_active boolean
          )
        `);
      }
      await seedCatalogProducts(source, business, otherBusiness);
      const legacyImages = await seedEditorialProductImages(source, storage, business, otherBusiness);
      await source.query(`UPDATE products SET name='Leche entera 500 mL',code='leche-500ml',sale_price=890,
        is_offer_enabled=false,offer_price=NULL WHERE id=2`);
      await source.query(`UPDATE products SET name='Funda de cojín Arena',code='cojin-arena',sale_price=14990 WHERE id=4`);
      await source.query(`
        INSERT INTO products(id,business_id,name,code,sale_price) VALUES
          (6,$2,'Funda de cojín Oliva','cojin-oliva',16990), (7,$1,'Té negro','te-25un',1790),
          (8,$2,'Bandeja de madera','bandeja',24990)
      `, [business, otherBusiness]);
      assert.equal((await source.runMigrations()).length, migrations.length);

      let app;
      let pauseAcknowledgements = false;
      const calls = [];
      const send = await startHttp({ configureApp: configured => {
        app = configured;
        app.use('/api/v1/ecommerce/storefront', (request, response, next) => {
          calls.push({ method: request.method, path: request.path, host: request.headers['x-nodia-storefront-host'] });
          if (pauseAcknowledgements && request.method === 'POST' && request.path === '/catalog/cache') {
            response.status(503).json({ code: 'CATALOG_UNAVAILABLE' });
          } else next();
        });
      } });
      const origin = await app.getUrl();
      const worker = app.get(EcommerceMediaWorker);
      const naranjo = await createStore(source, send, {
        businessId: business, actor: '1', host: 'a.ecommerce.test', displayName: 'Almacén Naranjo',
        home: 'Tu almacén de todos los días', intro: 'Abarrotes, bebidas, limpieza y cuidado personal.',
        background: '#fffaf3', accent: '#933e27',
      }, editorial);
      const bruma = await createStore(source, send, {
        businessId: otherBusiness, actor: '2', host: 'b.ecommerce.test', displayName: 'Casa Bruma',
        home: 'Objetos para tu casa', intro: 'Textiles y madera para el día a día.',
        about: 'Reunimos textiles y objetos de madera para acompañar lo cotidiano.',
        background: '#faf8f2', accent: '#404830',
      }, editorial);
      const reader = (scope, suffix, key = rendererKey, composition = editorial ? '2' : undefined) =>
        send('GET', prefix + suffix, null, undefined, {
          'X-Nodia-Storefront-Host': scope.host, 'X-Nodia-Storefront-Key': key,
          ...(composition && { 'X-Nodia-Storefront-Composition': composition }),
        });
      const acknowledge = (scope, revision, key = rendererKey) =>
        fetch(origin + '/api/v1' + prefix + '/catalog/cache', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json', 'X-Nodia-Storefront-Host': scope.host, 'X-Nodia-Storefront-Key': key,
          },
          body: JSON.stringify({ revision }),
          signal: AbortSignal.timeout(8000),
        });
      await run({ source, worker, reader, send, naranjo, bruma, origin, rendererKey, legacyImages, storage, calls, acknowledge,
        pauseAcknowledgements: value => { pauseAcknowledgements = value; } });
    });
  } finally {
    await storage.close();
  }
}
