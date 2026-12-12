import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { createMarketPagesSnapshot, marketRevisionFile } from "./market-pages-snapshot.mjs";
import { pagesProjectHost } from "./pages-hosts.mjs";
import { createStablePagesSnapshot, stablePagesHost, stablePagesRevisionFile } from "./stable-pages-snapshot.mjs";
import { createStablePagesWorker, stableFunctionRoutes } from "./stable-pages-edge.mjs";

const host = "ec-f1-21-naranjo.nodia-ecommerce-pilot.pages.dev";
const storeId = "77b3456f-6b5c-4294-bc20-ea14417b0c70";
const sourceSha = "3".repeat(40);
const rendererKey = "4".repeat(64);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function fixture(t, { hostname = host, createSnapshot = createMarketPagesSnapshot } = {}) {
  const temporaryRoot = await realpath(tmpdir());
  const directory = await mkdtemp(join(temporaryRoot, "nodia-market-pages-test-"));
  assert.equal(dirname(resolve(directory)), temporaryRoot);
  assert.match(basename(directory), /^nodia-market-pages-test-[A-Za-z0-9]+$/);
  const scope = { host: hostname, storeId, locale: "es-CL", currency: "CLP", catalogRevision: "10",
    contentRevision: "2", storeVersion: "3" };
  const bootstrap = {
    host: hostname, storeId, locale: scope.locale, currency: scope.currency, revision: scope.contentRevision,
    displayName: "Almacén Naranjo", timeZone: "America/Santiago", templateKey: "standard", templateVersion: 1,
    theme: { background: "#fffaf3", accent: "#933e27" },
    content: {
      home: { title: "Abarrotes y limpieza", text: "" }, products: { title: "Productos", text: "" }, about: null,
    },
    acceptsNewOrders: false,
  };
  const hooks = {};
  const catalog = { urls: [], categories: [], listings: [], hasNext: false, details: {} };
  const server = createServer((request, response) => {
    if (request.headers["x-nodia-storefront-host"] !== hostname || request.headers["x-nodia-storefront-key"] !== rendererKey) {
      return response.writeHead(403).end();
    }
    const route = request.url.split("?")[0].split("/").at(-1);
    const base = { items: [], catalogRevision: scope.catalogRevision };
    const payloads = {
      cache: { ...scope, changes: null },
      bootstrap,
      urls: { ...base, items: catalog.urls },
      categories: { ...base, items: catalog.categories },
      listings: { ...base, items: catalog.listings, page: 1, hasNext: catalog.hasNext },
      ...catalog.details,
    };
    if (!Object.hasOwn(payloads, route)) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(payloads[route]));
    hooks[route]?.();
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const serverOrigin = "http://127.0.0.1:" + server.address().port;
  const previous = { NODIA_STOREFRONT_SERVER_ORIGIN: process.env.NODIA_STOREFRONT_SERVER_ORIGIN,
    NODIA_STOREFRONT_INTERNAL_TOKEN: process.env.NODIA_STOREFRONT_INTERNAL_TOKEN };
  process.env.NODIA_STOREFRONT_SERVER_ORIGIN = serverOrigin;
  process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;
  t.after(async () => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await new Promise(resolve => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });
  const cacheDirectory = join(directory, "cache");
  await mkdir(cacheDirectory);
  const snapshot = createSnapshot({ host: hostname, storeId, sourceSha, serverOrigin, rendererKey, cacheDirectory });
  return { scope, bootstrap, catalog, directory, hooks, snapshot };
}

test("Market Pages requires the canonical store snapshot with purchases disabled", async t => {
  const { scope, bootstrap, snapshot } = await fixture(t);
  assert.deepEqual(await snapshot.observe(), scope);
  bootstrap.acceptsNewOrders = true;
  await assert.rejects(snapshot.observe(), /compras deshabilitadas/);
  bootstrap.acceptsNewOrders = false;
  bootstrap.host = "ec-f1-21-bruma.nodia-ecommerce-pilot.pages.dev";
  await assert.rejects(snapshot.observe(), /tienda canónica/);
  bootstrap.host = host;
  bootstrap.revision = "4";
  await assert.rejects(snapshot.observe(), /contenido público cambió/);
});

test("the public preview marker identifies the exact catalog bytes and exposes no private credentials", async t => {
  const { directory, snapshot } = await fixture(t);
  const scope = await snapshot.observe();
  const first = await snapshot.export({ scope, outputDirectory: join(directory, "first") });
  const repeated = await snapshot.export({ scope, outputDirectory: join(directory, "second") });
  const body = await readFile(join(first.directory, marketRevisionFile), "utf8");

  assert.equal(sha256(body), first.markerSha256);
  assert.equal(sha256(JSON.stringify(first.files.filter(file => file.path !== marketRevisionFile))), first.marker.contentSha256);
  assert.deepEqual(JSON.parse(body), first.marker);
  assert.equal(first.marker.host, host);
  assert.equal(first.marker.sourceSha, sourceSha);
  assert.equal(first.marker.catalogRevision, scope.catalogRevision);
  assert.equal(first.marker.acceptsNewOrders, false);
  assert.ok(!body.includes(storeId) && !body.includes(rendererKey) && !body.includes(process.env.NODIA_STOREFRONT_SERVER_ORIGIN));
  assert.equal(first.markerSha256, repeated.markerSha256);
  assert.ok(repeated.reused.includes("/productos"));
  assert.deepEqual(first.withdrawnRoutes, []);
  const html = await readFile(join(first.directory, "index.html"), "utf8");
  const headers = await readFile(join(first.directory, "_headers"), "utf8");
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.ok(headers.startsWith("/*\n  X-Robots-Tag: noindex, nofollow"));
  assert.ok(first.files.some(file => file.path.startsWith("assets/preview-scope-")));
  assert.equal(first.withdrawalTarget, null);
  assert.ok(!first.files.some(file => file.path === "_redirects"));
});

test("Market Pages does not promote an output directory when the source changes during rendering", async t => {
  const { scope, directory, hooks, snapshot } = await fixture(t);
  const expected = await snapshot.observe();
  const outputDirectory = join(directory, "mixed");
  hooks.urls = () => { scope.catalogRevision = "11"; };
  await assert.rejects(snapshot.export({ scope: expected, outputDirectory }), /revisión cambiaron/);
  await assert.rejects(stat(outputDirectory), { code: "ENOENT" });
});

test("Pages redirects only missing canonical routes to one absent target and seals the rules", async t => {
  const { bootstrap, directory, snapshot } = await fixture(t);
  bootstrap.content.about = { title: "Nosotros", text: "Sobre el almacén." };
  const scope = await snapshot.observe();
  const image = "/media/0512d5ca-8abc-47d8-9150-536a6f5da81b/" + "a".repeat(64);
  const previousRoutes = ["/productos/retirado", image, "/paginas/nosotros", "/categorias/vieja", "/productos/retirado"];
  const report = await snapshot.export({ scope, outputDirectory: join(directory, "withdrawal"), previousRoutes });
  const { withdrawnRoutes, withdrawalTarget, files, marker } = report;
  assert.deepEqual(withdrawnRoutes, ["/categorias/vieja", image, "/productos/retirado"]);
  assert.match(withdrawalTarget, /^\/__ecommerce-withdrawn\/[a-f0-9]{16}$/);
  const redirects = await readFile(join(report.directory, "_redirects"), "utf8");
  assert.equal(redirects, withdrawnRoutes.map(route => route + " " + withdrawalTarget + " 302").join("\n") + "\n");
  assert.equal(sha256(redirects), files.find(file => file.path === "_redirects").sha256);
  assert.equal(sha256(JSON.stringify(files.filter(file => file.path !== marketRevisionFile))), marker.contentSha256);
  assert.ok(files.some(file => file.path === "paginas/nosotros.html"));
  assert.ok(!files.some(file => file.path.startsWith(withdrawalTarget.slice(1))));
  assert.equal(marker.withdrawnRoutes, undefined);
  assert.equal(marker.withdrawalTarget, undefined);
  const repeated = await snapshot.export({ scope, outputDirectory: join(directory, "repeated"), previousRoutes: [...previousRoutes].reverse() });
  assert.equal(repeated.markerSha256, report.markerSha256);
});

test("Pages rejects noncanonical redirect inputs and an over-capacity withdrawal without delivering a package", async t => {
  const { directory, snapshot } = await fixture(t);
  const scope = await snapshot.observe();
  const invalid = join(directory, "invalid");
  for (const route of ["/productos/pan\n", "/productos/:slug", "/productos/pan?variante=test", "/media/" + "a".repeat(64) + ".jpg"]) {
    await assert.rejects(snapshot.export({ scope, outputDirectory: invalid, previousRoutes: [route] }), /rutas públicas canónicas/);
  }
  const previousRoutes = Array.from({ length: 2001 }, (_, index) => "/productos/retirado-" + index);
  await assert.rejects(snapshot.export({ scope, outputDirectory: invalid, previousRoutes }), /2\.000/);
  await assert.rejects(stat(invalid), { code: "ENOENT" });
});

test("a stable candidate preserves storefront controls, canonical URLs and route-specific indexing", async t => {
  const { catalog, directory, snapshot } = await fixture(t, {
    hostname: stablePagesHost, createSnapshot: createStablePagesSnapshot,
  });
  const scope = await snapshot.observe();
  const id = "cb48c93a-8289-44b6-ba10-e906bcf75a1d";
  const variantId = "51ea8978-fc14-4187-9b98-2371ac066aec";
  const seo = { title: null, description: null };
  const price = { currency: "CLP", amountMinor: "2790" };
  const category = { id, slug: "sin-fichas", title: "Categoría sin fichas", description: null, seo, hasListings: false };
  catalog.categories = [category];
  catalog.urls = [{ path: "/productos/pan" }];
  catalog.listings = [{ id, slug: "pan", title: "Pan de prueba", summary: null, cover: null, priceFrom: price }];
  catalog.hasNext = true;
  catalog.details = {
    "sin-fichas": { ...category, catalogRevision: scope.catalogRevision },
    pan: {
      id, slug: "pan", title: "Pan de prueba", summary: null, description: null, seo, images: [], options: [],
      variants: [
        { variantId: id, values: [], price, availability: "in_stock" },
        { variantId, values: [], price, availability: "in_stock" },
      ],
      catalogRevision: scope.catalogRevision,
    },
  };

  const first = await snapshot.export({ scope, outputDirectory: join(directory, "stable") });
  const repeated = await snapshot.export({ scope, outputDirectory: join(directory, "stable-repeated") });
  const read = filename => readFile(join(first.directory, filename), "utf8");
  const [home, listing, product, emptyCategory, missing, headers, sitemap, marker] = await Promise.all([
    read("index.html"), read("productos.html"), read("productos/pan.html"), read("categorias/sin-fichas.html"),
    read("404.html"), read("_headers"), read("sitemap.xml"), read(stablePagesRevisionFile),
  ]);

  assert.ok(home.includes('rel="canonical" href="https://' + stablePagesHost + '/"'));
  assert.doesNotMatch(home, /noindex|preview-scope|Vista previa/);
  assert.match(listing, /action="\/buscar"/);
  assert.match(listing, /href="\/productos\?page=2"/);
  assert.ok(product.includes('href="/productos/pan?variante=' + variantId + '"'));
  assert.doesNotMatch(product, /noindex|preview-scope/);
  assert.match(emptyCategory, /<meta name="robots" content="noindex"\/?>/);
  assert.match(missing, /<meta name="robots" content="noindex"\/?>/);
  assert.doesNotMatch(headers.split("\n/")[0], /X-Robots-Tag/);
  assert.ok(headers.includes("/buscar\n  X-Robots-Tag: noindex"));
  assert.ok(headers.includes("https://:deployment." + pagesProjectHost + "/*\n  X-Robots-Tag: noindex"));
  assert.ok(sitemap.includes("<loc>https://" + stablePagesHost + "/productos/pan</loc>"));
  assert.doesNotMatch(sitemap, /sin-fichas|\?variante=/);
  assert.equal(first.files.find(file => file.path === "sitemap.xml").sha256, sha256(sitemap));
  assert.ok(!first.files.some(file => file.path === "_redirects" || file.path.startsWith("assets/preview-scope-")));
  assert.equal(JSON.parse(marker).acceptsNewOrders, false);
  assert.doesNotMatch(marker, new RegExp(storeId + "|" + rendererKey));
  assert.equal(sha256(marker), first.markerSha256);
  assert.equal(first.markerSha256, repeated.markerSha256);
  assert.deepEqual(first.scope, scope);
  const worker = await read("_worker.js");
  const workerRoutes = await read("_routes.json");
  assert.deepEqual(JSON.parse(workerRoutes), { version: 1, include: stableFunctionRoutes, exclude: [] });
  assert.ok(!worker.includes(rendererKey) && !worker.includes(process.env.NODIA_STOREFRONT_SERVER_ORIGIN));
  assert.deepEqual(first.functions, { workerSha256: sha256(worker), routesSha256: sha256(workerRoutes) });
  assert.deepEqual(repeated.functions, first.functions);
  assert.equal(sha256(JSON.stringify(first.files.filter(file => file.path !== stablePagesRevisionFile))), first.marker.contentSha256);
});

test("a stable candidate seals exact retired paths from earlier packages", async t => {
  const { directory, snapshot } = await fixture(t, {
    hostname: stablePagesHost, createSnapshot: createStablePagesSnapshot,
  });
  const scope = await snapshot.observe();
  const previousRoutes = ["/productos/pan", "/paginas/contacto"];
  const report = await snapshot.export({ scope, outputDirectory: join(directory, "withdrawn"), previousRoutes });
  assert.deepEqual(report.withdrawnRoutes, ["/paginas/contacto", "/productos/pan"]);
  const redirects = await readFile(join(report.directory, "_redirects"), "utf8");
  assert.equal(redirects, report.withdrawnRoutes.map(route => route + " " + report.withdrawalTarget + " 302").join("\n") + "\n");
  assert.equal(sha256(redirects), report.files.find(file => file.path === "_redirects").sha256);
  assert.equal(sha256(JSON.stringify(report.files.filter(file => file.path !== stablePagesRevisionFile))), report.marker.contentSha256);
});

test("the stable snapshot refuses another host and never delivers after checkout opens during export", async t => {
  assert.throws(() => createStablePagesSnapshot({ host }), /dominio estable/);
  const { bootstrap, directory, hooks, snapshot } = await fixture(t, {
    hostname: stablePagesHost, createSnapshot: createStablePagesSnapshot,
  });
  const scope = await snapshot.observe();
  const outputDirectory = join(directory, "stable-invalid");
  await assert.rejects(snapshot.export({ scope: { ...scope, host }, outputDirectory }), /tienda configurada/);
  let revisionsRead = 0;
  hooks.cache = () => {
    if (++revisionsRead === 3) bootstrap.acceptsNewOrders = true;
  };
  await assert.rejects(snapshot.export({ scope, outputDirectory }), /compras deshabilitadas/);
  await assert.rejects(stat(outputDirectory), { code: "ENOENT" });
});

test("a stable preview exports the final canonical host with dynamic controls and noindex", async t => {
  const { directory, snapshot } = await fixture(t, {
    hostname: stablePagesHost, createSnapshot: options => createStablePagesSnapshot(options, { preview: true }),
  });
  const scope = await snapshot.observe();
  const { directory: site, marker, functions } = await snapshot.export({
    scope, outputDirectory: join(directory, "preview"),
  });
  const [home, products, headers] = await Promise.all([
    readFile(join(site, "index.html"), "utf8"),
    readFile(join(site, "productos.html"), "utf8"),
    readFile(join(site, "_headers"), "utf8"),
  ]);
  assert.match(home, /rel="canonical" href="https:\/\/ecommerce\.nodia-tools\.cv\/"/);
  assert.match(home, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(products, /action="\/buscar"/);
  assert.ok(headers.startsWith("/*\n  X-Robots-Tag: noindex, nofollow\n"));
  assert.equal(marker.acceptsNewOrders, false);
  assert.match(functions.workerSha256, /^[a-f0-9]{64}$/);
});

const edgeScope = { host: stablePagesHost, storeId, locale: "es-CL", currency: "CLP",
  catalogRevision: "10", contentRevision: "2", storeVersion: "3" };
const edgeOrigin = "https://" + stablePagesHost;
const edgeHash = "https://a1b2c3d4." + pagesProjectHost;

test("Pages delegates trusted static paths and refuses retired routes, purchases and foreign hosts", async () => {
  const reads = [];
  const requestAssets = { ASSETS: { fetch(request) {
    reads.push(new URL(request.url).pathname);
    return new Response("Documento estático");
  } } };
  const worker = createStablePagesWorker({
    scope: edgeScope,
    routes: ["/", "/productos", "/productos/pan", "/categorias/bebidas"],
    withdrawnRoutes: ["/productos/retirado"],
    createObserver: () => assert.fail("Static paths must not fetch the origin."),
    render: () => assert.fail("Static paths must not render on Pages."),
  });
  assert.equal(await (await worker.fetch(new Request(edgeOrigin + "/productos?utm_source=test"), requestAssets)).text(), "Documento estático");
  const immutable = await worker.fetch(new Request(edgeHash + "/productos/pan", { method: "HEAD" }), requestAssets);
  assert.equal(immutable.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(immutable.body, null);
  const retired = ["/productos/retirado?variante=vieja", "/productos/retirado.html", "/productos/otra",
    "/carrito", "/checkout", "/_worker.js"];
  for (const path of retired) {
    assert.equal((await worker.fetch(new Request(edgeOrigin + path), requestAssets)).status, 404);
  }
  assert.equal((await worker.fetch(new Request("https://otro." + stablePagesHost + "/buscar"), requestAssets)).status, 404);
  assert.equal((await worker.fetch(new Request(edgeOrigin + "/buscar", { method: "POST" }), requestAssets)).status, 405);
  assert.deepEqual(reads, ["/productos", "/productos/pan"]);
});

test("Pages renders authorized queries at the canonical host and keeps mismatched revisions outside responses", async () => {
  const responses = [];
  let ready = [edgeScope, edgeScope];
  const worker = createStablePagesWorker({
    scope: edgeScope, routes: ["/productos", "/productos/pan", "/categorias/bebidas"], withdrawnRoutes: [],
    createObserver: () => async () => ready.shift(),
    render(request) {
      responses.push(request.url);
      assert.equal(request.headers.get("Cookie"), null);
      return new Response("Resultado", { headers: { "Set-Cookie": "example=not-forwarded" } });
    },
  });
  const search = await worker.fetch(new Request(edgeHash + "/buscar?q=pan", { headers: { Cookie: "example=omitido" } }));
  assert.equal(await search.text(), "Resultado");
  assert.equal(search.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(search.headers.get("Cache-Control"), "private, no-store");
  assert.equal(search.headers.get("Set-Cookie"), null);

  ready = [edgeScope, { ...edgeScope, catalogRevision: "11" }];
  const stale = await worker.fetch(new Request(edgeOrigin + "/productos?page=2"));
  assert.equal(stale.status, 503);
  assert.equal(await stale.text(), "");

  ready = [{ ...edgeScope, storeId: "e48d201e-0e18-4391-ba49-7829c00454ea" }];
  assert.equal((await worker.fetch(new Request(edgeOrigin + "/categorias/bebidas?page=2"))).status, 503);
  assert.deepEqual(responses, [edgeOrigin + "/buscar?q=pan", edgeOrigin + "/productos?page=2"]);
});

test("the preview Worker renders only on the immutable Pages host", async () => {
  const worker = createStablePagesWorker({
    scope: edgeScope,
    routes: ["/productos"],
    withdrawnRoutes: [],
    preview: true,
    createObserver: () => async () => edgeScope,
    render(request) {
      assert.equal(new URL(request.url).hostname, stablePagesHost);
      return new Response("Catálogo de prueba");
    },
  });
  const route = "/productos?page=2";
  const result = await worker.fetch(new Request(edgeHash + route));
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("X-Robots-Tag"), "noindex");
  assert.equal((await worker.fetch(new Request(edgeOrigin + route))).status, 404);
  assert.equal((await worker.fetch(new Request("https://" + pagesProjectHost + route))).status, 404);
});
