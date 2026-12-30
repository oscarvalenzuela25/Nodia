import { z } from "zod";
import { canUseDemoMarketData } from "../../../demo/demoQuerySync";
import { DemoStorageError } from "../../../demo/demoStorage";
import useAuthStore from "../../../store/authStore";
import { roundSalePrice, SALE_PRICE_MAX } from "../../../utils/salePrice";
import {
  readBusinessDemo, requireDemoBusiness, writeBusinessDemo, type BusinessDemoState,
} from "./demoBusinessState";
import { validateDemoProductImage, type DemoProductImageChange } from "./demoProductImage";
import { MEASUREMENT_UNITS } from "./measurementUnits";
import { changedPriceUpdateFields, previewPriceUpdate } from "./priceUpdate";
import { normalizeProductAlias, productAliasFits } from "./productAliases";
import { productCodeFits } from "./productCodes";
import { isStockQuantity } from "./productStock";
import { barcodeValue } from "./salesPolicies";
import type {
  CreateProductPayload, GetProductLogsResponse, GetProductsParams, GetProductsResponse, ProductEntity, ProductLogEntity,
  ProductPriceUpdateRule, ProductWithLocalPhoto, UpdateProductPayload,
} from "./types";

class DemoCatalogError extends DemoStorageError {
  readonly key: `product:${string}`;
  constructor(key: `product:${string}`, kind: "invalid" | "conflict") {
    super(kind);
    this.key = key;
    this.name = "DemoCatalogError";
  }
}

export function demoCatalogErrorKey(error: unknown) {
  return error instanceof DemoCatalogError ? error.key : undefined;
}

const invalid = (key: `product:${string}`): never => { throw new DemoCatalogError(key, "invalid"); };
const conflict = (key: `product:${string}`): never => { throw new DemoCatalogError(key, "conflict"); };
const productName = z.string().trim().min(1).refine(value => Array.from(value).length <= 255 && !value.includes("\0"));
const money = z.number().int().min(0).max(SALE_PRICE_MAX);
const version = z.number().int().min(1).max(SALE_PRICE_MAX);
const code = z.string().trim().refine(value => productCodeFits(value) && !value.includes("\0"))
  .nullable().transform(value => value || null);
const alias = z.string().nullable().refine(value => productAliasFits(value) && !value?.includes("\0")).transform(normalizeProductAlias);
const barcode = z.string().refine(value => {
  try { return barcodeValue(value) === value && !/\p{Cc}/u.test(value); } catch { return false; }
}).nullable();
const priceRule = z.strictObject({
  target_product_id: z.uuidv4(),
  fields: z.array(z.enum(["sale_price", "cost_price", "cost_price_tax"])).min(1).max(3)
    .refine(fields => new Set(fields).size === fields.length),
}).nullable();

const productFields = z.strictObject({
  name: productName,
  code: code.optional(),
  alias: alias.optional(),
  measurement_unit: z.enum(MEASUREMENT_UNITS).optional(),
  barcode: barcode.optional(),
  cost_price: money,
  cost_price_tax: money,
  sale_price: money,
  offer_price: money.nullable().optional(),
  is_offer_enabled: z.boolean().optional(),
  track_stock: z.boolean().optional(),
  allow_zero_stock_sales: z.boolean().optional(),
  stock: z.number().refine(isStockQuantity).optional(),
  is_active: z.boolean().optional(),
  provider_id: z.uuidv4().nullable().optional(),
});
const createSchema = productFields.extend({ business_id: z.uuidv4() });
const updateSchema = productFields.partial().extend({
  expected_version: version,
  price_update_rule: priceRule.optional(),
  price_update_divisor: z.number().positive().optional(),
  price_update_target_expected_version: version.optional(),
  // Existing shared callers still send this while editing price in the POS.
  has_stock: z.boolean().optional(),
});

function readFields<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  switch (parsed.error.issues[0]?.path[0]) {
    case "expected_version": return invalid("product:version_required");
    case "barcode": return invalid("product:invalid_barcode");
    case "measurement_unit": return invalid("product:invalid_measurement_unit");
    case "stock": return invalid("product:invalid_stock");
    case "price_update_rule": return invalid("product:invalid_price_update_rule");
    case "price_update_divisor": return invalid("product:invalid_price_update_divisor");
    case "cost_price":
    case "cost_price_tax":
    case "sale_price":
    case "offer_price": return invalid("product:invalid_price");
    default: throw new DemoStorageError("invalid", parsed.error);
  }
}

