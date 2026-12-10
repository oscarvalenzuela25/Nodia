import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';

const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { CreateEcommerceStores1794260000000 } =
  await import('../dist/migrations/1794260000000-CreateEcommerceStores.js');
const { CreateEcommerceDraftAndCategories1794270000000 } =
  await import('../dist/migrations/1794270000000-CreateEcommerceDraftAndCategories.js');
const { CreateEcommerceProductCategories1794280000000 } =
  await import('../dist/migrations/1794280000000-CreateEcommerceProductCategories.js');
const { ECOMMERCE_DRAFT_HTTP_PATH, ecommerceDraftBodyParser } =
  await import('../dist/ecommerce/ecommerce-body-parser.js');
const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');

const business = randomUUID();
const otherBusiness = randomUUID();
const endpoint = '/ecommerce/stores';
const names = { a: 'Almacén Naranjo', b: 'Casa Bruma' };
const storeInput = (businessId, displayName) => ({
  businessId, displayName, defaultLocale: 'es-CL', baseCurrency: 'CLP',
  timeZone: 'America/Santiago', templateKey: 'standard',
});

function expectStatus(response, status) {
  const failure = response.status === status ? undefined : JSON.stringify(response.body);
  assert.equal(response.status, status, failure);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  return response.body;
}

function expectError(response, status, code) {
  const body = expectStatus(response, status);
  assert.equal(body.code, code, JSON.stringify(body));
  assert.match(body.correlationId, /^[0-9a-f-]{36}$/);
  return body;
}

const intent = (send, method, path, body, actor = '1', key = randomUUID()) =>
  send(method, path, actor, body, { 'Idempotency-Key': key });

function storeRoutes(store) {
  const base = endpoint + '/' + store.id;
  const query = '?businessId=' + store.businessId;
  return {
    content: base + '/content' + query,
    draft: base + '/content/draft',
    categories: base + '/categories',
    list: parameters => base + '/categories' + query + (parameters ? '&' + parameters : ''),
    receipt: (key, operation) => base + '/receipts/' + key + query + '&operation=' + operation,
  };
}

async function preparePreviousSchema(source) {
  await source.query(`
    CREATE TABLE products (
      id bigint PRIMARY KEY,
      business_id uuid NOT NULL REFERENCES businesses(id),
      name text NOT NULL,
      stock numeric(14,3) NOT NULL,
      sale_price numeric(14,2) NOT NULL,
      is_active boolean NOT NULL DEFAULT true,
      is_publish boolean NOT NULL DEFAULT false,
      version integer NOT NULL DEFAULT 4,
      publication_version integer NOT NULL DEFAULT 7,
      UNIQUE (business_id, id)
    )
  `);
  await source.query(
    'INSERT INTO products(id,business_id,name,stock,sale_price) VALUES (1,$1,$2,5,1490),(2,$1,$3,2,2200),(3,$4,$5,4,1950)',
    [business, 'Arroz Naranjo', 'Jugo Naranjo', otherBusiness, 'Arroz Bruma'],
  );
  const products = await source.query('SELECT * FROM products ORDER BY id');
  const businesses = await source.query('SELECT * FROM businesses ORDER BY id');

  // Rehearse the release sequence with an existing EC-F0-08 identity.
  const expansion = source.migrations.splice(1);
  assert.equal((await source.runMigrations()).length, 1);
  const [legacyStore] = await source.query(
    'INSERT INTO ecommerce_stores (business_id, display_name) VALUES ($1,$2) RETURNING id',
    [business, names.a],
  );
  source.migrations.push(...expansion);
  assert.equal((await source.runMigrations()).length, 2);
  assert.equal((await source.runMigrations()).length, 0);
  await source.undoLastMigration();
  await source.undoLastMigration();
  assert.deepEqual(await source.query('SELECT id FROM ecommerce_stores'), [legacyStore]);
  assert.deepEqual(await source.query('SELECT * FROM products ORDER BY id'), products);
  assert.deepEqual(await source.query('SELECT * FROM businesses ORDER BY id'), businesses);
  assert.equal((await source.runMigrations()).length, 2);
  return { legacyStore, products, businesses };
}

