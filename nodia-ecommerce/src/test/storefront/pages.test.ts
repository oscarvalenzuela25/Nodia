import { expect, it } from "vitest";
import { searchPath, storefrontPage, storefrontPath, storefrontRoute, visibleStorefrontPages } from "../../storefront/pages";

it("matches only the supported storefront page paths", () => {
  expect(storefrontPage("/")).toBe("home");
  expect(storefrontPage("/productos")).toBe("products");
  expect(storefrontPage("/productos/")).toBe("products");
  expect(storefrontPage("/paginas/nosotros")).toBe("about");
  expect(storefrontPage("/productos/sin-ficha")).toBeUndefined();
  expect(storefrontPage("/paginas/contacto")).toBe("contact");
  expect(storefrontPage("/paginas/preguntas-frecuentes")).toBe("faq");
  expect(storefrontPage("/paginas/privacidad")).toBeUndefined();
});

it("preserves public page and variant addresses while leaving tracking out of public links", () => {
  const variant = "50217e88-be03-4cab-8050-e2e5e2eaa0ba";
  const category = storefrontRoute(new URL("https://a.ecommerce.test/categorias/abarrotes?page=2&utm_source=lab"));
  const listing = storefrontRoute(new URL("https://a.ecommerce.test/productos/leche?variante=" + variant));
  expect(category && storefrontPath(category)).toBe("/categorias/abarrotes?page=2");
  expect(listing && storefrontPath(listing)).toBe("/productos/leche?variante=" + variant);
  expect(storefrontRoute(new URL("https://a.ecommerce.test/productos?page=2&page=3"))).toEqual({
    page: "products", number: null,
  });
  expect(storefrontRoute(new URL("https://a.ecommerce.test/productos/leche?variante=bad"))).toEqual({
    page: "product", slug: "leche", variant: null,
  });
});

it("keeps search filters when paging and discards an expired continuation token on restart", () => {
  const parsed = storefrontRoute(new URL("https://a.ecommerce.test/buscar?q=az%C3%BAcar&category=despensa&sort=title&cursor=1.token"));
  expect(parsed?.page).toBe("search");
  if (parsed?.page !== "search") throw new Error("Expected a search route");
  expect(parsed.invalid).toBe(false);
  expect(storefrontPath(parsed)).toBe("/buscar?q=az%C3%BAcar&category=despensa&sort=title&cursor=1.token");
  expect(searchPath(parsed.filters)).toBe("/buscar?q=az%C3%BAcar&category=despensa&sort=title");
  expect(storefrontRoute(new URL("https://a.ecommerce.test/buscar?q=x"))).toMatchObject({ invalid: true });
  expect(storefrontRoute(new URL("https://a.ecommerce.test/buscar?q=pan&sort="))).toMatchObject({
    invalid: false,
    filters: { query: "pan", sort: undefined },
  });
});

it("shares navigation and sitemap visibility for legacy content and new optional sections", () => {
  const section = { title: "Tienda", text: "" };
  const content = { home: section, products: section, about: null };
  expect(visibleStorefrontPages(content)).toEqual(["home", "products"]);
  expect(visibleStorefrontPages({
    ...content, about: section, contact: null, faq: { title: "Preguntas", items: [{ question: "¿Dónde?", answer: "Aquí" }] },
  })).toEqual(["home", "products", "about", "faq"]);
});
