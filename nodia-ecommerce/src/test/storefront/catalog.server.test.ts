import { createServer } from "node:http";
import type { IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { productStructuredData, variantLabel } from "../../storefront/catalog-display";
import { loadStorefrontView } from "../../storefront/catalog.server";
import type { CatalogProduct } from "../../storefront/catalog-contract";
import type { StorefrontSnapshot } from "../../storefront/contract";
import { storefrontRoute } from "../../storefront/pages";

const token = "c".repeat(64);
const naranjo: StorefrontSnapshot = {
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
  content: { home: { title: "Inicio", text: "" }, products: { title: "Productos", text: "" }, about: null },
  acceptsNewOrders: false,
};
const bruma: StorefrontSnapshot = {
  ...naranjo,
  host: "b.ecommerce.test",
  storeId: "36f28194-35e5-4dcf-bd30-78007aa8852c",
  locale: "en-US",
  displayName: "Casa Bruma",
};
const optionId = "1d86ed66-dbd8-4b3a-b710-4059f1142112";
const optionValueId = "168d30a2-b40c-481a-a319-e74e3b27885c";
const variantId = "7b44f61a-35a9-4610-b1a6-09a8e1e6efe5";
const mediaPath = "/media/b1569d73-18ec-432e-8761-0ba83e4212ab/" + "f".repeat(64);
const product: CatalogProduct = {
  id: "ccfd50fa-4b92-4489-b697-13bbe745ecc1",
  slug: "especial",
  title: "Leche de Naranjo",
  summary: "Descripción </script> editorial",
  description: null,
  seo: { title: null, description: null },
  options: [{ id: optionId, name: "Tamaño", values: [{ id: optionValueId, label: "1 L" }] }],
  variants: [{
    variantId,
    values: [{ optionId, valueId: optionValueId }],
    price: { amountMinor: "1290", currency: "CLP" },
    availability: "out_of_stock",
  }],
  images: [{ path: mediaPath, altText: "Envase de leche", width: 800, height: 450 }],
  catalogRevision: "7",
};

type OriginResponse = { status?: number; value: unknown };
const calls: { path: string; headers: IncomingHttpHeaders }[] = [];
let reply: (path: string, host: unknown) => OriginResponse;
const server = createServer((incoming, outgoing) => {
  const path = incoming.url ?? "";
  const host = incoming.headers["x-nodia-storefront-host"];
  calls.push({ path, headers: incoming.headers });
  const { status = 200, value } = reply(path, host);
  outgoing.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
});

function open(storefront: StorefrontSnapshot, path: string) {
  const url = new URL(path, "https://" + storefront.host);
  const route = storefrontRoute(url);
  if (!route) throw new Error("Invalid test route.");
  const request = new Request(url, {
    headers: { cookie: "private=test", "x-forwarded-host": bruma.host, "x-nodia-storefront-key": "untrusted" },
  });
  return loadStorefrontView(request, storefront, route);
}

beforeAll(async () => {
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
});

beforeEach(() => {
  calls.length = 0;
  vi.stubEnv("NODIA_STOREFRONT_SERVER_ORIGIN", "http://127.0.0.1:" + (server.address() as AddressInfo).port);
  vi.stubEnv("NODIA_STOREFRONT_INTERNAL_TOKEN", token);
  reply = (_path, host) => ({ value: host === naranjo.host ? product : { ...product, title: "Linen cushion" } });
});

afterEach(() => vi.unstubAllEnvs());
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

it("loads the same slug independently per host and accepts a real out-of-stock variant", async () => {
  const [a, b] = await Promise.all([
    open(naranjo, "/productos/especial?variante=" + variantId),
    open(bruma, "/productos/especial"),
  ]);
  expect(a).toMatchObject({ host: naranjo.host, selectedVariant: variantId, product: { title: product.title, variants: product.variants } });
  expect(b).toMatchObject({ host: bruma.host, locale: "en-US", product: { title: "Linen cushion" } });
  for (const { path, headers } of calls) {
    expect(path).toBe("/api/v1/ecommerce/storefront/listings/especial");
    expect(headers["x-nodia-storefront-key"]).toBe(token);
    expect(headers).not.toHaveProperty("x-forwarded-host");
    expect(headers).not.toHaveProperty("cookie");
  }
  await expect(open(naranjo, "/productos/especial?variante=168d30a2-b40c-481a-a319-e74e3b27885c"))
    .rejects.toMatchObject({ status: 404 });
});

it("redirects a renamed listing with its public variant, then rejects a withdrawn listing", async () => {
  reply = () => ({ status: 308, value: { redirectSlug: "especial" } });
  const response = await open(naranjo, "/productos/anterior?variante=" + variantId).catch((error: unknown) => error);
  expect(response).toBeInstanceOf(Response);
  if (!(response instanceof Response)) throw new Error("Missing redirect.");
  expect(response.status).toBe(308);
  expect(response.headers.get("Location")).toBe("https://" + naranjo.host + "/productos/especial?variante=" + variantId);
  reply = () => ({ status: 404, value: { code: "LISTING_NOT_FOUND" } });
  await expect(open(naranjo, "/productos/especial")).rejects.toMatchObject({ status: 404 });
});

it("rejects a catalog document assembled from two different public revisions", async () => {
  reply = path => ({ value: path.endsWith("/categories")
    ? { items: [], catalogRevision: "8" }
    : { items: [], page: 2, hasNext: false, catalogRevision: "7" } });
  await expect(open(naranjo, "/productos?page=2")).rejects.toMatchObject({ status: 503 });
  expect(calls.some(call => call.path.endsWith("/listings?page=2"))).toBe(true);
});

it("includes the published categories on Home and gates optional sections per host", async () => {
  const category = {
    id: "4113f479-9e18-4c98-972e-ccb3c8717013",
    slug: "despensa",
    title: "Despensa",
    description: null,
    seo: { title: null, description: null },
    hasListings: false,
  };
  reply = () => ({ value: { items: [category], catalogRevision: "7" } });
  expect(await open(naranjo, "/")).toMatchObject({ page: "home", categories: [category] });
  expect(calls[0]?.path).toBe("/api/v1/ecommerce/storefront/categories");
  expect(calls[0]?.headers["x-nodia-storefront-composition"]).toBe("2");

  const contact = { title: "Contacto", text: "", email: "tienda@example.test", phone: "", address: "", hours: "" };
  const faq = { title: "Preguntas frecuentes", items: [{ question: "¿Cuál es el horario?", answer: "Desde las 10 h." }] };
  const withPages = { ...naranjo, content: { ...naranjo.content, contact, faq } };
  expect(await open(withPages, "/paginas/contacto")).toMatchObject({ page: "contact", section: contact });
  expect(await open(withPages, "/paginas/preguntas-frecuentes")).toMatchObject({ page: "faq", section: faq });
  await expect(open(bruma, "/paginas/contacto")).rejects.toMatchObject({ status: 404 });
  await expect(open(bruma, "/paginas/preguntas-frecuentes")).rejects.toMatchObject({ status: 404 });
});

it("keeps search input after a catalog change and avoids fetching on blank or invalid input", async () => {
  expect(await open(naranjo, "/buscar")).toMatchObject({ filters: { query: "" } });
  expect(await open(naranjo, "/buscar?q=x")).toMatchObject({ problem: "invalid", filters: { query: "x" } });
  expect(calls).toHaveLength(0);
  reply = () => ({ status: 409, value: { code: "CATALOG_CHANGED" } });
  expect(await open(naranjo, "/buscar?q=leche&cursor=page.old")).toMatchObject({
    problem: "expired", filters: { query: "leche", cursor: "page.old" },
  });
});

it("rejects malformed media and emits structured data without executable text or an unqualified offer", async () => {
  reply = () => ({ value: { ...product, images: [{ ...product.images[0], path: "//unrelated.test/image" }] } });
  await expect(open(naranjo, "/productos/especial")).rejects.toMatchObject({ status: 503 });
  const canonical = "https://" + naranjo.host + "/productos/especial";
  const json = productStructuredData(product, canonical, naranjo.host);
  expect(json).not.toContain("</script>");
  expect(JSON.parse(json)).toMatchObject({
    "@type": "Product", url: canonical, description: product.summary, image: ["https://" + naranjo.host + mediaPath],
  });
  expect(JSON.parse(json)).not.toHaveProperty("offers");
  expect(variantLabel(product, product.variants[0])).toBe("Tamaño · 1 L");
});