async function configureAndEditDraft(send, legacyStore) {
  const legacyRoute = storeRoutes({ id: legacyStore.id, businessId: business });
  assert.deepEqual(expectStatus(await send('GET', legacyRoute.content), 200), { draft: null });
  const invalidConfig = { ...storeInput(business, names.a), timeZone: 'invalid-time-zone' };
  const invalidTimeZone = expectError(await intent(send, 'POST', endpoint, invalidConfig), 400, 'INVALID_INPUT');
  assert.ok(invalidTimeZone.fields.timeZone);
  expectError(await send('POST', endpoint, '1', storeInput(business, names.a)), 400, 'INVALID_INPUT');

  const firstKey = randomUUID();
  const configuration = storeInput(business, names.a);
  const creationReceipt = endpoint + '/creation-receipts/' + firstKey + '?businessId=' + business;
  assert.deepEqual(expectStatus(await send('GET', creationReceipt), 200), { receipt: null });
  const created = expectStatus(await intent(send, 'POST', endpoint, configuration, '1', firstKey), 201);
  assert.equal(created.store.id, legacyStore.id);
  assert.equal(created.store.state, 'draft');
  assert.equal(created.draft.version, '1');
  assert.equal(created.draft.templateVersion, 1);
  for (const section of ['about', 'contact', 'faq']) {
    assert.equal(created.draft.sections[section].enabled, false);
  }
  for (const section of ['home', 'products']) {
    assert.equal(Object.hasOwn(created.draft.sections[section], 'enabled'), false);
  }
  assert.deepEqual(expectStatus(await send('GET', creationReceipt), 200), {
    receipt: { requestKey: firstKey, operation: 'create_store', result: created },
  });
  assert.deepEqual(expectStatus(await send('GET', creationReceipt, '3'), 200), { receipt: null });
  assert.deepEqual(expectStatus(await intent(send, 'POST', endpoint, configuration, '1', firstKey), 201), created);
  expectError(await intent(send, 'POST', endpoint, { ...configuration, displayName: 'Otro nombre' }, '1', firstKey), 409, 'IDEMPOTENCY_KEY_REUSED');
  expectError(await intent(send, 'POST', endpoint, configuration), 409, 'STORE_ALREADY_CONFIGURED');

  const createRace = await Promise.all([
    intent(send, 'POST', endpoint, storeInput(otherBusiness, names.b), '3'),
    intent(send, 'POST', endpoint, storeInput(otherBusiness, names.b), '2'),
  ]);
  assert.deepEqual(createRace.map(response => response.status).sort(), [201, 409]);
  assert.equal(createRace.find(response => response.status === 409).body.code, 'STORE_ALREADY_CONFIGURED');
  const other = expectStatus(createRace.find(response => response.status === 201), 201);
  const a = storeRoutes(created.store);
  const b = storeRoutes(other.store);
  expectError(await send('GET', b.content), 404, 'RESOURCE_NOT_FOUND');
  assert.equal(expectStatus(await send('GET', b.content, '2'), 200).draft.version, '1');

  const sections = structuredClone(created.draft.sections);
  sections.home.title = 'Tu almacén de todos los días';
  sections.products.text = 'Catálogo de muestra';
  sections.about = { enabled: true, title: 'Nosotros', text: 'Texto que se conserva' };
  sections.contact.email = 'contacto@example.invalid';
  sections.contact.phone = '+56 2 2234 5678';
  sections.faq = { enabled: true, title: 'Preguntas frecuentes', items: [
    { id: randomUUID(), question: '¿Horario?', answer: 'De lunes a sábado.' },
    { id: randomUUID(), question: '¿Reserva?', answer: 'Consultar en tienda.' },
  ] };
  const input = { businessId: business, expectedVersion: '1', sections };
  const invalidSections = structuredClone(sections);
  invalidSections.contact.email = 'correo-inválido';
  const invalid = expectError(await intent(send, 'PUT', a.draft, { ...input, sections: invalidSections }), 400, 'INVALID_INPUT');
  assert.ok(invalid.fields['sections.contact.email']);
  invalidSections.contact.email = '';
  invalidSections.home.enabled = false;
  expectError(await intent(send, 'PUT', a.draft, { ...input, sections: invalidSections }), 400, 'INVALID_INPUT');

  const saveKey = randomUUID();
  const saved = expectStatus(await intent(send, 'PUT', a.draft, input, '1', saveKey), 200);
  assert.deepEqual(saved.draft.sections, sections);
  assert.equal(saved.draft.version, '2');
  assert.deepEqual(expectStatus(await send('GET', a.receipt(saveKey, 'save_draft')), 200).receipt?.result, saved);
  expectError(await intent(send, 'PUT', a.draft, input), 409, 'VERSION_CONFLICT');

  const changed = structuredClone(sections);
  changed.about.enabled = false;
  changed.faq.items.reverse();
  const secondSave = expectStatus(await intent(send, 'PUT', a.draft, {
    businessId: business, expectedVersion: '2', sections: changed,
  }), 200);
  assert.equal(secondSave.draft.version, '3');
  assert.deepEqual(expectStatus(await send('GET', a.content), 200).draft.sections, changed);
  assert.deepEqual(expectStatus(await send('GET', b.content, '2'), 200).draft, other.draft);
  assert.deepEqual(expectStatus(await intent(send, 'PUT', a.draft, input, '1', saveKey), 200), saved);
  assert.equal(expectStatus(await send('GET', a.content), 200).draft.version, '3');

  const completeSections = structuredClone(other.draft.sections);
  completeSections.faq.items = Array.from({ length: 50 }, (_, index) => ({
    id: randomUUID(), question: 'Pregunta ' + index, answer: '🌿'.repeat(1950),
  }));
  const fullDraft = { businessId: otherBusiness, expectedVersion: '1', sections: completeSections };
  assert.ok(Buffer.byteLength(JSON.stringify(fullDraft)) > 100 * 1024);
  assert.equal(expectStatus(await intent(send, 'PUT', b.draft, fullDraft, '2'), 200).draft.sections.faq.items.length, 50);
  completeSections.faq.items[0].answer = '🌿'.repeat(160000);
  expectError(await intent(send, 'PUT', b.draft, { ...fullDraft, expectedVersion: '2' }, '2'), 413, 'INPUT_TOO_LARGE');

  return { a, b, store: created.store };
}

