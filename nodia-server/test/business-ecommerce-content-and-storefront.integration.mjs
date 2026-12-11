import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expectResponse, seedPublicCatalog, withPublicCatalogLab } from './fixtures/business-ecommerce-public-catalog.fixture.mjs';
import {
  readStorefrontDocument, warmStorefrontDocument, withStorefrontRuntime,
} from './fixtures/business-ecommerce-storefront-runtime.fixture.mjs';

const primaryFaq = '¿Cuándo abren?';

function editorialSections(scope) {
  return {
    home: { title: scope.home, text: scope.intro },
    products: { title: 'Productos', text: scope.intro },
    about: { enabled: Boolean(scope.about), title: 'Nosotros', text: scope.about ?? '' },
    contact: {
      enabled: !scope.about, title: 'Contacto', text: 'Atención del almacén.',
      email: 'naranjo@example.invalid', phone: '+56 9 1234 5678', address: 'Santiago', hours: 'Lunes a viernes',
    },
    faq: {
      enabled: !scope.about, title: 'Preguntas frecuentes',
      items: [{ id: randomUUID(), question: primaryFaq, answer: 'De lunes a viernes.' }],
    },
  };
}

const publicationStatus = async scope => expectResponse(await scope.admin.contentPublications(), 200);

const versionFields = status => ({
  expectedVersion: status.draftVersion,
  expectedStoreVersion: status.storeVersion,
  expectedPublicationRevision: status.current?.revision ?? '0',
});

function draftChange(scope, draft, sections = draft.sections, brand = {}) {
  return scope.admin.saveDraft({
    expectedVersion: draft.version, sections,
    appearance: { background: scope.background, accent: scope.accent, logoId: null, heroId: null, ...brand },
  });
}

async function publishInitial(scope, lab) {
  const status = await publicationStatus(scope);
  assert.equal(status.current, null);
  const initiallyEmpty = await scope.admin.previewContent({
    expectedVersion: status.draftVersion, expectedStoreVersion: status.storeVersion,
  });
  assert.match(initiallyEmpty.headers.get('cache-control'), /private, no-store/);
  assert.ok(Object.keys(expectResponse(initiallyEmpty, 200).issues).length > 0);
  expectResponse(await scope.admin.activate(status.storeVersion), 409, 'CONTENT_PUBLICATION_REQUIRED');
  expectResponse(await scope.admin.changeContentPublication({ action: 'publish', ...versionFields(status) }),
    409, 'CONTENT_NOT_READY');

  const { draft } = expectResponse(await scope.admin.readDraft(), 200);
  const saved = expectResponse(await draftChange(scope, draft, editorialSections(scope)), 200).draft;
  const outdated = { action: 'publish', ...versionFields(status) };
  expectResponse(await scope.admin.changeContentPublication(outdated), 409, 'VERSION_CONFLICT');
  const ready = await publicationStatus(scope);
  const preview = expectResponse(await scope.admin.previewContent({
    expectedVersion: saved.version, expectedStoreVersion: ready.storeVersion,
  }), 200);
  assert.equal(preview.draftVersion, saved.version);
  assert.equal(preview.projection.theme.accent, scope.accent);
  assert.equal(preview.projection.content.home.title, scope.home);
  assert.deepEqual(preview.issues, {});
  assert.deepEqual(preview.catalog, []);

  const input = { action: 'publish', ...versionFields(ready) };
  const key = randomUUID();
  const published = expectResponse(await scope.admin.changeContentPublication(input, key), 201);
  assert.equal(published.publication.draftVersion, saved.version);
  assert.deepEqual(expectResponse(await scope.admin.changeContentPublication(input, key), 201), published);
  assert.deepEqual(expectResponse(await scope.admin.contentReceipt(key), 200).receipt.result, published);
  expectResponse(await lab.reader(scope, '/bootstrap'), 404, 'STORE_NOT_FOUND');
  expectResponse(await scope.admin.activate((await publicationStatus(scope)).storeVersion), 200);
  return published.publication;
}

