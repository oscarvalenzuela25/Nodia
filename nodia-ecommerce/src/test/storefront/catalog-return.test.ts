import { expect, it } from "vitest";
import { matchesCatalogReferrer, parseCatalogReturn } from "../../storefront/catalog-return";

const origin = "https://a.ecommerce.test";
const record = {
  storeId: "77b3456f-6b5c-4294-bc20-ea14417b0c70",
  listingId: "ccfd50fa-4b92-4489-b697-13bbe745ecc1",
  slug: "especial",
  path: "/buscar?q=leche&sort=title&cursor=page.next",
  scroll: 240,
  restore: true,
};

it("preserves the search continuation or numbered category and accepts the same listing after selecting a variant", () => {
  expect(parseCatalogReturn(JSON.stringify(record))).toEqual(record);
  const category = { ...record, path: "/categorias/abarrotes?page=2" };
  expect(parseCatalogReturn(JSON.stringify(category))).toEqual(category);
  expect(matchesCatalogReferrer(origin + record.path + "&utm_source=home", origin, record)).toBe(true);
  expect(matchesCatalogReferrer(origin + "/productos/especial?variante=7b44f61a-35a9-4610-b1a6-09a8e1e6efe5", origin, record)).toBe(true);
});

it("discards records and referrers for other stores, paths or malformed filters", () => {
  expect(parseCatalogReturn(JSON.stringify({ ...record, path: "//b.ecommerce.test/productos" }))).toBeUndefined();
  expect(parseCatalogReturn(JSON.stringify({ ...record, path: "/paginas/contacto" }))).toBeUndefined();
  expect(parseCatalogReturn(JSON.stringify({ ...record, path: "/productos?page=0" }))).toBeUndefined();
  expect(matchesCatalogReferrer("https://b.ecommerce.test" + record.path, origin, record)).toBe(false);
  expect(matchesCatalogReferrer(origin + "/productos/otra-ficha", origin, record)).toBe(false);
});