async function verifyCategoriesAndAssignments(send, { a, b, store }) {
  const assignment = '/ecommerce/businesses/' + business + '/products/1/category-assignment';
  const secondAssignment = assignment.replace('/products/1/', '/products/2/');
  expectError(await send('GET', assignment.replace('/products/1/', '/products/3/')), 404, 'RESOURCE_NOT_FOUND');
  expectError(await send('GET', assignment, '2'), 404, 'RESOURCE_NOT_FOUND');
  const groceries = expectStatus(await intent(send, 'POST', a.categories, {
    businessId: business, name: 'Abarrotes', slug: 'abarrotes',
  }), 201).category;
  const drinks = expectStatus(await intent(send, 'POST', a.categories, {
    businessId: business, name: 'Bebidas', slug: 'bebidas',
  }), 201).category;
  const foreign = expectStatus(await intent(send, 'POST', b.categories, {
    businessId: otherBusiness, name: 'Bebidas', slug: 'bebidas',
  }, '2'), 201).category;
  expectError(await intent(send, 'POST', a.categories, {
    businessId: business, name: 'Otro nombre', slug: 'bebidas',
  }), 409, 'SLUG_CONFLICT');

  const list = expectStatus(await send('GET', a.list('limit=1')), 200);
  assert.equal(list.items.length, 1);
  assert.ok(list.nextCursor);
  const next = expectStatus(await send('GET', a.list('limit=1&cursor=' + encodeURIComponent(list.nextCursor))), 200);
  assert.equal(next.items.length, 1);
  assert.notEqual(next.items[0].id, list.items[0].id);
  assert.equal(next.nextCursor, null);
  assert.deepEqual(expectStatus(await send('GET', a.list('search=bebi')), 200).items.map(item => item.id), [drinks.id]);

  const initial = expectStatus(await send('GET', assignment), 200);
  assert.equal(initial.version, '0');
  assert.deepEqual(initial.selected, []);
  const invalidAssignment = { storeId: store.id, expectedVersion: '0', categoryIds: [foreign.id] };
  expectStatus(await intent(send, 'PUT', assignment, invalidAssignment), 404);
  const ids = [groceries.id, drinks.id];
  const input = { ...invalidAssignment, categoryIds: ids };
  const key = randomUUID();
  const saved = expectStatus(await intent(send, 'PUT', assignment, input, '1', key), 200);
  assert.equal(saved.version, '1');
  assert.deepEqual(saved.selected.map(item => item.id).sort(), [...ids].sort());
  const search = expectStatus(await send('GET', assignment + '?search=sin-resultados&limit=1'), 200);
  assert.deepEqual(search.items, []);
  assert.deepEqual(search.selected.map(item => item.id).sort(), [...ids].sort());
  assert.deepEqual(expectStatus(await send('GET', a.receipt(key, 'assign_product_categories')), 200).receipt?.result, saved);

  const editPath = a.categories + '/' + drinks.id;
  const category = expectStatus(await intent(send, 'PATCH', editPath, {
    businessId: business, expectedVersion: drinks.version, name: 'Bebidas frías', slug: 'bebidas-frias',
  }), 200).category;
  assert.equal(category.name, 'Bebidas frías');
  assert.equal(category.hasAssignments, true);
  const transition = { businessId: business, expectedVersion: category.version, isActive: false };
  const reasonRequired = await intent(send, 'PATCH', editPath + '/status', transition);
  assert.equal(reasonRequired.body.code, 'REASON_REQUIRED', JSON.stringify(reasonRequired.body));
  const archived = expectStatus(await intent(send, 'PATCH', editPath + '/status', { ...transition, reason: 'Pausa de temporada' }), 200).category;
  assert.equal(archived.isActive, false);
  const selectedAfterArchive = expectStatus(await send('GET', assignment), 200);
  assert.equal(selectedAfterArchive.selected.find(item => item.id === drinks.id).isActive, false);
  assert.ok(!selectedAfterArchive.items.some(item => item.id === drinks.id));
  assert.deepEqual(expectStatus(await send('GET', a.list('status=inactive')), 200).items.map(item => item.id), [drinks.id]);
  expectError(await intent(send, 'PUT', secondAssignment, {
    storeId: store.id, expectedVersion: '0', categoryIds: [drinks.id],
  }), 409, 'CATEGORY_INACTIVE');

  const resaved = expectStatus(await intent(send, 'PUT', assignment, { ...input, expectedVersion: '1' }), 200);
  assert.deepEqual(resaved.selected.map(item => item.id).sort(), [...ids].sort());
  const race = await Promise.all([
    intent(send, 'PUT', assignment, { storeId: store.id, expectedVersion: resaved.version, categoryIds: [groceries.id] }),
    intent(send, 'PUT', assignment, { storeId: store.id, expectedVersion: resaved.version, categoryIds: [] }),
  ]);
  assert.deepEqual(race.map(response => response.status).sort(), [200, 409]);
  assert.equal(race.find(response => response.status === 409).body.code, 'VERSION_CONFLICT');
  assert.deepEqual(expectStatus(await intent(send, 'PUT', assignment, input, '1', key), 200), saved);
  assert.ok(!expectStatus(await send('GET', assignment), 200).selected.some(item => item.id === drinks.id));
  const active = expectStatus(await intent(send, 'PATCH', editPath + '/status', {
    businessId: business, expectedVersion: archived.version, isActive: true,
  }), 200).category;
  assert.equal(active.isActive, true);
  assert.ok(expectStatus(await send('GET', secondAssignment), 200).items.some(item => item.id === drinks.id));

  const [assignWhileArchiving, archiveWhileAssigning] = await Promise.all([
    intent(send, 'PUT', secondAssignment, { storeId: store.id, expectedVersion: '0', categoryIds: [drinks.id] }),
    intent(send, 'PATCH', editPath + '/status', {
      businessId: business, expectedVersion: active.version, isActive: false, reason: 'Archivo concurrente',
    }),
  ]);
  expectStatus(archiveWhileAssigning, 200);
  const concurrent = expectStatus(await send('GET', secondAssignment), 200);
  if (assignWhileArchiving.status === 200) {
    assert.deepEqual(concurrent.selected.map(item => [item.id, item.isActive]), [[drinks.id, false]]);
  } else {
    expectError(assignWhileArchiving, 409, 'CATEGORY_INACTIVE');
    assert.deepEqual(concurrent.selected, []);
  }
}