async function scopedBrand(lab) {
  const { naranjo, bruma, send, reader } = lab;
  const own = expectResponse(await naranjo.admin.brandImages({ limit: '1' }), 200).items[0];
  const other = expectResponse(await bruma.admin.brandImages({ limit: '1' }), 200).items[0];
  assert.ok(own.id && other.id && own.id !== other.id);
  expectResponse(await naranjo.admin.brandImage(other.id), 404, 'BRAND_IMAGE_NOT_FOUND');
  const privateResponse = await naranjo.admin.brandImage(own.id);
  const privateBytes = expectResponse(privateResponse, 200);
  assert.match(privateResponse.headers.get('cache-control'), /private, no-store/);
  assert.ok(Buffer.isBuffer(privateBytes));
  assert.deepEqual(privateBytes, expectResponse(await reader(naranjo, own.path), 200));

  const foreign = '/ecommerce/stores/' + naranjo.storeId + '/content/publications?businessId=' + naranjo.businessId;
  expectResponse(await send('GET', foreign, bruma.actor), 404);
  const { draft } = expectResponse(await naranjo.admin.readDraft(), 200);
  expectResponse(await draftChange(naranjo, draft, draft.sections, { heroId: other.id }), 404, 'BRAND_IMAGE_NOT_FOUND');
  const updated = expectResponse(await draftChange(naranjo, draft, draft.sections, { logoId: own.id, heroId: own.id }), 200).draft;
  const status = await publicationStatus(naranjo);
  const preview = expectResponse(await naranjo.admin.previewContent({
    expectedVersion: updated.version, expectedStoreVersion: status.storeVersion,
  }), 200);
  assert.equal(preview.projection.content.home.hero.path, own.path);
  assert.equal(preview.projection.theme.logo.path, own.path);
  assert.deepEqual(preview.catalog.map(item => item.title).sort(), ['Leche entera', 'Té negro en bolsitas']);
  assert.equal(expectResponse(await reader(naranjo, '/bootstrap'), 200).content.home.hero ?? null, null);
  return expectResponse(await naranjo.admin.changeContentPublication({ action: 'publish', ...versionFields(status) }), 201).publication;
}

