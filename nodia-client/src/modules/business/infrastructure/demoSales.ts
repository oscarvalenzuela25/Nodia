import { z } from "zod";
import { DemoBusinessError, readBusinessDemo, requireDemoBusiness, writeBusinessDemo, type BusinessDemoState } from "./demoBusinessState";
import { measurementUnit, MEASUREMENT_UNITS, type MeasurementUnit } from "./measurementUnits";
import { lineSubtotal, quantityThousandths } from "./saleQuantities";
import { paymentMethodSchema, positiveQuantitySchema, salePaymentsSchema, saleSchema } from "./salesSchemas";
import { MAX_SALE_LINES, moneyInteger } from "./salesPolicies";
import { POS_PAYMENT_METHODS, type Sale, type SaleItem, type SaleMutation, type SaleReceipt, type SalesParams, type SalesResponse, type SalesSummary, type TopProducts } from "./salesTypes";
import type { ProductEntity } from "./types";

const maxMoney = 9223372036854775807n;
const maxVersion = 2147483647;
const version = z.number().int().min(1).max(maxVersion);
const pesos = z.string().regex(/^(0|[1-9]\d{0,18})$/).refine(value => BigInt(value) <= maxMoney);
const saleLine = z.strictObject({
  product_id: z.string().min(1).max(100),
  quantity: positiveQuantitySchema,
  expected_product_version: version,
  expected_unit_price: pesos,
  unit_price_override: pesos.nullable().optional(),
});
const checkout = z.strictObject({
  request_key: z.uuidv4(),
  items: z.array(saleLine).min(1).max(MAX_SALE_LINES)
    .refine(items => new Set(items.map(item => item.product_id)).size === items.length),
  payment_method: paymentMethodSchema.optional(),
  payment_method_description: z.string().max(500).nullable().optional(),
  payments: salePaymentsSchema.optional(),
}).refine(command => !command.payments ||
  (command.payment_method === undefined && command.payment_method_description === undefined));
const cancel = z.strictObject({
  request_key: z.uuidv4(),
  expected_version: version,
  cancellation_reason: z.string().max(500).transform(value => value.trim()).pipe(z.string().min(1)),
});
const periodParams = z.object({
  from: z.iso.datetime({ offset: true }).optional(),
  to_exclusive: z.iso.datetime({ offset: true }).optional(),
}).refine(({ from, to_exclusive: to }) => (!from && !to) || Boolean(from && to && Date.parse(from) < Date.parse(to)));
const saleParams = z.object({
  page: z.number().int().min(1).max(10000).default(1),
  limit: z.number().int().min(1).max(100).default(25),
  status: z.enum(["draft", "completed", "cancelled", "discarded"]).optional(),
  payment_method: paymentMethodSchema.optional(),
  search: z.string().trim().max(160).optional(),
}).and(periodParams);

const fail = (key: string, code: "conflict" | "invalid" = "conflict"): never => {
  throw new DemoBusinessError(`business:${key}`, code);
};
const readCommand = <T>(schema: z.ZodType<T>, input: unknown): T => {
  const result = schema.safeParse(input);
  if (!result.success) return fail("sale_invalid_command", "invalid");
  return result.data;
};
const identity = (businessId: string, key: string) => `${businessId}:${key.toLowerCase()}`;
const saleIndex = (state: BusinessDemoState, businessId: string, saleId: string) =>
  state.sales.findIndex(sale => sale.business_id === businessId && sale.id === saleId);

