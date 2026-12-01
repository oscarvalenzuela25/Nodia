import { z } from "zod";
import { DemoStorageError, readDemoRecord, writeDemoAggregate } from "../../../demo/demoStorage";
import { accountingMatchesBusinesses, demoBusinessAccountingSchema, type DemoBusinessAccounting } from "./demoBusinessAccountingSchema";
import { demoProductImageSchema, type DemoProductImage } from "./demoProductImage";
import { demoShoppingListsSchema, type DemoShoppingList } from "./demoShoppingListsSchema";
import { demoSupplierContactSchema, demoSupplierSchema, type DemoSupplier, type DemoSupplierContact } from "./demoSupplierSchemas";
import { editableQuantitySchema, measurementUnitSchema, saleSchema } from "./salesSchemas";
import type { Sale } from "./salesTypes";
import type { ProductEntity, ProductLogEntity } from "./types";

const id = z.uuidv4();
const receiptKey = z.string().refine(value => {
  const parts = value.split(":");
  return parts.length === 2 && parts.every(part => id.safeParse(part).success);
});
const version = z.int().positive();
const timestamp = z.iso.datetime({ offset: true });
const price = z.int().min(0).max(2_147_483_647);
const translate = z.object({ key: z.string(), es: z.string(), en: z.string() });
export const demoBusinessName = z.string().trim().refine(value => {
  const length = Array.from(value).length;
  return length >= 2 && length <= 255;
});
const business = z.object({
  id,
  revision: version,
  name: demoBusinessName,
  is_active: z.boolean(),
  translates: z.array(translate),
  created_at: timestamp,
  updated_at: timestamp,
});
const priceRule = z.object({
  target_product_id: id,
  fields: z.array(z.enum(["sale_price", "cost_price", "cost_price_tax"])).min(1).max(3),
});
const productData = z.object({
  code: z.string().nullable(),
  measurement_unit: measurementUnitSchema.optional(),
  barcode: z.string().nullable().optional(),
  offer_price: price.nullable().optional(),
  has_stock: z.boolean().nullable().optional(),
  name: z.string().trim().min(1).refine(value => Array.from(value).length <= 255),
  alias: z.string().nullable().optional(),
  cost_price: price,
  cost_price_tax: price,
  sale_price: price,
  stock: editableQuantitySchema,
});
const productHistory = productData.extend({
  id,
  product_id: id,
  is_offer_enabled: z.boolean().nullable().optional(),
  track_stock: z.boolean().nullable().optional(),
  product_version: version.nullable().optional(),
  created_at: timestamp,
  updated_at: timestamp,
});
const product = productData.extend({
  id,
  business_id: id,
  provider_id: id.nullable().optional(),
  is_offer_enabled: z.boolean().optional(),
  track_stock: z.boolean().optional(),
  allow_zero_stock_sales: z.boolean().optional(),
  version: version.optional(),
  price_update_rule: priceRule.nullable().optional(),
  price_update_divisor: z.number().positive().optional(),
  effective_price: z.string().regex(/^(0|[1-9]\d*)$/u).nullable().optional(),
  price_source: z.enum(["regular", "offer"]).nullable().optional(),
  image: z.null().optional(),
  previous_price_snapshot: productHistory.nullable().optional(),
  is_active: z.boolean(),
  created_at: timestamp.optional(),
  updated_at: timestamp.optional(),
});

const schema = z.strictObject({
  version: z.literal(1),
  businesses: z.array(business),
  products: z.array(product),
  sales: z.array(saleSchema),
  saleReceipts: z.record(receiptKey, z.object({ businessId: id, fingerprint: z.string().regex(/^[a-f0-9]{64}$/u), sale: saleSchema })),
  productLogs: z.array(productHistory),
  productImages: z.record(id, demoProductImageSchema).optional(),
  accounting: demoBusinessAccountingSchema.optional(),
  shoppingLists: demoShoppingListsSchema.optional(),
  suppliers: z.array(demoSupplierSchema).default([]),
  supplierContacts: z.array(demoSupplierContactSchema).default([]),
});

