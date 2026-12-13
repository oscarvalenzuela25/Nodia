import { z } from "zod";
import type { FieldPath } from "react-hook-form";
import type { ListingDetail } from "./listingSchemas";
import { attributeUnits, isValidAttributeQuantity, maxAttributeDefinitions } from "./organizationSchemas";
import type { AttributeDefinition, AttributeMapping, AttributeValue, ListingAttributes } from "./organizationSchemas";

export const listingAttributeSubject = "listing";
const field = z.object({ amount: z.string(), unit: attributeUnits.or(z.literal("")), termId: z.string() }).partial();
export const listingAttributeForm = z.object({
  values: z.record(z.string(), z.record(z.string(), field)),
  mappings: z.record(z.string(), z.object({ optionId: z.string(), terms: z.record(z.string(), z.string()) }).partial()),
});
export type ListingAttributeForm = z.infer<typeof listingAttributeForm>;
type MappingIssue = { field: FieldPath<ListingAttributeForm>; definitionId: string; message: string };
type ValueIssue = { field: FieldPath<ListingAttributeForm>; subject: string; message: string };
type Payload = { values: AttributeValue[]; mappings: AttributeMapping[] };
type Checked = { payload: Payload } | { issue: MappingIssue | ValueIssue };
const blankField = (): z.infer<typeof field> => ({ termId: "", amount: "", unit: "" });

export function attributeAssignmentFields(current: ListingAttributes): ListingAttributeForm {
  const values: ListingAttributeForm["values"] = {};
  for (const row of current.values) {
    const subject = row.variantId ?? listingAttributeSubject;
    values[subject] ??= {};
    values[subject][row.definitionId] = "termId" in row
      ? { ...blankField(), termId: row.termId }
      : { ...blankField(), amount: row.amount, unit: row.unit };
  }
  const mappings = Object.fromEntries(current.mappings.map(mapping => [mapping.definitionId, {
    optionId: mapping.optionId,
    terms: Object.fromEntries(mapping.terms.map(({ valueId, termId }) => [valueId, termId])),
  }]));
  return { values, mappings };
}

export function attributeAssignmentPayload(
  form: ListingAttributeForm, definitions: readonly AttributeDefinition[], listing: Pick<ListingDetail, "options" | "variants">,
): Checked {
  const mappings: AttributeMapping[] = [];
  const values: AttributeValue[] = [];
  for (const definition of definitions) {
    const mapping = form.mappings[definition.id];
    if (definition.scope === "variant" && definition.type === "term" && mapping?.optionId) {
      const option = listing.options.find(item => item.id === mapping.optionId);
      const terms = option?.values.flatMap(({ id }) => {
        const termId = mapping.terms?.[id];
        return termId ? [{ valueId: id, termId }] : [];
      }) ?? [];
      if (terms.length === 0 || terms.some(({ termId }) => !definition.terms.some(term => term.id === termId))) {
        return { issue: {
          field: `mappings.${definition.id}.optionId`, definitionId: definition.id,
          message: "business:ecommerce.attribute_mapping_select_terms",
        } };
      }
      mappings.push({ definitionId: definition.id, optionId: mapping.optionId, terms });
      continue;
    }
    const subjects = definition.scope === "listing" ? [listingAttributeSubject] : listing.variants.map(row => row.id);
    for (const subject of subjects) {
      const row = form.values[subject]?.[definition.id];
      if (!row) continue;
      const key = `values.${subject}.${definition.id}` as const;
      const identity = { definitionId: definition.id, variantId: subject === listingAttributeSubject ? null : subject };
      if (definition.type === "term") {
        if (!row.termId) continue;
        if (!definition.terms.some(term => term.id === row.termId)) return { issue: {
          field: `${key}.termId`, subject, message: "business:ecommerce.attribute_value_invalid",
        } };
        values.push({ ...identity, termId: row.termId });
        continue;
      }
      const amount = row.amount?.trim().replace(",", ".") ?? "";
      if (!amount && !row.unit) continue;
      if (!row.unit || !isValidAttributeQuantity(amount, row.unit)) return { issue: {
        field: row.unit ? `${key}.amount` : `${key}.unit`, subject, message: "business:ecommerce.attribute_quantity_invalid",
      } };
      values.push({ ...identity, amount, unit: row.unit });
    }
  }
  if (values.length > maxAttributeDefinitions * 100) return { issue: {
    field: "values", subject: listingAttributeSubject, message: "business:ecommerce.attribute_too_many_values",
  } };
  return { payload: { values, mappings } };
}