function prepareCheckout(products: readonly ProductEntity[], businessId: string, items: z.infer<typeof checkout>["items"], now: string) {
  const available = new Map(products.filter(product => product.business_id === businessId).map(product => [product.id, product]));
  const deductions: ProductEntity[] = [];
  let total = 0n;
  const snapshots = items.map((item, position): SaleItem => {
    const product = available.get(item.product_id);
    if (!product?.is_active) return fail("sale_product_unavailable");
    if (product.version !== item.expected_product_version) return fail("sale_product_changed");
    const regular = moneyInteger(product.sale_price);
    const offer = moneyInteger(product.offer_price);
    const offerEnabled = product.is_offer_enabled === true;
    const catalogPrice = offerEnabled ? offer : regular;
    if (regular === null || catalogPrice === null) return fail("sale_product_price_missing");
    if (catalogPrice !== item.expected_unit_price) return fail("sale_product_changed");
    if (product.track_stock === true) {
      const stock = quantityThousandths(product.stock);
      const quantity = quantityThousandths(item.quantity);
      if (stock === null || quantity === null) return fail("sale_invalid_command", "invalid");
      const after = stock - quantity;
      if (after < 0n && !product.allow_zero_stock_sales) return fail("sale_stock_insufficient");
      const nextStock = after < 0n ? 0n : after;
      if (nextStock !== stock) {
        if (product.version >= maxVersion) return fail("sale_product_changed");
        deductions.push({ ...product, stock: Number(nextStock) / 1000, version: product.version + 1, updated_at: now });
      }
    }
    const price = item.unit_price_override ?? catalogPrice;
    const lineTotal = lineSubtotal(price, item.quantity);
    total += BigInt(lineTotal);
    if (total > maxMoney) return fail("sale_amount_overflow", "invalid");
    return {
      id: crypto.randomUUID(), product_id: product.id, position, quantity: item.quantity,
      product_code_snapshot: product.code, product_barcode_snapshot: product.barcode ?? null,
      product_name_snapshot: product.name, measurement_unit_snapshot: measurementUnit(product.measurement_unit),
      regular_unit_price: regular, offer_price_snapshot: offer, is_offer_enabled_snapshot: offerEnabled,
      price_source: item.unit_price_override != null ? "manual" : offerEnabled ? "offer" : "regular",
      unit_price: price, line_total: lineTotal, product_version: product.version,
    };
  });
  return { snapshots, deductions, total };
}

type NormalizedCommand =
  | { operation: "checkout"; command: z.infer<typeof checkout> }
  | { operation: "cancel"; saleId: string; command: z.infer<typeof cancel> };

function normalizeCommand(input: SaleMutation): NormalizedCommand {
  if (input.operation === "checkout" && input.saleId === undefined) {
    const command = readCommand(checkout, input.command);
    return {
      operation: "checkout", command: {
        request_key: command.request_key.toLowerCase(),
        items: command.items.map(({ unit_price_override, ...line }) => ({
          ...line, ...(unit_price_override != null && { unit_price_override }),
        })),
        ...command.payments
          ? { payments: [...command.payments].sort((left, right) =>
            POS_PAYMENT_METHODS.indexOf(left.payment_method) - POS_PAYMENT_METHODS.indexOf(right.payment_method)) }
          : { payment_method: command.payment_method ?? "cash", payment_method_description: command.payment_method_description?.trim() || null },
      },
    };
  }
  if (input.operation === "cancel") {
    const command = readCommand(cancel, input.command);
    return {
      operation: "cancel", saleId: readCommand(z.uuidv4(), input.saleId).toLowerCase(),
      command: { ...command, request_key: command.request_key.toLowerCase() },
    };
  }
  return fail("sale_invalid_command", "invalid");
}

