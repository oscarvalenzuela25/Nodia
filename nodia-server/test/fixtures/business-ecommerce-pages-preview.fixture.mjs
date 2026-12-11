import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { expectResponse, seedPublicCatalog, withPublicCatalogLab } from './business-ecommerce-public-catalog.fixture.mjs';

const host = 'nodia-ecommerce-pilot.pages.dev';
const [outputDirectory, ...extra] = process.argv.slice(2);
assert.ok(outputDirectory && !extra.length, 'Provide a new directory for the synthetic Pages preview.');

async function publishStore(scope) {
  const { draft } = expectResponse(await scope.admin.readDraft(), 200);
  const { draft: saved } = expectResponse(await scope.admin.saveDraft({
    expectedVersion: draft.version,
    sections: {
      ...draft.sections,
      home: { title: scope.home, text: scope.intro },
      products: { title: 'Productos', text: 'Despensa, bebidas y artículos de todos los días.' },
      about: { enabled: true, title: 'Nosotros', text: scope.displayName + ' es una tienda ficticia de prueba.' },
    },
    appearance: { background: scope.background, accent: scope.accent, logoId: null, heroId: null },
  }), 200);
  const status = expectResponse(await scope.admin.contentPublications(), 200);
  expectResponse(await scope.admin.changeContentPublication({
    action: 'publish', expectedVersion: saved.version, expectedStoreVersion: status.storeVersion,
    expectedPublicationRevision: '0',
  }), 201);
  const published = expectResponse(await scope.admin.contentPublications(), 200);
  expectResponse(await scope.admin.activate(published.storeVersion), 200);
}

const read = (directory, filename) => readFile(join(directory, filename), 'utf8');
const byPath = (exported, path) => exported.files.find((file) => file.path === path);
const sandboxParent = resolve(tmpdir());
const sandbox = await mkdtemp(join(sandboxParent, 'nodia-pages-preview-'));
assert.equal(dirname(sandbox), sandboxParent);
assert.ok(basename(sandbox).startsWith('nodia-pages-preview-'));

try {
  await withPublicCatalogLab(async ({ naranjo, bruma, worker, legacyImages, source, origin, rendererKey }) => {
    await publishStore(naranjo);
    await publishStore(bruma);
    const { milk } = await seedPublicCatalog({ naranjo, bruma, worker, legacyImages });
    await source.query(`UPDATE ecommerce_store_domains SET hostname=$1
      WHERE business_id=$2 AND store_id=$3 AND is_canonical`, [host, naranjo.businessId, naranjo.storeId]);

    process.env.NODIA_STOREFRONT_SERVER_ORIGIN = origin;
    process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;
    const { exportPagesPreview } = await import('../../../nodia-ecommerce/runtime/export-pages.mjs');
    const configuration = { host, expectedStoreId: naranjo.storeId, cacheDirectory: join(sandbox, 'cache') };
    const unowned = join(sandbox, 'unowned');
    await assert.rejects(exportPagesPreview({ ...configuration, expectedStoreId: bruma.storeId, outputDirectory: unowned }),
      /no resuelve a la tienda esperada/);
    await assert.rejects(exportPagesPreview({ ...configuration, host: 'unregistered.ecommerce.test', outputDirectory: unowned }),
      /no resuelve a la tienda esperada/);

    const candidate = resolve(outputDirectory);
    const start = performance.now();
    const initial = await exportPagesPreview({ ...configuration, outputDirectory: candidate });
    const initialMs = Math.round(performance.now() - start);
    assert.deepEqual(new Set(initial.routes), new Set([
      '/', '/productos', '/categorias/bebidas', '/productos/destacado', '/productos/leche', '/paginas/nosotros',
    ]));
    const home = await read(candidate, 'index.html');
    assert.match(home, /Almacén Naranjo/);
    assert.match(home, /href="\/productos"/);
    assert.match(home, /name="robots" content="noindex, nofollow"/);
    assert.doesNotMatch(home, /Casa Bruma|<a\b[^>]*href="https?:\/\//);
    assert.match(await read(candidate, '_headers'), /X-Robots-Tag: noindex, nofollow/);
    assert.match(await read(candidate, 'productos/leche.html'), /Leche entera/);
    assert.ok(initial.media.length > 0);
    assert.deepEqual(initial.reused, []);

    await source.query('UPDATE products SET sale_price=3199 WHERE id=1 AND business_id=$1', [naranjo.businessId]);
    const repricedPath = join(sandbox, 'repriced');
    const repriced = await exportPagesPreview({ ...configuration, outputDirectory: repricedPath });
    assert.match(await read(repricedPath, 'productos/leche.html'), /3[.\s]199/);
    assert.ok(repriced.rendered.includes('/productos/leche'));
    assert.ok(repriced.reused.includes('/productos/destacado'));
    assert.deepEqual(byPath(repriced, 'productos/destacado.html'), byPath(initial, 'productos/destacado.html'));

    const withdrawal = expectResponse(await naranjo.admin.publish(milk.id, milk.publication.listingVersion, 'withdraw'), 200);
    const withdrawnPath = join(sandbox, 'withdrawn');
    const withdrawn = await exportPagesPreview({ ...configuration, outputDirectory: withdrawnPath });
    assert.equal(withdrawn.revision, withdrawal.catalogRevision);
    assert.deepEqual(withdrawn.removed, ['/productos/leche']);
    assert.ok(byPath(withdrawn, 'categorias/bebidas.html'));
    assert.ok(withdrawn.reused.includes('/productos/destacado'));
    assert.doesNotMatch(await read(withdrawnPath, 'sitemap.xml'), /productos\/leche/);
    assert.equal(byPath(withdrawn, 'productos/leche.html'), undefined);
    assert.equal(initial.media.some((path) => byPath(withdrawn, path.slice(1))), false);
    assert.ok(byPath(withdrawn, '404.html'));

    console.log(JSON.stringify({
      ...initial, initialMs,
      repriced: { revision: repriced.revision, rendered: repriced.rendered, reused: repriced.reused },
      withdrawn: { revision: withdrawn.revision, rendered: withdrawn.rendered, reused: withdrawn.reused,
        removed: withdrawn.removed, removedMedia: initial.media.length - withdrawn.media.length },
      peakRssKiB: process.resourceUsage().maxRSS,
    }));
  }, { editorial: true });
} finally {
  await rm(sandbox, { recursive: true, force: true });
}