async function verifyRevisionSwitch(lab, port, previous, brumaFirst, bebidas) {
  const { source, naranjo, bruma, reader, send } = lab;
  const a = path => readStorefrontDocument(port, naranjo.host, path);
  const b = path => readStorefrontDocument(port, bruma.host, path);
  const faq = '/paginas/preguntas-frecuentes';
  const contact = '/paginas/contacto';
  const about = '/paginas/nosotros';
  const homeA = await warmStorefrontDocument(a, '/', /Tu almacén de todos los días/);
  const homeB = await warmStorefrontDocument(b, '/', /Objetos para tu casa/);
  assert.match(homeA, /\/categorias\/bebidas/);
  assert.match(homeB, /\/categorias\/textiles/);
  assert.doesNotMatch(homeB, /naranjo@example.invalid/);
  const publicContent = expectResponse(await reader(naranjo, '/bootstrap'), 200).content;
  assert.ok(homeA.includes(publicContent.home.hero.path));
  await warmStorefrontDocument(a, faq, /Cuándo abren/);
  await warmStorefrontDocument(a, contact, /naranjo@example.invalid/);
  await warmStorefrontDocument(b, about, /textiles y objetos de madera/i);
  assert.equal((await b(faq)).status, 404);
  assert.equal((await a(about)).status, 404);
  const legacy = expectResponse(await reader(naranjo, '/bootstrap', lab.rendererKey, null), 200);
  assert.ok(!('faq' in legacy.content) && !('hero' in legacy.content.home) && !('logo' in legacy.theme));

  const { draft } = expectResponse(await naranjo.admin.readDraft(), 200);
  const sections = { ...draft.sections, faq: { ...draft.sections.faq, enabled: false },
    home: { title: 'La despensa de Naranjo', text: draft.sections.home.text } };
  expectResponse(await naranjo.admin.saveDraft({ expectedVersion: draft.version, sections }), 200);
  assert.equal((await a(faq)).headers['x-nodia-document-cache'], 'hit');
  const current = await publicationStatus(naranjo);
  const input = { action: 'publish', ...versionFields(current) };
  const key = randomUUID();
  await source.query(`
    CREATE FUNCTION fail_content_fixture_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'fixture content receipt failure'; END; $$;
    CREATE TRIGGER fail_content_fixture_receipt BEFORE INSERT ON ecommerce_admin_receipts
      FOR EACH ROW WHEN (NEW.operation='publish_store_content') EXECUTE FUNCTION fail_content_fixture_receipt();
  `);
  try {
    expectResponse(await naranjo.admin.changeContentPublication(input, key), 500);
    assert.equal((await publicationStatus(naranjo)).current.id, previous.id);
    assert.equal((await a(faq)).headers['x-nodia-document-cache'], 'hit');
  } finally {
    await source.query(`
      DROP TRIGGER fail_content_fixture_receipt ON ecommerce_admin_receipts;
      DROP FUNCTION fail_content_fixture_receipt();
    `);
  }

  const published = expectResponse(await naranjo.admin.changeContentPublication(input, key), 201).publication;
  assert.equal(BigInt(published.revision) - BigInt(previous.revision), 1n);
  assert.equal((await a(faq)).status, 404);
  assert.doesNotMatch((await a('/sitemap.xml')).body.toString(), /preguntas-frecuentes/);
  const revisedHome = (await a('/')).body.toString();
  assert.match(revisedHome, /La despensa de Naranjo/);
  assert.ok(revisedHome.includes(publicContent.home.hero.path));
  assert.equal((await b('/')).headers['x-nodia-document-cache'], 'hit');

  const restore = { action: 'restore', ...versionFields(await publicationStatus(naranjo)) };
  expectResponse(await naranjo.admin.changeContentPublication({ ...restore, targetRevisionId: brumaFirst.id }), 404);
  const restored = expectResponse(await naranjo.admin.changeContentPublication({
    ...restore, targetRevisionId: previous.id,
  }), 201).publication;
  assert.equal(BigInt(restored.revision) - BigInt(published.revision), 1n);
  assert.equal(restored.restoredFromId, previous.id);
  assert.match(await warmStorefrontDocument(a, faq, /Cuándo abren/), /https:\/\/a\.ecommerce\.test\/paginas\/preguntas-frecuentes/);
  assert.match((await a('/sitemap.xml')).body.toString(), /preguntas-frecuentes/);

  const homeBeforeCategory = await warmStorefrontDocument(a, '/', /\/categorias\/bebidas/);
  assert.match(homeBeforeCategory, /Bebidas/);
  expectResponse(await naranjo.admin.editCategory(bebidas.id, {
    expectedVersion: bebidas.version, name: 'Lácteos', slug: 'lacteos',
  }), 200);
  const homeAfterCategory = (await a('/')).body.toString();
  assert.match(homeAfterCategory, /\/categorias\/lacteos/);
  assert.doesNotMatch(homeAfterCategory, /\/categorias\/bebidas/);
  assert.equal((await b('/')).headers['x-nodia-document-cache'], 'hit');

  const alias = 'alias-a.ecommerce.test';
  const [domain] = await source.query(`
    INSERT INTO ecommerce_store_domains(business_id, store_id, hostname, state)
    VALUES ($1,$2,$3,'active') RETURNING id,version::text AS version
  `, [naranjo.businessId, naranjo.storeId, alias]);
  expectResponse(await send('POST', `/ecommerce/stores/${naranjo.storeId}/domains/${domain.id}/canonical`, naranjo.actor,
    { businessId: naranjo.businessId, expectedVersion: domain.version }, { 'Idempotency-Key': randomUUID() }), 200);
  const redirect = await a(faq);
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.location, 'https://' + alias + faq);
  const canonical = await readStorefrontDocument(port, alias, faq);
  assert.equal(canonical.status, 200);
  assert.ok(canonical.body.toString().includes('rel="canonical" href="https://' + alias + faq + '"'));
}

await withPublicCatalogLab(async lab => {
  const { naranjo, bruma } = lab;
  await publishInitial(naranjo, lab);
  const brumaFirst = await publishInitial(bruma, lab);
  const { bebidas } = await seedPublicCatalog(lab);
  const previous = await scopedBrand(lab);
  await withStorefrontRuntime(lab, port => verifyRevisionSwitch(lab, port, previous, brumaFirst, bebidas));
}, { editorial: true });

console.log('EC-F1-07/08: versioned store content, private previews, activation, scoped brand media and publication/restore on two compiled storefronts.');