function projectPrice(product: ProductEntity): ProductEntity {
  const salePrice = roundSalePrice(product.sale_price) ?? invalid("product:invalid_price");
  const selected = product.is_offer_enabled ? product.offer_price ?? invalid("product:selected_price_missing") : salePrice;
  return {
    ...product,
    sale_price: salePrice,
    effective_price: String(selected),
    price_source: product.is_offer_enabled ? "offer" : "regular",
  };
}

function verifyUnique(state: BusinessDemoState, product: ProductEntity) {
  for (const other of state.products) {
    if (other.id === product.id || other.business_id !== product.business_id) continue;
    if (product.barcode && other.barcode === product.barcode) conflict("product:barcode_conflict");
    if (product.code && other.code === product.code) conflict("product:code_conflict");
  }
}

function requireProduct(state: BusinessDemoState, businessId: string, id: string): ProductEntity {
  return state.products.find(row => row.id === id && row.business_id === businessId) ?? conflict("product:not_found");
}

function verifyProviderScope(state: BusinessDemoState, businessId: string, providerId?: string | null) {
  if (providerId && !state.suppliers.some(row => row.business_id === businessId && row.id === providerId)) {
    invalid("product:demo_provider_unavailable");
  }
}

function pushSnapshot(state: BusinessDemoState, product: ProductEntity, now: string) {
  const snapshot: ProductLogEntity = {
    id: crypto.randomUUID(),
    product_id: product.id,
    name: product.name,
    code: product.code,
    alias: product.alias,
    barcode: product.barcode,
    measurement_unit: product.measurement_unit,
    cost_price: product.cost_price,
    cost_price_tax: product.cost_price_tax,
    sale_price: product.sale_price,
    offer_price: product.offer_price,
    is_offer_enabled: product.is_offer_enabled,
    track_stock: product.track_stock,
    stock: product.stock,
    product_version: product.version,
    created_at: now,
    updated_at: now,
  };
  state.productLogs.push(snapshot);
}

function validateStock(previous: ProductEntity | undefined, fields: Partial<ProductEntity>) {
  const tracks = fields.track_stock ?? previous?.track_stock ?? true;
  if (!tracks && fields.stock !== undefined) invalid("product:stock_tracking_disabled");
  if (tracks && previous && fields.measurement_unit !== undefined &&
      fields.measurement_unit !== (previous.measurement_unit ?? "unit") && fields.stock === undefined) {
    invalid("product:stock_quantity_required");
  }
}

function ruleTarget(state: BusinessDemoState, source: ProductEntity, rule: ProductPriceUpdateRule) {
  const target = state.products.find(row => row.id === rule.target_product_id &&
    row.business_id === source.business_id && row.id !== source.id && row.is_active);
  if (!target) return invalid("product:price_update_target_invalid");
  return target;
}

function verifyRuleGraph(state: BusinessDemoState, source: ProductEntity) {
  if (!source.price_update_rule) return;
  let current: ProductEntity | undefined = ruleTarget(state, source, source.price_update_rule);
  const visited = new Set([source.id]);
  while (current) {
    if (visited.has(current.id)) conflict("product:price_update_cycle");
    visited.add(current.id);
    const next: string | undefined = current.price_update_rule?.target_product_id;
    current = next ? state.products.find(row => row.id === next) : undefined;
  }
}

function nextVersion(product: ProductEntity) {
  const value = product.version;
  if (value === undefined || value >= SALE_PRICE_MAX) return conflict("product:version_conflict");
  return value + 1;
}

export function applyDemoProductCreate(state: BusinessDemoState, payload: CreateProductPayload, now: string) {
  const { business_id, ...data } = readFields(createSchema, payload);
  requireDemoBusiness(state, business_id);
  verifyProviderScope(state, business_id, data.provider_id);
  validateStock(undefined, data);
  const product = projectPrice({
    ...data,
    id: crypto.randomUUID(),
    business_id,
    version: 1,
    code: data.code ?? null,
    alias: data.alias ?? null,
    barcode: data.barcode ?? null,
    measurement_unit: data.measurement_unit ?? "unit",
    offer_price: data.offer_price ?? null,
    is_offer_enabled: data.is_offer_enabled ?? false,
    track_stock: data.track_stock ?? true,
    allow_zero_stock_sales: data.allow_zero_stock_sales ?? false,
    price_update_rule: null,
    price_update_divisor: 1,
    stock: data.stock ?? 0,
    is_active: data.is_active ?? true,
    created_at: now,
    updated_at: now,
  });
  verifyUnique(state, product);
  state.products.push(product);
  pushSnapshot(state, product, now);
  return product;
}