export function applyDemoSale(state: BusinessDemoState, businessId: string, mutation: NormalizedCommand, fingerprint: string, now: string): Sale {
  const business = requireDemoBusiness(state, businessId);
  const receiptKey = identity(businessId, mutation.command.request_key);
  const prior = state.saleReceipts[receiptKey];
  if (prior) {
    if (prior.businessId !== businessId || prior.fingerprint !== fingerprint) return fail("sale_request_conflict");
    return prior.sale;
  }
  let sale: Sale;
  if (mutation.operation === "checkout") {
    if (!business.is_active) return fail("sale_product_unavailable");
    const { command } = mutation;
    const { snapshots, deductions, total } = prepareCheckout(state.products, businessId, command.items, now);
    if (total <= 0n) return fail("sale_positive_total_required");
    if (command.payments && command.payments.reduce((sum, payment) => sum + BigInt(payment.amount), 0n) !== total) {
      return fail("sale_payment_total_mismatch");
    }
    sale = saleSchema.parse({
      id: crypto.randomUUID(), business_id: businessId, status: "completed", currency: "CLP", version: 1,
      payment_method: command.payments ? "mixed" : command.payment_method,
      payment_method_description: command.payment_method_description ?? null,
      ...(command.payments && { payments: command.payments }),
      items: snapshots, total_amount: total.toString(),
      created_at: now, updated_at: now, completed_at: now, cancelled_at: null, cancellation_reason: null,
    });
    const changed = new Map(deductions.map(product => [product.id, product]));
    state.products = state.products.map(product => product.business_id === businessId ? changed.get(product.id) ?? product : product);
    state.sales.push(sale);
  } else {
    const index = saleIndex(state, businessId, mutation.saleId);
    const previous = state.sales[index];
    if (!previous || previous.status !== "completed") return fail("sale_state_conflict");
    if (previous.version !== mutation.command.expected_version || previous.version >= maxVersion) return fail("sale_version_conflict");
    sale = {
      ...previous, status: "cancelled", version: previous.version + 1, updated_at: now,
      cancelled_at: now, cancellation_reason: mutation.command.cancellation_reason,
    };
    state.sales[index] = sale;
  }
  state.saleReceipts[receiptKey] = { businessId, fingerprint, sale };
  return sale;
}

export async function mutateDemoSale(businessId: string, input: SaleMutation): Promise<Sale> {
  const mutation = normalizeCommand(input);
  const bytes = new TextEncoder().encode(JSON.stringify(mutation));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const fingerprint = Array.from(hash, value => value.toString(16).padStart(2, "0")).join("");
  return writeBusinessDemo(state => applyDemoSale(state, businessId, mutation, fingerprint, new Date().toISOString()));
}

export async function getDemoSale(businessId: string, id: string, signal?: AbortSignal): Promise<Sale> {
  const state = await readBusinessDemo(signal);
  requireDemoBusiness(state, businessId);
  return state.sales[saleIndex(state, businessId, id)] ?? fail("sale_state_conflict");
}

export async function getDemoSaleReceipt(businessId: string, key: string): Promise<SaleReceipt> {
  const state = await readBusinessDemo();
  requireDemoBusiness(state, businessId);
  const receipt = state.saleReceipts[identity(businessId, key)];
  return receipt?.businessId === businessId
    ? { status: "completed", sale: receipt.sale, result_version: receipt.sale.version }
    : { status: "unconfirmed" };
}

const withinPeriod = (sale: Sale, range: Pick<SalesParams, "from" | "to_exclusive">) => {
  if (!range.from || !range.to_exclusive) return true;
  if (!sale.completed_at) return false;
  const instant = Date.parse(sale.completed_at);
  return instant >= Date.parse(range.from) && instant < Date.parse(range.to_exclusive);
};
const newestFirst = (left: Sale, right: Sale) => right.updated_at.localeCompare(left.updated_at) || right.id.localeCompare(left.id);
const contains = (value: string | null | undefined, search: string) => Boolean(value?.toLocaleLowerCase().includes(search));
const paidRows = (sale: Sale) => sale.payments?.map(payment => ({
  ...sale, record_payment: { ...payment, id: `${sale.id}:${payment.payment_method}` },
})) ?? [sale];

export function listDemoSales(state: BusinessDemoState, businessId: string, params: SalesParams): SalesResponse {
  requireDemoBusiness(state, businessId);
  const query = readCommand(saleParams, params);
  const search = query.search?.toLocaleLowerCase();
  const payments: (Sale["payment_method"] | undefined)[] = query.payment_method === "card"
    ? ["card", "debit_card", "credit_card"] : [query.payment_method];
  const rows = state.sales
    .filter(sale => sale.business_id === businessId && (query.status ? sale.status === query.status : sale.status !== "discarded") && withinPeriod(sale, query))
    .sort(newestFirst)
    .flatMap(paidRows)
    .filter(sale => !query.payment_method || payments.includes(sale.record_payment?.payment_method ?? sale.payment_method))
    .filter(sale => !search || contains(sale.id, search) || contains(sale.record_payment?.id, search)
      || sale.items.some(item => [item.product_name_snapshot, item.product_code_snapshot, item.product_barcode_snapshot].some(value => contains(value, search))));
  const offset = (query.page - 1) * query.limit;
  return {
    data: rows.slice(offset, offset + query.limit),
    meta: {
      total: rows.length, page: query.page, limit: query.limit, total_pages: Math.ceil(rows.length / query.limit),
      total_amount: rows.reduce((sum, sale) => sum + BigInt(sale.record_payment?.amount ?? sale.total_amount), 0n).toString(),
    },
  };
}

