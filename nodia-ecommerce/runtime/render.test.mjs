import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { renderStorefront } from "./render.mjs";

const first = {
  host: "a.ecommerce.test",
  storeId: "77b3456f-6b5c-4294-bc20-ea14417b0c70",
  revision: "1",
  displayName: "Almacén Naranjo",
  locale: "es-CL",
  currency: "CLP",
  timeZone: "America/Santiago",
  templateKey: "standard",
  templateVersion: 1,
  theme: { background: "#fffaf3", accent: "#933e27" },
  content: {
    home: { title: "Tu almacén de todos los días", text: "Abarrotes y limpieza." },
    products: { title: "Productos", text: "" },
    about: null,
  },
  acceptsNewOrders: false,
};

const second = {
  ...first,
  host: "b.ecommerce.test",
  storeId: "36f28194-35e5-4dcf-bd30-78007aa8852c",
  revision: "2",
  displayName: "Casa Bruma",
  theme: { background: "#faf8f2", accent: "#404830" },
  content: {
    ...first.content,
    home: { title: "Objetos para tu casa", text: "Textiles y madera." },
  },
};

test("the same compiled handler renders each home with its own HTML, theme and canonical", async (t) => {
  const fixtures = new Map([[first.host, first], [second.host, second]]);
  const aliasHost = "alias.ecommerce.test";
  const secret = "b".repeat(64);
  const origin = createServer((request, response) => {
    const host = request.headers["x-nodia-storefront-host"];
    const snapshot = fixtures.get(host) ?? (host === aliasHost ? { canonicalHost: first.host } : undefined);
    const authorized = request.headers["x-nodia-storefront-key"] === secret;
    if (!snapshot || !authorized) {
      response.writeHead(503).end();
      return;
    }
    const payload = request.url.endsWith("/categories")
      ? { items: [], catalogRevision: snapshot.revision }
      : snapshot;
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(payload));
  });
  await new Promise((resolve) => origin.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => origin.close(resolve)));
  process.env.NODIA_STOREFRONT_SERVER_ORIGIN = "http://127.0.0.1:" + origin.address().port;
  process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = secret;

  await Promise.all([
    [first, second],
    [second, first],
  ].map(async ([shop, other]) => {
    const url = "https://" + shop.host + "/";
    const response = await renderStorefront(new Request(url, {
      headers: { "X-Forwarded-Host": other.host },
    }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-robots-tag"), "noindex");
    const html = await response.text();
    const head = html.slice(0, html.indexOf("</head>"));
    assert.ok(head.includes("<title>" + shop.content.home.title + " | " + shop.displayName + "</title>"));
    assert.ok(head.includes('rel="canonical" href="' + url + '"'));
    assert.ok(head.includes(shop.theme.accent));
    assert.ok(html.includes(shop.content.home.text));
    assert.ok(html.includes("Ver productos"));
    assert.ok(html.includes('data-storefront-revision="' + shop.revision + '"'));
    assert.ok(!html.includes(other.displayName));
    assert.ok(!html.includes(secret));
  }));

  const alias = await renderStorefront(new Request("https://" + aliasHost + "/productos?utm_source=lab"));
  assert.equal(alias.status, 308);
  assert.equal(alias.headers.get("location"), "https://" + first.host + "/productos");
  assert.equal(alias.headers.get("cache-control"), "private, no-store");
  assert.ok(!(await alias.text()).includes(secret));
});

test("a compiled media resource uses the host and rechecks delivery on every request", async (t) => {
  const secret = "d".repeat(64);
  const path = "/media/b1569d73-18ec-432e-8761-0ba83e4212ab/" + "f".repeat(64);
  const image = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const calls = [];
  let visible = true;
  const origin = createServer((request, response) => {
    calls.push({ url: request.url, headers: request.headers });
    if (request.headers["x-nodia-storefront-host"] !== first.host || !visible) {
      response.writeHead(404, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ code: "STOREFRONT_MEDIA_NOT_FOUND" }));
      return;
    }
    response.writeHead(200, { "Content-Type": "image/jpeg" }).end(image);
  });
  await new Promise((resolve) => origin.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => origin.close(resolve)));
  process.env.NODIA_STOREFRONT_SERVER_ORIGIN = "http://127.0.0.1:" + origin.address().port;
  process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = secret;

  const request = (host) => new Request("https://" + host + path, {
    headers: {
      Authorization: "Bearer synthetic-browser-token",
      Cookie: "session=synthetic",
      "X-Forwarded-Host": first.host,
      "X-Nodia-Storefront-Key": "synthetic-override",
    },
  });
  const firstResponse = await renderStorefront(request(first.host));
  assert.equal(firstResponse.status, 200);
  assert.equal(firstResponse.headers.get("content-type"), "image/jpeg");
  assert.equal(firstResponse.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(Buffer.from(await firstResponse.arrayBuffer()), image);
  assert.equal(calls[0].url, "/api/v1/ecommerce/storefront" + path);
  assert.equal(calls[0].headers["x-nodia-storefront-key"], secret);
  assert.equal(calls[0].headers.authorization, undefined);
  assert.equal(calls[0].headers.cookie, undefined);
  assert.equal((await renderStorefront(request(second.host))).status, 404);
  visible = false;
  const withdrawn = await renderStorefront(request(first.host));
  assert.equal(withdrawn.status, 404);
  assert.equal(withdrawn.headers.get("cache-control"), "private, no-store");
  assert.equal(calls.length, 3);
});

