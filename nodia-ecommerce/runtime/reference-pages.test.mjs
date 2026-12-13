import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFile, lstat, mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { referencePagesMarker, referencePagesOrigin } from "./reference-pages-edge.mjs";
import { prepareReferencePages } from "./reference-pages-snapshot.mjs";

const clientOrigin = "http://market.ecommerce-lab.localhost:43241";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");

test("Pages reference uses the built storefront, a single HTTPS alias and isolated static assets", async t => {
  const parent = await realpath(tmpdir());
  const prefix = "nodia-reference-pages-test-";
  const temp = await realpath(await mkdtemp(join(parent, prefix)));
  assert.equal(dirname(temp), parent);
  assert.ok(basename(temp).startsWith(prefix));
  t.after(async () => rm(temp, { recursive: true, force: true }));
  const output = join(temp, "pages");
  for (const disallowed of [undefined, clientOrigin + "/", "http://parent.example", referencePagesOrigin]) {
    await assert.rejects(prepareReferencePages(output, disallowed), /origen exacto/);
    await assert.rejects(lstat(output), { code: "ENOENT" });
  }
  const marker = await prepareReferencePages(output, clientOrigin);
  await assert.rejects(prepareReferencePages(output, clientOrigin), /debe ser nuevo/);
  assert.equal(marker.origin, referencePagesOrigin);
  assert.equal(marker.clientOrigin, clientOrigin);
  assert.equal(marker.profile, "reference-preview");
  assert.equal(marker.acceptsNewOrders, false);
  assert.match(marker.sourceSha, /^[a-f\d]{40}$/);
  assert.equal(typeof marker.sourceDirty, "boolean");
  assert.equal(digest(await readFile(join(output, "_worker.js"))), marker.workerSha256);
  assert.equal(digest(await readFile(join(output, "_routes.json"))), marker.routesSha256);
  assert.deepEqual((await readdir(output)).sort(),
    ["_headers", "_routes.json", "_worker.js", "assets", referencePagesMarker]);
  assert.deepEqual(JSON.parse(await readFile(join(output, "_routes.json"), "utf8")),
    { version: 1, include: ["/*"], exclude: ["/assets/*", "/" + referencePagesMarker] });
  assert.match(await readFile(join(output, "_headers"), "utf8"), /X-Robots-Tag: noindex, nofollow/);
  assert.deepEqual(JSON.parse(await readFile(join(output, referencePagesMarker), "utf8")), marker);

  const module = join(temp, "worker.mjs");
  await copyFile(join(output, "_worker.js"), module);
  const { default: worker } = await import(pathToFileURL(module).href);
  const load = (path, method = "GET", origin = referencePagesOrigin) => worker.fetch(new Request(origin + path, {
    method, headers: { Cookie: "unpublished-qa-data=private", Authorization: "Bearer synthetic-qa-token" },
  }));
  const expectReference = (response, status) => {
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("set-cookie"), null);
  };
  const home = await load("/");
  expectReference(home, 302);
  assert.equal(home.headers.get("location"), "/demo");

  for (const [path, heading] of [
    ["/demo", "Vitrina en mantenimiento"],
    ["/preview", "Vitrina de prueba"],
    ["/demo/scenario", "Escenario de demo"],
  ]) {
    const page = await load(path);
    expectReference(page, 200);
    const csp = page.headers.get("content-security-policy");
    const nonce = /script-src 'self' 'nonce-([a-f0-9-]+)'/.exec(csp)?.[1];
    assert.ok(nonce);
    assert.ok(csp.includes("frame-ancestors " + clientOrigin));
    assert.ok(csp.includes("connect-src 'none'"));
    const html = await page.text();
    assert.ok(html.includes(heading), path);
    assert.ok(html.includes(`nonce="${nonce}"`), path);
    assert.doesNotMatch(html, /synthetic-qa-token|unpublished-qa-data|<link[^>]+rel="canonical"/);
    const head = await load(path, "HEAD");
    expectReference(head, 200);
    assert.equal(await head.text(), "");
  }

  const robots = await load("/robots.txt");
  expectReference(robots, 200);
  assert.equal(await robots.text(), "User-agent: *\nDisallow: /\n");
  for (const path of ["/checkout", "/carrito", "/productos", "/productos/un-producto", "/sitemap.xml",
    "/api/v1/ecommerce/reference/storefront", "/media/uno/dos", "/_worker.js", "/_routes.json", "/demo.data"]) {
    expectReference(await load(path), 404);
  }
  expectReference(await load("/checkout", "POST"), 404);
  expectReference(await load("/preview", "POST"), 404);
  expectReference(await load("/demo", "HEAD", "https://deadbeef.nodia-ecommerce-pilot.pages.dev"), 404);
  expectReference(await load("/demo", "GET", "https://ecommerce.nodia-tools.cv"), 404);
});
