import type { OcrStockAction } from "../../../../../../infrastructure/cashTypes";
import { isStockQuantity } from "../../../../../../infrastructure/productStock";
import { MAX_SALE_QUANTITY, quantityThousandths } from "../../../../../../infrastructure/saleQuantities";
import type { ProductEntity } from "../../../../../../infrastructure/types";

const maxStockMillis = BigInt(MAX_SALE_QUANTITY) * 1000n;

export interface InvoiceStockReview {
  observedTracking: boolean;
  observedBalance: number | null;
  observedAllowZeroSales: boolean;
  allowZeroSales: boolean;
  tracking: boolean;
  mode: OcrStockAction["mode"];
  quantity?: string | null;
  savedMultiplier?: number;
  multiplierOverride?: { value: number; remember: boolean };
}

export function observeInvoiceStock(product?: Pick<ProductEntity, "track_stock" | "stock" | "allow_zero_stock_sales" | "ocr_stock_multiplier">): InvoiceStockReview {
  const tracking = product ? product.track_stock === true : true;
  const allowZeroSales = product?.allow_zero_stock_sales === true;
  const observedBalance = product
    ? typeof product.stock === "number" && Number.isFinite(product.stock) ? product.stock : null
    : 0;
  return {
    observedTracking: tracking, observedBalance, tracking, mode: "add",
    observedAllowZeroSales: allowZeroSales, allowZeroSales,
    savedMultiplier: product?.ocr_stock_multiplier ?? undefined,
    ...(product ? {} : { quantity: null }),
  };
}

export function setInvoiceStockTracking(review: InvoiceStockReview, tracking: boolean): InvoiceStockReview {
  if (review.tracking === tracking) return review;
  return { ...review, tracking, mode: "add", quantity: undefined };
}

export function invoiceStockMultiplier(review?: InvoiceStockReview): number {
  return review?.multiplierOverride?.value ?? review?.savedMultiplier ?? 1;
}

export function stageInvoiceStockMultiplier(review: InvoiceStockReview, value: number, remember: boolean): InvoiceStockReview {
  return {
    ...review,
    multiplierOverride: { value, remember },
    quantity: value === invoiceStockMultiplier(review) ? review.quantity : undefined,
  };
}

export function invoiceStockMultiplierUpdate(review?: InvoiceStockReview): number | null | undefined {
  if (!review?.multiplierOverride?.remember) return undefined;
  const { value } = review.multiplierOverride;
  if (value === (review.savedMultiplier ?? 1)) return undefined;
  return value === 1 ? null : value;
}

function decimalParts(value: number) {
  const [mantissa, exponent = "0"] = String(value).split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  return { coefficient: BigInt(whole + fraction), exponent: Number(exponent) - fraction.length };
}

/** Multiply the decimal quantities exactly before applying the stock precision and range. */
export function multiplyInvoiceStockQuantity(quantity: number, multiplier: number): number | null {
  if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(multiplier) || multiplier <= 0) return null;
  const source = decimalParts(quantity);
  const factor = decimalParts(multiplier);
  const coefficient = source.coefficient * factor.coefficient;
  const exponent = source.exponent + factor.exponent + 3;
  const scale = 10n ** BigInt(Math.abs(exponent));
  if (exponent < 0 && coefficient % scale !== 0n) return null;
  const millis = exponent < 0 ? coefficient / scale : coefficient * scale;
  return millis <= maxStockMillis ? Number(millis) / 1000 : null;
}

/** The untouched starting balance is zero. Automatic quantities start from the invoice line. */
export function invoiceStockQuantity(review: InvoiceStockReview, invoicedQuantity: number): string {
  if (review.quantity !== undefined) return review.quantity ?? "0";
  const multiplier = invoiceStockMultiplier(review);
  if (multiplier !== 1) {
    const converted = multiplyInvoiceStockQuantity(invoicedQuantity, multiplier);
    return converted === null ? "" : String(converted);
  }
  return Number.isFinite(invoicedQuantity) && invoicedQuantity >= 0 ? String(invoicedQuantity) : "";
}

export function invoiceStockTrackingChange(review?: InvoiceStockReview): boolean | undefined {
  return review && review.tracking !== review.observedTracking ? review.tracking : undefined;
}

export function invoiceZeroSalesChange(review?: InvoiceStockReview): boolean | undefined {
  return review && review.allowZeroSales !== review.observedAllowZeroSales ? review.allowZeroSales : undefined;
}

export function reviewLatestInvoiceStock(
  next: InvoiceStockReview,
  previous?: InvoiceStockReview,
): InvoiceStockReview {
  if (!previous) return next;
  const tracking = invoiceStockTrackingChange(previous) ?? next.tracking;
  const allowZeroSales = invoiceZeroSalesChange(previous) ?? next.allowZeroSales;
  const current = { ...next, allowZeroSales, multiplierOverride: previous.multiplierOverride };
  return tracking
    ? { ...current, tracking, mode: previous.mode, quantity: previous.quantity }
    : setInvoiceStockTracking(current, false);
}

type StockError = "business:stock_tracking.invalid" | "business:ocr_stock_replace_invalid_balance" |
  "business:invoice_stock_unit_replace" | "business:invoice_stock_multiplier.quantity_invalid";
type StockResult =
  | { error: StockError }
  | { error?: never; projectedBalance?: number; action?: OcrStockAction; multiplier?: number };

export function evaluateInvoiceStock(review: InvoiceStockReview | undefined, invoicedQuantity: number, changedUnit = false): StockResult {
  if (!review?.tracking) return {};
  const multiplier = review.quantity === undefined ? invoiceStockMultiplier(review) : 1;
  // Display the starting zero without submitting an adjustment until it is reviewed.
  const input = review.quantity === null ? "" : invoiceStockQuantity(review, invoicedQuantity).trim();
  if (multiplier !== 1 && !input) return { error: "business:invoice_stock_multiplier.quantity_invalid" };
  const conversion = multiplier === 1 ? {} : { multiplier };
  const amount = quantityThousandths(input);
  if (input && amount === null) return { error: "business:stock_tracking.invalid" };
  if (amount !== null && review.mode === "replace") {
    const quantity = Number(amount) / 1000;
    return { action: { mode: "replace", quantity }, projectedBalance: quantity, ...conversion };
  }
  if (changedUnit) return { error: "business:invoice_stock_unit_replace" };
  const observed = quantityThousandths(review.observedBalance);
  if (observed === null) return { error: "business:ocr_stock_replace_invalid_balance" };
  if (amount === null) return {};
  const projectedBalance = Number(observed + amount) / 1000;
  if (!isStockQuantity(projectedBalance)) return { error: "business:stock_tracking.invalid" };
  return { action: { mode: "add", quantity: Number(amount) / 1000 }, projectedBalance, ...conversion };
}
