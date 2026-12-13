import { describe, expect, it } from "vitest";
import { collectionFormData, mergeCollectionDraft } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/collectionDraft";
import {
  attributeAssignmentFields, attributeAssignmentPayload,
} from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/listingAttributeDraft";
import type { ListingDetail } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/listingSchemas";
import { isValidAttributeQuantity } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/organizationSchemas";
import type {
  AttributeDefinition, CollectionDetail, ListingAttributes,
} from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/organizationSchemas";

const listing = "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50";
const otherListing = "7a89dc36-d2f6-4144-8a01-80686a7da62e";
const scope = {
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
};
const collection: CollectionDetail = {
  ...scope, id: "8a24ad83-6559-4069-b8a3-69562c51420f", title: "Para la once", slug: "para-la-once", description: null,
  version: "2", state: "draft", publication: null, members: [
    { listingId: otherListing, title: "Té", eligible: false, position: 2 },
    { listingId: listing, title: "Pan", eligible: true, position: 1 },
  ],
};
const termDefinition: AttributeDefinition = {
  id: "4ce467cf-0527-41d9-8161-afaa95deded9", key: "color", label: "Color", type: "term", scope: "variant",
  isFilterable: true, isVisible: true, terms: [
    { id: "534aa646-44af-4e48-bf93-9ad0ef0382bf", key: "arena", label: "Arena" },
  ],
};
const quantity: AttributeDefinition = {
  id: "ca0a3e31-d585-472e-98fd-0920abd6dea1", key: "presentacion", label: "Presentación", type: "quantity", scope: "variant",
  isFilterable: true, isVisible: true, terms: [],
};
const option = {
  id: "04109064-9be3-4b21-99de-08317ce21e9a", name: "Tono",
  values: [{ id: "5ee23ab8-3005-465a-b40f-af0d794e0425", label: "Arena" }],
};
const variant: ListingDetail["variants"][number] = {
  id: "b3aa87e7-cd4b-4aa5-af09-a110718c452c", productId: "21", isActive: true, values: [],
  dimensionsMm: null, weightGrams: null, product: {
    id: "21", name: "Taza", code: null, measurementUnit: "unit", active: true, publicationEligible: true,
    trackStock: false, allowsZeroStock: true, linkedVariantId: null, price: null, priceSource: null, reasonCodes: [],
  },
};
const draft: ListingAttributes = {
  ...scope, listingId: listing, draftVersion: "6", publishedVersion: "5",
  values: [{ definitionId: termDefinition.id, variantId: variant.id, termId: termDefinition.terms[0].id }],
  mappings: [],
};

describe("edición de colecciones", () => {
  it("carga el orden de la revisión y conserva una permuta local al revisar cambios concurrentes", () => {
    const local = collectionFormData(collection);
    expect(local.members.map(member => member.listingId)).toEqual([listing, otherListing]);
    local.members.reverse();
    const refreshed = mergeCollectionDraft(collection, local, {
      ...collection, title: "Once de temporada", version: "3",
      members: collection.members.map(member => ({ ...member, eligible: true })),
    });
    expect(refreshed.title).toBe("Once de temporada");
    expect(refreshed.members.map(member => member.listingId)).toEqual([otherListing, listing]);
    expect(refreshed.members.every(member => member.eligible)).toBe(true);
  });
});

describe("asignación de atributos de ficha", () => {
  const context = { options: [option], variants: [variant] };

  it("usa el término de la opción enlazada y mantiene la cantidad en el SKU exacto", () => {
    const input = attributeAssignmentFields(draft);
    input.values[variant.id][quantity.id] = { amount: "1,250", unit: "L" };
    input.mappings[termDefinition.id] = {
      optionId: option.id, terms: { [option.values[0].id]: termDefinition.terms[0].id },
    };
    expect(attributeAssignmentPayload(input, [termDefinition, quantity], context)).toEqual({
      payload: {
        values: [{ definitionId: quantity.id, variantId: variant.id, unit: "L", amount: "1.250" }],
        mappings: [{
          definitionId: termDefinition.id, optionId: option.id,
          terms: [{ valueId: option.values[0].id, termId: termDefinition.terms[0].id }],
        }],
      },
    });
    expect(input.values[variant.id][termDefinition.id].termId).toBe(termDefinition.terms[0].id);
  });

  it("pide términos cuando una opción se seleccionó sin valores mapeados", () => {
    const input = attributeAssignmentFields(draft);
    input.mappings[termDefinition.id] = { optionId: option.id };
    expect(attributeAssignmentPayload(input, [termDefinition], context)).toEqual({
      issue: {
        field: `mappings.${termDefinition.id}.optionId`,
        definitionId: termDefinition.id,
        message: "business:ecommerce.attribute_mapping_select_terms",
      },
    });
  });

  it("distingue un valor ausente de cero, conserva la precisión y aplica el máximo normalizado", () => {
    expect(isValidAttributeQuantity("1000000", "L")).toBe(true);
    expect(isValidAttributeQuantity("1000000.001", "L")).toBe(false);
    expect(isValidAttributeQuantity("0", "kg")).toBe(false);
    expect(isValidAttributeQuantity("2.5", "un")).toBe(false);
    expect(isValidAttributeQuantity("2.000", "un")).toBe(true);
    const input = attributeAssignmentFields(draft);
    input.values[variant.id][quantity.id] = { amount: "", unit: "mL" };
    expect(attributeAssignmentPayload(input, [quantity], context)).toMatchObject({
      issue: { subject: variant.id, field: `values.${variant.id}.${quantity.id}.amount` },
    });
  });
});