test("the compiled reference serves a local demo shell and never resolves a commercial catalog", async (t) => {
  const shop = "http://shop.ecommerce-lab.localhost:43232";
  const market = "http://market.ecommerce-lab.localhost:43231";
  const configured = {
    NODIA_ECOMMERCE_REFERENCE_ORIGIN: shop,
    NODIA_ECOMMERCE_DEMO_CLIENT_ORIGIN: market,
  };
  const saved = Object.fromEntries(Object.keys(configured).map(name => [name, process.env[name]]));
  Object.assign(process.env, configured);
  t.after(() => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const home = await renderStorefront(new Request(shop));
  assert.equal(home.status, 302);
  assert.equal(home.headers.get("location"), "/demo");
  assert.equal(home.headers.get("cache-control"), "private, no-store");
  assert.match(home.headers.get("x-robots-tag"), /noindex/);

  const shell = await renderStorefront(new Request(shop + "/demo", {
    headers: { Authorization: "Bearer browser-only", Cookie: "session=browser-only" },
  }));
  assert.equal(shell.status, 200);
  assert.equal(shell.headers.get("cache-control"), "private, no-store");
  assert.match(shell.headers.get("x-robots-tag"), /noindex/);
  assert.equal(shell.headers.get("set-cookie"), null);
  const policy = shell.headers.get("content-security-policy");
  assert.equal(policy.split("; ").find(rule => rule.startsWith("frame-ancestors")), "frame-ancestors " + market);
  assert.ok(policy.includes("connect-src 'none'"));
  const nonce = policy.match(/'nonce-([a-f0-9-]+)'/)[1];
  const html = await shell.text();
  assert.ok(html.includes("Vitrina en mantenimiento"));
  assert.ok(html.includes('href="' + market + '/demo/market"'));
  assert.ok(html.includes(`nonce="${nonce}"`));
  assert.ok(!html.includes("browser-only"));

  for (const [path, title] of [["/preview", "Vitrina de prueba"], ["/demo/scenario", "Escenario de demo"]]) {
    const response = await renderStorefront(new Request(shop + path, {
      headers: { Authorization: "Bearer private-view-credential", Cookie: "session=private-view-credential" },
    }));
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("cache-control"), "private, no-store", path);
    assert.match(response.headers.get("x-robots-tag"), /noindex/, path);
    assert.equal(response.headers.get("set-cookie"), null, path);
    const policy = response.headers.get("content-security-policy");
    assert.equal(policy.split("; ").find(rule => rule.startsWith("frame-ancestors")), "frame-ancestors " + market, path);
    assert.ok(policy.includes("connect-src 'none'"), path);
    const previewNonce = policy.match(/'nonce-([a-f0-9-]+)'/)[1];
    const html = await response.text();
    assert.ok(html.includes(title), path);
    assert.ok(html.includes('href="' + market + '/ecommerce-settings"'), path);
    assert.ok(html.includes(`nonce="${previewNonce}"`), path);
    assert.ok(!html.includes("private-view-credential"), path);
    assert.equal((await renderStorefront(new Request("http://other.localhost:43232" + path))).status, 404, path);
  }

  for (const path of ["/productos", "/productos/leche", "/categorias/abarrotes", "/buscar?q=pan", "/sitemap.xml",
    "/media/b1569d73-18ec-432e-8761-0ba83e4212ab/" + "f".repeat(64), "/carrito", "/checkout",
    "/preview/carrito", "/demo/scenario/checkout"]) {
    const response = await renderStorefront(new Request(shop + path));
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get("cache-control"), "private, no-store", path);
    assert.match(response.headers.get("x-robots-tag"), /noindex/, path);
  }
  const robots = await renderStorefront(new Request(shop + "/robots.txt"));
  assert.equal(await robots.text(), "User-agent: *\nAllow: /\n");
  assert.equal((await renderStorefront(new Request("http://other.localhost:43232/demo"))).status, 404);
});

