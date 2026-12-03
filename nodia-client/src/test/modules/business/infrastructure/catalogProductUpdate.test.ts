import { expect, it } from "vitest";
import { buildCatalogProductUpdate } from "../../../../modules/business/infrastructure/catalogProductUpdate";
import type { ProductFormData } from "../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal";

it("keeps publication-only edits from writing any catalog fields and uses an explicitly reviewed version", () => {
  const form: ProductFormData = {
    code: "0005", name: "Café", alias: null, barcode: null, measurement_unit: "unit",
    cost_price: 1500, cost_price_tax: 1785, sale_price: 2000, offer_price: null,
    is_offer_enabled: false, is_active: true, expected_version: 3,
    publication: { value: false, expectedVersion: 2, only: true },
  };
  const result = buildCatalogProductUpdate(form, { id: "50", version: 4 }, 1);
  expect(result).toStrictEqual({ expected_version: 4, expected_publication_version: 2, is_publish: false });
});
