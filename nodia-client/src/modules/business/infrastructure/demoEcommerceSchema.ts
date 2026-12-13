import { z } from "zod";
import { demoStorefrontLimits, isDemoStorefront } from "../../../../../shared/ecommerce/demo-channel";
import type { DemoStorefront } from "../../../../../shared/ecommerce/demo-channel";
import { DemoStorageError } from "../../../demo/demoStorage";
import type { BusinessDemoState } from "./demoBusinessState";

const limits = demoStorefrontLimits;
const id = z.uuidv4();
const locale = z.enum(["es", "en"]);

function editorialText(max: number) {
  return z.string().trim().max(max * 2)
    .refine(value => !value.includes("\0") && [...value].length <= max);
}

const label = editorialText(limits.label).refine(value => value.length > 0);
export const demoEcommerceProductDraftSchema = z.strictObject({
  description: editorialText(limits.productDescription),
  category: label.nullable(),
  options: z.array(z.strictObject({
    name: label,
    values: z.array(label).min(1).max(limits.optionValues)
      .refine(values => new Set(values).size === values.length),
  })).max(limits.optionGroups)
    .refine(options => new Set(options.map(option => option.name)).size === options.length),
  hidden: z.boolean(),
});

export const demoEcommerceDraftSchema = z.strictObject({
  name: editorialText(limits.name).refine(value => value.length > 0),
  description: editorialText(limits.description),
  locale,
  products: z.record(id, demoEcommerceProductDraftSchema),
});

const demoEcommerceStateSchema = z.strictObject({
  revision: id,
  activeBusinessId: id.nullable(),
  stores: z.record(id, z.strictObject({
    draft: demoEcommerceDraftSchema,
    published: z.custom<DemoStorefront>(isDemoStorefront).nullable(),
  })),
});

export type DemoEcommerceDraft = z.output<typeof demoEcommerceDraftSchema>;
export type DemoEcommerceState = z.output<typeof demoEcommerceStateSchema>;

function ecommerceMatchesBusinesses(
  ecommerce: DemoEcommerceState,
  businessIds: ReadonlySet<string>,
  productScopes: ReadonlyMap<string, string>,
): boolean {
  const { activeBusinessId, stores } = ecommerce;
  return (!activeBusinessId || Object.hasOwn(stores, activeBusinessId)) &&
    Object.entries(stores).every(([businessId, store]) => businessIds.has(businessId) &&
      Object.keys(store.draft.products).every(id => productScopes.get(id) === businessId) &&
      (!store.published || store.published.products.every(product => productScopes.get(product.id) === businessId)));
}

export function parseDemoEcommerceState(value: unknown, business: BusinessDemoState): DemoEcommerceState | undefined {
  if (value === undefined) return;
  const parsed = demoEcommerceStateSchema.safeParse(value);
  if (!parsed.success) throw new DemoStorageError("invalid", parsed.error);
  const businessIds = new Set(business.businesses.map(record => record.id));
  const productScopes = new Map(business.products.map(product => [product.id, product.business_id]));
  if (!ecommerceMatchesBusinesses(parsed.data, businessIds, productScopes)) throw new DemoStorageError("invalid");
  return parsed.data;
}
