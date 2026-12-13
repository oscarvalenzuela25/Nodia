import { z } from "zod";

const required = "business:ecommerce.required_field";
const tooLong = "business:ecommerce.text_too_long";
const invalid = "business:ecommerce.invalid_input";
const uuid = z.uuidv4();
const version = z.string().regex(/^(?:0|[1-9]\d{0,18})$/);
const within = (limit: number) => (value: string) => Array.from(value).length <= limit;
const title = (limit: number) => z.string().trim().min(1, required).refine(within(limit), tooLong);
const slug = (limit: number) => z.string().trim().min(1, required).max(limit, tooLong)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "business:ecommerce.invalid_slug");

export const maxCollectionMembers = 200;
export const maxAttributeDefinitions = 24;
export const maxAttributeTerms = 64;
export const attributeUnits = z.enum(["g", "kg", "mL", "L", "un"]);
export const attributeScope = z.enum(["listing", "variant"]);
export const attributeType = z.enum(["term", "quantity"]);
export const collectionState = z.enum(["draft", "published", "archived"]);
export const collectionAction = z.enum(["publish", "withdraw", "archive"]);
export const organizationScope = z.object({ businessId: z.uuid(), storeId: z.uuid() });

const collectionFields = z.object({
  slug: slug(96),
  title: title(160),
  description: z.string().trim().refine(within(4_000), tooLong),
});
const collectionFormMember = z.object({
  listingId: uuid,
  title: title(160),
  eligible: z.boolean().nullable(),
});
export const collectionForm = collectionFields.extend({
  members: z.array(collectionFormMember).max(maxCollectionMembers, invalid)
    .refine(members => unique(members.map(member => member.listingId)), invalid),
});
export const collectionSummary = collectionFields.extend({
  id: uuid,
  description: collectionFields.shape.description.nullable(),
  version,
  state: collectionState,
  publication: z.object({ version, slug: slug(96) }).nullable(),
});
export const collectionDetail = collectionSummary.extend({
  ...organizationScope.shape,
  members: z.array(collectionFormMember.extend({
    eligible: z.boolean(), position: z.number().int().positive().max(maxCollectionMembers),
  }))
    .max(maxCollectionMembers)
    .refine(members => unique(members.map(member => member.listingId)) && unique(members.map(member => member.position))),
});
export const collectionPage = organizationScope.extend({
  items: z.array(collectionSummary).max(48),
  nextCursor: z.string().min(1).max(2048).nullable(),
});

const attributeTerm = z.object({
  id: uuid,
  key: slug(64),
  label: title(120),
});
export const attributeDefinition = z.object({
  id: uuid,
  key: slug(64),
  label: title(120),
  scope: attributeScope,
  type: attributeType,
  isVisible: z.boolean(),
  isFilterable: z.boolean(),
  terms: z.array(attributeTerm).max(maxAttributeTerms, invalid),
}).superRefine((definition, context) => {
  if (definition.isFilterable && !definition.isVisible) {
    context.addIssue({ code: "custom", message: "business:ecommerce.attribute_filter_requires_visibility", path: ["isFilterable"] });
  }
  if (definition.type === "term") markDuplicateKeys(definition.terms, context, "terms");
});

export const attributeDefinitionsForm = z.object({
  definitions: z.array(attributeDefinition).max(maxAttributeDefinitions, invalid),
}).superRefine(({ definitions }, context) => markDuplicateKeys(definitions, context, "definitions"));

const attributeRevision = organizationScope.extend({
  draftVersion: version,
  publishedVersion: version.nullable(),
});
export const attributesSummary = attributeRevision.extend({ definitions: attributeDefinitionsForm.shape.definitions });
const valueOrigin = z.object({ definitionId: uuid, variantId: uuid.nullable() });
export const attributeValue = z.union([
  valueOrigin.extend({ termId: uuid }),
  valueOrigin.extend({
    amount: z.string(),
    unit: attributeUnits,
  }).refine(value => isValidAttributeQuantity(value.amount, value.unit)),
]);
export const attributeMapping = z.object({
  definitionId: uuid,
  optionId: uuid,
  terms: z.array(z.object({ valueId: uuid, termId: uuid })).min(1).max(100)
    .refine(terms => unique(terms.map(item => item.valueId))),
});
export const listingAttributes = attributeRevision.extend({
  listingId: uuid,
  values: z.array(attributeValue).max(maxAttributeDefinitions * 100),
  mappings: z.array(attributeMapping).max(maxAttributeDefinitions),
});

export type CollectionForm = z.infer<typeof collectionForm>;
export type CollectionSummary = z.infer<typeof collectionSummary>;
export type CollectionDetail = z.infer<typeof collectionDetail>;
export type CollectionAction = z.infer<typeof collectionAction>;
export type AttributesSummary = z.infer<typeof attributesSummary>;
export type AttributeDefinition = z.infer<typeof attributeDefinition>;
export type AttributeDefinitionsForm = z.infer<typeof attributeDefinitionsForm>;
export type AttributeTerm = z.infer<typeof attributeTerm>;
export type AttributeUnit = z.infer<typeof attributeUnits>;
export type AttributeValue = z.infer<typeof attributeValue>;
export type AttributeMapping = z.infer<typeof attributeMapping>;
export type ListingAttributes = z.infer<typeof listingAttributes>;

const unique = <T,>(items: T[]) => new Set(items).size === items.length;

function markDuplicateKeys<Entry extends { key: string }>(
  entries: Entry[], context: z.RefinementCtx, field: "definitions" | "terms",
) {
  const seen = new Set<string>();
  entries.forEach(({ key }, index) => {
    if (seen.has(key)) {
      context.addIssue({ code: "custom", message: "business:ecommerce.attribute_key_duplicate", path: [field, index, "key"] });
    }
    seen.add(key);
  });
}

export function newAttributeTerm(): AttributeTerm {
  return { id: crypto.randomUUID(), label: "", key: "" };
}

export function newAttributeDefinition(): AttributeDefinition {
  return {
    id: crypto.randomUUID(), label: "", key: "", scope: "listing", type: "term",
    isVisible: true, isFilterable: false, terms: [],
  };
}

const scaleByUnit: Record<AttributeUnit, bigint> = { g: 1n, kg: 1000n, mL: 1n, L: 1000n, un: 1n };

export function isValidAttributeQuantity(amount: string, unit: AttributeUnit) {
  if (!/^(?:0|[1-9]\d{0,9})(?:[.,]\d{1,3})?$/.test(amount)) return false;
  const [whole, fraction] = amount.split(/[.,]/);
  if (unit === "un" && fraction !== undefined && /[1-9]/.test(fraction)) return false;
  const thousandths = (BigInt(whole) * 1000n + BigInt((fraction ?? "").padEnd(3, "0"))) * scaleByUnit[unit];
  return thousandths > 0n && thousandths <= 1_000_000_000_000n;
}
