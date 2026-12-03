import { describe, expect, it } from "vitest";
import {
  buildProductFieldChanges, classifyGalleryFiles, galleryOrderMatches, moveDraftImage,
  previewProductFields, productDraftIsDirty, rebaseGallery,
} from "../../../../../../modules/business/pages/ProductDetail/infrastructure/productDetailDraft";
import {
  productFormDefaults, productFormSchema,
} from "../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/productFormSchema";
import type { ProductDetailData } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/services";

const product: ProductDetailData["product"] = {
  id: "11", business_id: "00000000-0000-4000-8000-000000000000", provider_id: null, code: null,
  barcode: "001100", name: "Producto histórico", alias: null, measurement_unit: "unit",
  cost_price: 100, cost_price_tax: 119, sale_price: 197, offer_price: null,
  is_offer_enabled: false, effective_price: "197", price_source: "regular",
  stock: 2.5, has_stock: null, track_stock: true, allow_zero_stock_sales: false,
  is_active: true, is_publish: false, price_update_rule: null, ocr_price_division: null,
  price_update_divisor: 1, version: 1, publication_version: 1,
  created_at: "2026-01-03T00:00:00Z", updated_at: "2026-01-03T00:00:00Z",
};

describe("product detail draft", () => {
  it("sends only reviewed fields and never normalizes a legacy sale price during a publication-only edit", () => {
    const form = { ...productFormDefaults(product), is_publish: true, name: " Producto histórico ", stock: "2.500" };
    expect(buildProductFieldChanges(product, form, productFormSchema.parse(form))).toEqual({ is_publish: true });
    expect(previewProductFields(product, { is_publish: true })).toMatchObject({ effective_price: "197", is_publish: true });
  });

  it("treats equivalent normalization as clean and retains an invalid user edit as dirty", () => {
    const rounded = { ...product, sale_price: 200 };
    expect(productDraftIsDirty(rounded, { ...productFormDefaults(rounded), sale_price: 201 })).toBe(false);
    expect(productDraftIsDirty(rounded, { ...productFormDefaults(rounded), stock: "" })).toBe(true);
  });

  it("sends a confirmed balance on a unit change even when its numeric value matches the old balance", () => {
    const form = { ...productFormDefaults(product), measurement_unit: "kg" as const };
    const changes = buildProductFieldChanges(product, form, productFormSchema.parse(form));
    expect(changes).toEqual({ measurement_unit: "kg", stock: 2.5 });
  });

  it("recomputes the displayed sale price from the validated draft, including a valid zero offer", () => {
    const form = { ...productFormDefaults(product), sale_price: 216, is_offer_enabled: true, offer_price: 0 };
    const changes = buildProductFieldChanges(product, form, productFormSchema.parse(form));
    expect(changes).toMatchObject({ sale_price: 220, is_offer_enabled: true, offer_price: 0 });
    expect(previewProductFields(product, changes)).toMatchObject({ effective_price: "0", price_source: "offer" });
  });
});

describe("product gallery draft", () => {
  it("keeps valid files from a mixed selection and diagnoses errors individually at the limit", () => {
    const work = new File(["image"], "work.png", { type: "image/png" });
    const wrongFormat = new File(["text"], "not-image.txt", { type: "text/plain" });
    const empty = new File([], "empty.png", { type: "image/png" });
    const overflow = new File(["image"], "overflow.webp", { type: "image/webp" });
    expect(classifyGalleryFiles([wrongFormat, empty, work, overflow], 9)).toEqual({
      accepted: [work],
      rejected: [
        { file: wrongFormat, reason: "type" },
        { file: empty, reason: "size" },
        { file: overflow, reason: "limit" },
      ],
    });
  });

  it("compares gallery identity and order and preserves additions by another editor during explicit review", () => {
    const saved = [{ id: "front" }, { id: "side" }, { id: "label" }];
    const reordered = moveDraftImage(saved, 1, 0);
    const onlySideAndLabel = reordered.filter(({ id }) => id !== "front");
    expect(galleryOrderMatches(saved, saved)).toBe(true);
    expect(galleryOrderMatches(reordered, saved)).toBe(false);
    expect(rebaseGallery(saved, saved, reordered)).toEqual(reordered);
    expect(rebaseGallery(onlySideAndLabel, saved, [{ id: "front" }, { id: "side" }, { id: "new" }]))
      .toEqual([{ id: "side" }, { id: "new" }]);
  });
});