test("the compiled origin checks revision on prepared documents without rendering again", { timeout: 15_000 }, async (t) => {
  const cacheDirectory = await mkdtemp(join(tmpdir(), "nodia-catalog-origin-"));
  const profiles = new Map([[first.host, first], [second.host, second]]);
  const bootstrapReads = [];
  const revisionReads = [];
  const secret = "e".repeat(64);
  const origin = createServer((request, response) => {
    const host = request.headers["x-nodia-storefront-host"];
    const profile = profiles.get(host);
    response.setHeader("Content-Type", "application/json");
    if (request.headers["x-nodia-storefront-key"] !== secret) {
      response.writeHead(403).end("{}");
    } else if (!profile) {
      response.writeHead(404).end(JSON.stringify({ code: "STORE_NOT_FOUND" }));
    } else if (request.url.includes("/catalog/cache")) {
      if (request.method === "POST") {
        request.resume();
        response.writeHead(204).end();
        return;
      }
      revisionReads.push(host);
      const { storeId, locale, currency, revision: contentRevision } = profile;
      response.end(JSON.stringify({
        host, storeId, locale, currency, contentRevision,
        catalogRevision: "1", storeVersion: "1", changes: null,
      }));
    } else if (request.url.endsWith("/categories")) {
      response.end(JSON.stringify({ items: [], catalogRevision: "1" }));
    } else {
      bootstrapReads.push(host);
      response.end(JSON.stringify(profile));
    }
  });
  await new Promise((done) => origin.listen(0, "127.0.0.1", done));
  const child = spawn(process.execPath, [fileURLToPath(new URL("./start.mjs", import.meta.url))], {
    env: {
      ...process.env,
      PORT: "0",
      NODIA_STOREFRONT_SERVER_ORIGIN: "http://127.0.0.1:" + origin.address().port,
      NODIA_STOREFRONT_INTERNAL_TOKEN: secret,
      NODIA_STOREFRONT_CACHE_DIR: cacheDirectory,
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const exited = once(child, "exit");
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
    await new Promise((done) => origin.close(done));
    assert.equal(dirname(resolve(cacheDirectory)), resolve(tmpdir()));
    assert.match(basename(cacheDirectory), /^nodia-catalog-origin-[a-zA-Z0-9]+$/);
    await rm(cacheDirectory, { recursive: true, force: true });
  });
  const started = new Promise((accept, reject) => {
    let stdout = "";
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      const url = stdout.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url) accept(url);
    });
    child.once("error", reject);
    child.once("exit", () => reject(new Error("Storefront origin exited before listening: " + stderr)));
  });
  const address = await started;
  const load = (host, method = "GET") => new Promise((accept, reject) => {
    const connection = request(address + "/", {
      method, headers: { Host: host }, signal: AbortSignal.timeout(4000),
    }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("error", reject);
      response.on("end", () => accept(new Response(Buffer.concat(chunks), {
        status: response.statusCode, headers: response.headers,
      })));
    });
    connection.on("error", reject).end();
  });

  for (const profile of [first, second]) {
    const fresh = await load(profile.host);
    assert.equal(fresh.status, 200);
    assert.equal(fresh.headers.get("x-nodia-document-cache"), "miss");
    const html = await fresh.text();
    assert.ok(html.includes(profile.displayName));
    assert.ok(html.includes('rel="canonical" href="https://' + profile.host + '/"'));
    const warm = await load(profile.host);
    assert.equal(warm.headers.get("x-nodia-document-cache"), "hit");
    assert.equal(warm.headers.get("cache-control"), "private, no-store");
    assert.equal(await warm.text(), html);
    const head = await load(profile.host, "HEAD");
    assert.equal(head.headers.get("x-nodia-document-cache"), "hit");
    assert.equal(head.headers.get("content-length"), String(Buffer.byteLength(html)));
    assert.equal(await head.text(), "");
    assert.equal(bootstrapReads.filter((host) => host === profile.host).length, 1);
    assert.ok(revisionReads.filter((host) => host === profile.host).length >= 3);
  }

  profiles.delete(first.host);
  assert.equal((await load(first.host)).status, 404);
  assert.equal((await load(second.host)).headers.get("x-nodia-document-cache"), "hit");
});
