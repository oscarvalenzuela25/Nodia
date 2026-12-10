import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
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
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(snapshot));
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
