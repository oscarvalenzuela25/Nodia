import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { CatalogDocumentCache } from "./catalog-document-cache.mjs";
import { catalogInvalidation, createCatalogCacheClient, preparedDocument, privateCache } from "./catalog-cache-policy.mjs";

const naranjo = "a.ecommerce.test";
const bruma = "b.ecommerce.test";
const shared = "/productos/harina";
const intact = "/productos/te";
const variant = shared + "?variante=bd4ea077-872b-4601-aca3-9f1fee175750";
const home = "/";
const catalog = "/productos?page=2";
const sitemap = "/sitemap.xml";

test("invalidates the published collection and discovery without caching filtered URLs", () => {
  const before = controlledScope(naranjo, "6");
  const current = controlledScope(naranjo, "7");
  const invalidates = catalogInvalidation(before, current, [
    { revision: "7", kind: "catalog.collection_changed", slug: "seleccion", previousSlug: "para-la-once" },
  ]);
  assert.equal(invalidates("/colecciones/para-la-once"), true);
  assert.equal(invalidates("/colecciones/seleccion?page=2"), true);
  assert.equal(invalidates("/colecciones/otra"), false);
  assert.equal(invalidates("/productos"), true);
  assert.equal(invalidates("/sitemap.xml"), true);
  assert.equal(invalidates("/"), false);
  assert.equal(preparedDocument("/colecciones/seleccion?f.marca=campo-claro"), null);
  assert.equal(preparedDocument("/catalogo/lote?path=%2Fproductos"), null);
});

function controlledScope(host, catalogRevision = "1") {
  return {
    host,
    storeId: host === naranjo ? "77b3456f-6b5c-4294-bc20-ea14417b0c70" : "36f28194-35e5-4dcf-bd30-78007aa8852c",
    locale: "es-CL",
    currency: "CLP",
    catalogRevision,
    contentRevision: "4",
    storeVersion: "9",
  };
}

async function fixture(t, { beforeRender, afterRead } = {}) {
  const directory = await mkdtemp(join(tmpdir(), "nodia-catalog-test-"));
  const scopes = new Map([[naranjo, controlledScope(naranjo)], [bruma, controlledScope(bruma)]]);
  const names = new Map([[naranjo, "Almacén Naranjo"], [bruma, "Casa Bruma"]]);
  const changes = new Map([[naranjo, []], [bruma, []]]);
  const revoked = new Set();
  const unavailable = new Set();
  const withdrawn = new Set();
  const rendered = [];
  const reads = [];
  const attempts = [];
  const caches = [];
  const acknowledgeOnceUnavailable = new Set();
  const revision = {
    async read(host, since) {
      reads.push({ host, since });
      if (revoked.has(host)) return { status: 404 };
      if (unavailable.has(host)) return { status: 503 };
      const observed = {
        status: 200,
        scope: scopes.get(host),
        changes: since === undefined ? null : changes.get(host).filter((event) => BigInt(event.revision) > BigInt(since)),
      };
      afterRead?.({ host, since });
      return observed;
    },
    async acknowledge(host, revision) {
      attempts.push({ host, revision });
      return !acknowledgeOnceUnavailable.delete(host);
    },
  };
  const render = async (request) => {
    const url = new URL(request.url);
    const host = url.hostname;
    const target = url.pathname + url.search;
    const epoch = scopes.get(host).catalogRevision;
    const missing = target.startsWith(shared) && withdrawn.has(host);
    rendered.push({ host, target, epoch });
    await beforeRender?.({ host, target, epoch });
    if (missing) return new Response("Retirada", { status: 404 });
    const body = names.get(host) + " · " + target + " · " + epoch;
    return new Response(body, { headers: { "Content-Type": target === sitemap ? "application/xml" : "text/html" } });
  };

  function create(build = "test-build") {
    const cache = new CatalogDocumentCache({ directory, build, revision, render });
    caches.push(cache);
    return cache;
  }

  t.after(async () => {
    for (const cache of caches) {
      await cache.sweep();
      await cache.sweep();
    }
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
    assert.match(basename(directory), /^nodia-catalog-test-[a-zA-Z0-9]+$/);
    await rm(directory, { recursive: true, force: true });
  });

  function commit(host, kind, extra) {
    const next = (BigInt(scopes.get(host).catalogRevision) + 1n).toString();
    scopes.set(host, { ...scopes.get(host), catalogRevision: next });
    changes.get(host).push({ revision: next, kind, ...extra });
  }

  return { create, scopes, revoked, unavailable, withdrawn, acknowledgeOnceUnavailable, rendered, reads, attempts, commit };
}

