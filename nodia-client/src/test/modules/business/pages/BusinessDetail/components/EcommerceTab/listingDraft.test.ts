import { describe, expect, it } from "vitest";
import { listingDraftPayload, newListingVariant } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/listingDraft";
import { listingForm } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/listingSchemas";
import type { ListingForm } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/listingSchemas";

const color = "4ce467cf-0527-41d9-8161-afaa95deded9";
const sand = "534aa646-44af-4e48-bf93-9ad0ef0382bf";
const retiredValue = "04109064-9be3-4b21-99de-08317ce21e9a";
const size = "5ee23ab8-3005-465a-b40f-af0d794e0425";
const small = "ca0a3e31-d585-472e-98fd-0920abd6dea1";

function draft(): ListingForm {
  return {
    title: "Almohada de prueba", slug: "almohada-de-prueba", summary: "", descriptionMarkdown: "",
    seoTitle: "", seoDescription: "", options: [
      { ref: size, name: "Tamaño", values: [{ ref: small, label: "Pequeño" }] },
      { ref: color, savedId: color, name: "Color", values: [{ ref: sand, savedId: sand, label: "Arena" }] },
    ],
    variants: [{
      ...newListingVariant(), productId: "9007199254740993", assignments: {
        [color]: sand, [size]: small, [retiredValue]: retiredValue,
      },
    }],
  };
}

describe("borrador de ficha", () => {
  it("conserva IDs existentes y resuelve referencias locales después de mover opciones", () => {
    const values = draft();
    values.options.reverse();
    const body = listingDraftPayload(listingForm.parse(values));
    expect(body.options).toEqual([
      { id: color, name: "Color", values: [{ id: sand, label: "Arena" }] },
      { optionRef: size, name: "Tamaño", values: [{ valueRef: small, label: "Pequeño" }] },
    ]);
    expect(body.variants[0]).toMatchObject({
      productId: "9007199254740993",
      values: [{ optionId: color, valueId: sand }, { optionRef: size, valueRef: small }],
      weightGrams: null, dimensionsMm: null,
    });
  });

  it("marca la asignación incompleta de una variante activa y permite conservar una inactiva", () => {
    const values = draft();
    values.variants[0].assignments[size] = undefined;
    const invalid = listingForm.safeParse(values);
    expect(invalid.success).toBe(false);
    if (invalid.success) throw new Error("Se aceptó una combinación incompleta");
    expect(invalid.error.issues.map(issue => issue.path)).toContainEqual(["variants", 0, "assignments", size]);
    values.variants[0].isActive = false;
    expect(listingDraftPayload(listingForm.parse(values)).variants[0].values).toEqual([{ optionId: color, valueId: sand }]);
  });

  it("detecta combinaciones repetidas de variantes activas pero conserva una variante inactiva del mismo SKU", () => {
    const values = draft();
    values.variants.push({ ...values.variants[0], productId: "8" });
    const invalid = listingForm.safeParse(values);
    expect(invalid.success).toBe(false);
    if (invalid.success) throw new Error("Se aceptó una combinación repetida");
    expect(invalid.error.issues[0].message).toBe("business:ecommerce.variant_combination_conflict");
    values.variants[1] = { ...values.variants[0], isActive: false };
    expect(listingForm.safeParse(values).success).toBe(true);
  });
});