export function applyDemoProductUpdate(state: BusinessDemoState, businessId: string, id: string, payload: UpdateProductPayload, now: string) {
  requireDemoBusiness(state, businessId);
  const { expected_version, price_update_target_expected_version, ...fields } = readFields(updateSchema, payload);
  const before = requireProduct(state, businessId, id);
  if (before.version !== expected_version) conflict("product:version_conflict");
  verifyProviderScope(state, businessId, fields.provider_id);
  validateStock(before, fields);
  const updated = projectPrice({ ...before, ...fields, version: nextVersion(before), updated_at: now });
  verifyUnique(state, updated);
  if (fields.price_update_rule !== undefined) verifyRuleGraph(state, updated);

  const rule = before.price_update_rule;
  if (rule) {
    const changed = changedPriceUpdateFields(before, updated, rule.fields);
    if (changed.length) {
      if (fields.price_update_rule !== undefined || fields.price_update_divisor !== undefined) conflict("product:price_update_overlap");
      const target = ruleTarget(state, before, rule);
      if (target.version !== price_update_target_expected_version) conflict("product:price_update_target_conflict");
      const next = { ...target };
      for (const { key, amount } of previewPriceUpdate(updated, before.price_update_divisor ?? 1, changed)) {
        next[key] = amount ?? invalid("product:invalid_price");
      }
      if (changedPriceUpdateFields(target, next, changed).length) {
        const propagated = projectPrice({ ...next, version: nextVersion(target), updated_at: now });
        state.products[state.products.indexOf(target)] = propagated;
        pushSnapshot(state, propagated, now);
      }
    }
  }
  state.products[state.products.indexOf(before)] = updated;
  pushSnapshot(state, updated, now);
  return updated;
}

const lower = (value?: string | null) => (value ?? "").toLowerCase();
const contains = (value: string | null | undefined, needle: string | undefined) => !needle || lower(value).includes(lower(needle));

function matchesProduct(row: ProductEntity, q: NonNullable<GetProductsParams["q"]>): boolean {
  const idFilter = Array.isArray(q.id_in) ? q.id_in : q.id_in?.split(",");
  const sellable = row.track_stock !== true || row.allow_zero_stock_sales === true || row.stock > 0;
  return (!idFilter || idFilter.includes(row.id)) &&
    (q.is_active_eq === undefined || row.is_active === q.is_active_eq) &&
    (q.sellable_stock_eq === undefined || sellable === q.sellable_stock_eq) &&
    (q.tracked_stock_lteq === undefined || (row.track_stock === true && row.stock <= q.tracked_stock_lteq)) &&
    ([row.name, row.alias].some(value => contains(value, q.search?.trim()))) &&
    ([row.name, row.alias, row.code, row.barcode].some(value => contains(value, q.catalog_search?.trim()))) &&
    contains(row.name, q.name_cont) && contains(row.code, q.code_cont) && contains(row.barcode, q.barcode_cont) &&
    (q.code_eq === undefined || row.code === q.code_eq) &&
    (q.barcode_eq === undefined || row.barcode === q.barcode_eq) &&
    (!q.code_in || (row.code !== null && q.code_in.includes(row.code))) &&
    (!q.name_in || q.name_in.includes(row.name)) &&
    (!q.code_presence || Boolean(row.code?.trim()) === (q.code_presence === "present")) &&
    (!q.barcode_presence || Boolean(row.barcode?.trim()) === (q.barcode_presence === "present"));
}

function withLocalPhoto(state: BusinessDemoState, product: ProductEntity): ProductWithLocalPhoto {
  const localPhoto = state.productImages?.[product.id]?.blob;
  return localPhoto ? { ...product, localPhoto } : product;
}