function load(cache, host, target) {
  return cache.request(new URL("https://" + host + target), target);
}

test("persists the documents per host and build, retaining unaffected pages after a catalog change", async (t) => {
  const lab = await fixture(t);
  const cache = lab.create();
  lab.acknowledgeOnceUnavailable.add(naranjo);

  await Promise.all([
    [naranjo, home], [naranjo, catalog], [naranjo, shared], [naranjo, variant], [naranjo, intact],
    [naranjo, sitemap], [bruma, shared],
  ].map(async ([host, target]) => {
    const response = await load(cache, host, target);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-nodia-document-cache"), "miss");
    assert.equal(response.headers.get("cache-control"), privateCache);
    assert.match(await response.text(), host === naranjo ? /Almacén Naranjo/ : /Casa Bruma/);
  }));
  await cache.sweep();
  await cache.sweep();
  assert.ok(lab.attempts.filter(({ host, revision }) => host === naranjo && revision === "1").length >= 2);

  const reopened = lab.create();
  assert.equal((await load(reopened, naranjo, shared)).headers.get("x-nodia-document-cache"), "hit");
  assert.equal((await load(reopened, bruma, shared)).headers.get("x-nodia-document-cache"), "hit");
  assert.equal(lab.rendered.length, 7);
  assert.equal((await load(lab.create("new-build"), bruma, shared)).headers.get("x-nodia-document-cache"), "miss");

  lab.commit(naranjo, "listing.published", { slug: "harina" });
  assert.equal((await load(cache, naranjo, intact)).headers.get("x-nodia-document-cache"), "hit");
  assert.equal((await load(cache, naranjo, home)).headers.get("x-nodia-document-cache"), "hit");
  assert.equal((await load(cache, bruma, shared)).headers.get("x-nodia-document-cache"), "hit");
  for (const target of [shared, variant, sitemap]) {
    const refreshed = await load(cache, naranjo, target);
    assert.equal(refreshed.headers.get("x-nodia-document-cache"), "miss");
    assert.match(await refreshed.text(), / · 2$/);
  }
  const beforeSweep = lab.rendered.filter(({ target }) => target === catalog).length;
  await cache.sweep();
  await cache.sweep();
  assert.equal(lab.rendered.filter(({ target }) => target === catalog).length, beforeSweep + 1);
  assert.equal((await load(cache, naranjo, catalog)).headers.get("x-nodia-document-cache"), "hit");

  const beforeWarm = lab.reads.length;
  assert.equal((await load(cache, naranjo, home)).headers.get("x-nodia-document-cache"), "hit");
  assert.deepEqual(lab.reads.slice(beforeWarm), [{ host: naranjo, since: "2" }]);
  const beforeBypass = lab.reads.length;
  for (const route of ["/buscar?q=harina", "/productos?utm_source=lab", "/productos.data", "/media/abc/t", "/carrito"]) {
    assert.equal(await load(cache, naranjo, route), null);
  }
  assert.equal(lab.reads.length, beforeBypass);
});

test("withdrawal or host revocation wins over prepared documents and lost connectivity fails closed", async (t) => {
  const lab = await fixture(t);
  const cache = lab.create();
  await load(cache, naranjo, shared);
  await load(cache, bruma, shared);

  lab.withdrawn.add(naranjo);
  lab.commit(naranjo, "listing.withdrawn", { previousSlug: "harina" });
  const retired = await load(cache, naranjo, shared);
  assert.equal(retired.status, 404);
  assert.equal(await retired.text(), "Retirada");
  assert.equal((await load(cache, bruma, shared)).headers.get("x-nodia-document-cache"), "hit");

  lab.unavailable.add(bruma);
  const unavailable = await load(cache, bruma, shared);
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get("retry-after"), "5");
  assert.doesNotMatch(await unavailable.text(), /Casa Bruma/);

  lab.unavailable.delete(bruma);
  lab.revoked.add(bruma);
  const beforeRevoke = lab.rendered.length;
  const revoked = await load(cache, bruma, shared);
  assert.equal(revoked.status, 404);
  assert.equal(revoked.headers.get("cache-control"), privateCache);
  assert.equal(lab.rendered.length, beforeRevoke);
});