export async function getDemoSales(businessId: string, params: SalesParams, signal?: AbortSignal): Promise<SalesResponse> {
  return listDemoSales(await readBusinessDemo(signal), businessId, params);
}

const quantity = (value: bigint) => {
  const decimal = (value % 1000n).toString().padStart(3, "0").replace(/0+$/, "");
  return `${value / 1000n}${decimal ? `.${decimal}` : ""}`;
};
const completedSales = (state: BusinessDemoState, businessId: string, range: Pick<SalesParams, "from" | "to_exclusive">) => {
  requireDemoBusiness(state, businessId);
  const period = readCommand(periodParams, range);
  return state.sales.filter(sale => sale.business_id === businessId && sale.status === "completed" && withinPeriod(sale, period));
};

export async function getDemoSalesSummary(businessId: string, period: Pick<SalesParams, "from" | "to_exclusive">, signal?: AbortSignal): Promise<SalesSummary> {
  const sales = completedSales(await readBusinessDemo(signal), businessId, period);
  const totals = new Map<MeasurementUnit, bigint>();
  let amount = 0n;
  for (const sale of sales) {
    amount += BigInt(sale.total_amount);
    for (const item of sale.items) {
      const unit = measurementUnit(item.measurement_unit_snapshot);
      totals.set(unit, (totals.get(unit) ?? 0n) + quantityThousandths(item.quantity)!);
    }
  }
  return {
    currency: "CLP", timezone: "America/Santiago", sales_count: String(sales.length), total_amount: amount.toString(),
    units_sold: quantity(totals.get("unit") ?? 0n),
    quantity_by_unit: MEASUREMENT_UNITS.flatMap(unit => totals.has(unit)
      ? [{ measurement_unit: unit, quantity: quantity(totals.get(unit)!) }] : []),
    average_ticket: sales.length ? { numerator: amount.toString(), denominator: String(sales.length) } : null,
  };
}

type TopParams = Pick<SalesParams, "from" | "to_exclusive"> & { metric: TopProducts["metric"]; limit: number };
type Rank = { item: SaleItem; unit: MeasurementUnit; units: bigint; amount: bigint };

export async function getDemoTopProducts(businessId: string, params: TopParams, signal?: AbortSignal): Promise<TopProducts> {
  const { limit, metric } = readCommand(z.object({ limit: z.number().int().min(1).max(100), metric: z.enum(["units", "amount"]) }), params);
  const sales = completedSales(await readBusinessDemo(signal), businessId, params)
    .sort((left, right) => right.completed_at!.localeCompare(left.completed_at!) || right.id.localeCompare(left.id));
  const totals = new Map<string, Rank>();
  for (const sale of sales) for (const item of sale.items) {
    const unit = measurementUnit(item.measurement_unit_snapshot);
    const key = JSON.stringify([item.product_id, unit]);
    const rank = totals.get(key) ?? { item, unit, units: 0n, amount: 0n };
    rank.units += quantityThousandths(item.quantity)!;
    rank.amount += BigInt(item.line_total);
    totals.set(key, rank);
  }
  return {
    currency: "CLP", timezone: "America/Santiago", metric,
    data: [...totals.values()].sort((left, right) => left[metric] > right[metric] ? -1 : left[metric] < right[metric] ? 1
      : left.item.product_id.localeCompare(right.item.product_id) || left.unit.localeCompare(right.unit))
      .slice(0, limit).map(({ item, unit, units, amount }) => ({
        product_id: item.product_id, code: item.product_code_snapshot, name: item.product_name_snapshot,
        measurement_unit: unit, units_sold: quantity(units), total_amount: amount.toString(),
      })),
  };
}
