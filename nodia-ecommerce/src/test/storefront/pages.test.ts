import { expect, it } from "vitest";
import { storefrontPage } from "../../storefront/pages";

it("matches the three supported page paths and rejects paths without a published representation", () => {
  expect(storefrontPage("/")).toBe("home");
  expect(storefrontPage("/productos")).toBe("products");
  expect(storefrontPage("/productos/")).toBe("products");
  expect(storefrontPage("/paginas/nosotros")).toBe("about");
  expect(storefrontPage("/productos/sin-ficha")).toBeUndefined();
  expect(storefrontPage("/paginas/contacto")).toBeUndefined();
});