export type DemoBusiness = z.infer<typeof business>;
export type BusinessDemoState = {
  version: 1;
  businesses: DemoBusiness[];
  products: ProductEntity[];
  sales: Sale[];
  saleReceipts: Record<string, { businessId: string; fingerprint: string; sale: Sale }>;
  productLogs: ProductLogEntity[];
  productImages?: Record<string, DemoProductImage>;
  accounting?: DemoBusinessAccounting;
  shoppingLists?: DemoShoppingList[];
  suppliers: DemoSupplier[];
  supplierContacts: DemoSupplierContact[];
};

export class DemoBusinessError extends DemoStorageError {
  readonly key: `business:${string}`;

  constructor(key: `business:${string}`, code: DemoStorageError["code"] = "conflict") {
    super(code);
    this.name = "DemoBusinessError";
    this.key = key;
  }
}

function toUniqueSet(rows: readonly { id: string }[]): Set<string> {
  const values = new Set(rows.map(row => row.id));
  if (values.size !== rows.length) throw new DemoStorageError("invalid");
  return values;
}

export function parseBusinessDemo(value: unknown): BusinessDemoState {
  if (value === undefined) return { version: 1, businesses: [], products: [], sales: [], saleReceipts: {}, productLogs: [],
    suppliers: [], supplierContacts: [] };
  const saved = schema.safeParse(value);
  if (!saved.success) throw new DemoStorageError("invalid", saved.error);
  const { businesses, products, sales, saleReceipts, productLogs, productImages, accounting, shoppingLists, suppliers, supplierContacts } = saved.data;
  const businessIds = toUniqueSet(businesses);
  const productIds = toUniqueSet(products);
  const productScopes = new Map(products.map(item => [item.id, item.business_id]));
  const saleIds = toUniqueSet(sales);
  const supplierIds = toUniqueSet(suppliers);
  const supplierScopes = new Map(suppliers.map(row => [row.id, row.business_id]));
  toUniqueSet(supplierContacts);
  const matchesScope = (sale: Sale) => businessIds.has(sale.business_id) &&
    sale.items.every(item => productScopes.get(item.product_id) === sale.business_id);
  toUniqueSet(productLogs);
  if (suppliers.some(row => !businessIds.has(row.business_id)) || supplierContacts.some(row => !supplierIds.has(row.provider_id)) ||
    products.some(row => !businessIds.has(row.business_id) || (row.provider_id && supplierScopes.get(row.provider_id) !== row.business_id)) ||
    sales.some(sale => !matchesScope(sale)) ||
    productLogs.some(log => !productIds.has(log.product_id)) ||
    (productImages && Object.keys(productImages).some(productId => !productIds.has(productId))) ||
    (accounting && (!accountingMatchesBusinesses(accounting, businessIds) || accounting.invoices.some(row =>
      row.provider_id !== null && supplierScopes.get(row.provider_id) !== row.business_id))) ||
    shoppingLists?.some(list => !businessIds.has(list.business_id) ||
      [...list.items, ...list.initial.items].some(item => productScopes.get(item.product_id) !== list.business_id)) ||
    Object.entries(saleReceipts).some(([key, receipt]) =>
      !key.startsWith(`${receipt.businessId}:`) || receipt.sale.business_id !== receipt.businessId ||
      !saleIds.has(receipt.sale.id) || !matchesScope(receipt.sale))) {
    throw new DemoStorageError("invalid");
  }
  return saved.data;
}

export function requireDemoBusiness(state: BusinessDemoState, id: string): DemoBusiness {
  const business = state.businesses.find(record => record.id === id);
  if (!business) throw new DemoBusinessError("business:demo_business_missing");
  return business;
}

export async function readBusinessDemo(signal?: AbortSignal): Promise<BusinessDemoState> {
  return parseBusinessDemo(await readDemoRecord("businesses", "current", signal));
}

export function writeBusinessDemo<T>(
  update: (state: BusinessDemoState) => T,
  signal?: AbortSignal,
): Promise<T> {
  return writeDemoAggregate("businesses", current => {
    const state = parseBusinessDemo(current);
    const result = update(state);
    return { data: parseBusinessDemo(state), result };
  }, signal);
}