export function projectDemoProducts(state: BusinessDemoState, params: GetProductsParams): GetProductsResponse<ProductWithLocalPhoto> {
  const { q = {} } = params;
  const businessId = q.business_id_eq;
  if (!businessId) throw new DemoStorageError("invalid");
  requireDemoBusiness(state, businessId);
  const products = state.products.filter(row => row.business_id === businessId && matchesProduct(row, q));
  const sorted = q.s === "name asc"
    ? products.toSorted((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    : products.toSorted((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || b.id.localeCompare(a.id));
  const page = params.all ? 1 : params.page ?? 1;
  const limit = params.all ? Math.max(1, products.length) : params.limit ?? 10;
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) ||
    limit < 1 || (!params.all && limit > 100)) throw new DemoStorageError("invalid");
  const rows = sorted.slice((page - 1) * limit, page * limit);
  return {
    data: params.includes ? rows.map(product => withLocalPhoto(state, product)) : rows,
    meta: { page, limit, total_items: products.length, total_pages: Math.ceil(products.length / limit) },
  };
}

export const getDemoProducts = async (params: GetProductsParams, signal?: AbortSignal) =>
  projectDemoProducts(await readBusinessDemo(signal), params);

export function projectDemoProductHistory(
  state: BusinessDemoState, businessId: string, productId: string, page: number, limit: number,
): GetProductLogsResponse {
  requireProduct(state, businessId, productId);
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new DemoStorageError("invalid");
  }
  const history = state.productLogs.filter(log => log.product_id === productId)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) ||
      (b.product_version ?? 0) - (a.product_version ?? 0) || a.id.localeCompare(b.id));
  return {
    data: history.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total_items: history.length, total_pages: Math.ceil(history.length / limit) },
  };
}

export async function getDemoProductHistory(businessId: string, productId: string, page: number, limit: number, signal?: AbortSignal) {
  return projectDemoProductHistory(await readBusinessDemo(signal), businessId, productId, page, limit);
}

export async function getDemoProduct(businessId: string, id: string, signal?: AbortSignal) {
  const state = await readBusinessDemo(signal);
  const product = withLocalPhoto(state, requireProduct(state, businessId, id));
  const supplier = state.suppliers.find(row => row.id === product.provider_id && row.business_id === businessId);
  return supplier ? { ...product, provider: supplier } : product;
}

export async function getDemoProductImage(businessId: string, id: string, signal?: AbortSignal): Promise<Blob | null> {
  const sessionVersion = useAuthStore.getState().sessionVersion;
  const state = await readBusinessDemo(signal);
  requireProduct(state, businessId, id);
  const image = state.productImages?.[id];
  if (image) await validateDemoProductImage(image);
  signal?.throwIfAborted();
  assertPhotoContext(sessionVersion);
  return image?.blob ?? null;
}

export async function getDemoProductProviderOptions(businessId: string, selectedId?: string | null, signal?: AbortSignal) {
  const state = await readBusinessDemo(signal);
  requireDemoBusiness(state, businessId);
  return state.suppliers.filter(row => row.business_id === businessId && (row.is_active || row.id === selectedId))
    .toSorted((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export async function getDemoProductByBarcode(businessId: string, value: string, signal?: AbortSignal) {
  const barcode = readFields(z.string().refine(value => !/\p{Cc}/u.test(value) && value.trim() === value && value.length <= 255 && value.length > 0), value);
  const { data } = await getDemoProducts({ limit: 1, includes: true, q: { business_id_eq: businessId, barcode_eq: barcode } }, signal);
  return data[0] ?? null;
}

function applyDemoProductImage(state: BusinessDemoState, product: ProductEntity, photo?: DemoProductImageChange): ProductWithLocalPhoto {
  if (photo?.kind === "replace") {
    const images = state.productImages ??= {};
    images[product.id] = photo.image;
  } else if (photo?.kind === "remove" && state.productImages) {
    delete state.productImages[product.id];
  }
  return withLocalPhoto(state, product);
}

function assertPhotoContext(sessionVersion: number): void {
  if (!canUseDemoMarketData() || useAuthStore.getState().sessionVersion !== sessionVersion) {
    throw new DOMException("Visitor context ended", "AbortError");
  }
}

export async function createDemoProduct(payload: CreateProductPayload, photo?: DemoProductImageChange): Promise<ProductWithLocalPhoto> {
  const sessionVersion = useAuthStore.getState().sessionVersion;
  assertPhotoContext(sessionVersion);
  if (photo?.kind === "replace") await validateDemoProductImage(photo.image);
  assertPhotoContext(sessionVersion);
  return writeBusinessDemo(state => applyDemoProductImage(state, applyDemoProductCreate(state, payload, new Date().toISOString()), photo));
}

export async function updateDemoProduct(businessId: string, id: string, payload: UpdateProductPayload, photo?: DemoProductImageChange): Promise<ProductWithLocalPhoto> {
  const sessionVersion = useAuthStore.getState().sessionVersion;
  assertPhotoContext(sessionVersion);
  if (photo?.kind === "replace") await validateDemoProductImage(photo.image);
  assertPhotoContext(sessionVersion);
  return writeBusinessDemo(state => applyDemoProductImage(state, applyDemoProductUpdate(state, businessId, id, payload, new Date().toISOString()), photo));
}