test("refreshes home category links and published navigation only in the affected store", async (t) => {
  const lab = await fixture(t);
  const cache = lab.create();
  const about = "/paginas/nosotros";
  for (const target of [home, about, shared, sitemap]) {
    await load(cache, naranjo, target);
    await load(cache, bruma, target);
  }

  lab.commit(naranjo, "catalog.category_changed", { slug: "abarrotes" });
  assert.equal((await load(cache, naranjo, home)).headers.get("x-nodia-document-cache"), "miss");
  assert.equal((await load(cache, naranjo, shared)).headers.get("x-nodia-document-cache"), "hit");
  assert.equal((await load(cache, bruma, home)).headers.get("x-nodia-document-cache"), "hit");

  lab.scopes.set(naranjo, { ...lab.scopes.get(naranjo), contentRevision: "5" });
  lab.commit(naranjo, "catalog.storefront_changed");
  for (const target of [home, about, shared, sitemap]) {
    assert.equal((await load(cache, naranjo, target)).headers.get("x-nodia-document-cache"), "miss");
    assert.equal((await load(cache, bruma, target)).headers.get("x-nodia-document-cache"), "hit");
  }
});

test("rechecks a restored disk manifest after reading its bytes before serving", async (t) => {
  let revokeAfterObservation = false;
  const lab = await fixture(t, { afterRead: ({ host, since }) => {
    if (revokeAfterObservation && host === naranjo && since === "1") {
      lab.revoked.add(host);
    }
  } });
  const running = lab.create();
  assert.equal((await load(running, naranjo, shared)).status, 200);
  await running.sweep();
  const reopened = lab.create();
  revokeAfterObservation = true;
  const denied = await load(reopened, naranjo, shared);
  assert.equal(denied.status, 404);
  assert.equal(await denied.text(), "");
  assert.equal(lab.rendered.length, 1);
});

test("coalesces overlapping preparation and discards a render overtaken by a publication", { timeout: 10_000 }, async (t) => {
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  const lab = await fixture(t, { beforeRender: ({ epoch }) => {
    if (epoch !== "1") return;
    entered.resolve();
    return release.promise;
  } });
  const cache = lab.create();
  const first = load(cache, naranjo, shared);
  await entered.promise;
  const second = load(cache, naranjo, shared);
  lab.commit(naranjo, "listing.published", { slug: "harina" });
  release.resolve();

  const responses = await Promise.all([first, second]);
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.match(await response.text(), / · 2$/);
  }
  assert.deepEqual(lab.rendered.map(({ epoch }) => epoch), ["1", "2"]);
  assert.equal((await load(cache, naranjo, shared)).headers.get("x-nodia-document-cache"), "hit");
});

test("observes scoped revisions and acknowledges over the guarded renderer transport", async (t) => {
  const token = "a".repeat(64);
  let requested;
  const origin = createServer(async (request, response) => {
    requested = { method: request.method, url: request.url, headers: request.headers };
    if (request.method === "POST") {
      let json = "";
      for await (const chunk of request) json += chunk;
      requested.revision = JSON.parse(json).revision;
      response.writeHead(204).end();
      return;
    }
    response.setHeader("Content-Type", "application/json");
    const host = request.headers["x-nodia-storefront-host"];
    if (host === "alias.ecommerce.test") {
      response.writeHead(308).end(JSON.stringify({ canonicalHost: naranjo }));
    } else if (host === "none.ecommerce.test") {
      response.writeHead(404).end(JSON.stringify({ code: "STORE_NOT_FOUND" }));
    } else {
      response.end(JSON.stringify({ ...controlledScope(naranjo), changes: [] }));
    }
  });
  await new Promise((done) => origin.listen(0, "127.0.0.1", done));
  t.after(() => new Promise((done) => origin.close(done)));
  const client = createCatalogCacheClient("http://127.0.0.1:" + origin.address().port, token);
  assert.deepEqual(await client.read(naranjo, "1"), { status: 200, scope: controlledScope(naranjo), changes: [] });
  assert.equal(requested.url, "/api/v1/ecommerce/storefront/catalog/cache?since=1");
  assert.equal(requested.headers["x-nodia-storefront-key"], token);
  assert.equal(requested.headers.authorization, undefined);
  assert.equal(requested.headers.cookie, undefined);
  assert.deepEqual(await client.read("alias.ecommerce.test"), { status: 308, canonicalHost: naranjo });
  assert.deepEqual(await client.read("none.ecommerce.test"), { status: 404 });
  assert.deepEqual(await client.read(bruma), { status: 503 });
  assert.equal(await client.acknowledge(naranjo, "1"), true);
  assert.deepEqual([requested.method, requested.revision], ["POST", "1"]);
});