await withBusinessHttpLab(
  {
    database: 'market_ecommerce_draft_test',
    marker: 'nodia_market_ecommerce_draft_test_disposable',
    migrations: [
      CreateEcommerceStores1794260000000,
      CreateEcommerceDraftAndCategories1794270000000,
      CreateEcommerceProductCategories1794280000000,
    ],
    modules: [EcommerceModule],
    business,
    otherBusiness,
  },
  async ({ source, startHttp }) => {
    const before = await preparePreviousSchema(source);
    const send = await startHttp({
      configureApp: app => app.use(ECOMMERCE_DRAFT_HTTP_PATH, ecommerceDraftBodyParser),
    });
    const secondAssignment = '/ecommerce/businesses/' + otherBusiness + '/products/3/category-assignment';
    assert.equal(expectStatus(await send('GET', secondAssignment, '2'), 200).storeId, null);

    const stores = await configureAndEditDraft(send, before.legacyStore);
    await verifyCategoriesAndAssignments(send, stores);
    assert.deepEqual(await source.query('SELECT * FROM products ORDER BY id'), before.products);
    assert.deepEqual(await source.query('SELECT * FROM businesses ORDER BY id'), before.businesses);
    await assert.rejects(source.undoLastMigration(), /rollback_would_lose_assignments/);
    await assert.rejects(source.transaction(manager =>
      new CreateEcommerceDraftAndCategories1794270000000().down(manager.queryRunner)
    ), /draft_rollback_would_lose_data/);

    await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [business]);
    await source.query('INSERT INTO user_modules(user_id,module_id) VALUES(4,1)');
    expectError(await send('GET', stores.a.content, '4'), 404, 'RESOURCE_NOT_FOUND');
    expectError(await send('GET', stores.a.content, null), 401, 'SESSION_EXPIRED');
    await source.query('UPDATE businesses SET owner_id=2 WHERE id=$1', [business]);
    expectError(await send('GET', stores.a.content), 404, 'RESOURCE_NOT_FOUND');
    expectError(await intent(send, 'POST', stores.a.categories, {
      businessId: business, name: 'Revocado', slug: 'revocado',
    }), 404, 'RESOURCE_NOT_FOUND');
    assert.equal(expectStatus(await send('GET', stores.a.content, '2'), 200).draft.version, '3');
  },
);

console.log('EC-F0-09: store setup, versioned draft, archive/reactivate, assignment, lost-response receipts and upgrade verified with Nest and PostgreSQL 16.');
