import { dividePrice } from "../../../components/PriceDivisionDialog/calculation";
import { roundSalePrice, SALE_PRICE_MAX } from "../../../utils/salePrice";
import type { ProductPriceUpdateField, ProductPriceUpdateRule, ProductPriceValues } from "./types";

export const priceUpdateFields = [
  { key: "sale_price", label: "business:product_sale_price", mode: "sale" },
  { key: "cost_price", label: "business:product_cost_price", mode: "net" },
  { key: "cost_price_tax", label: "business:product_cost_tax", mode: "net" },
] as const;

export function productPrice(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= SALE_PRICE_MAX ? parsed : null;
}

export function submittedPrice(values: ProductPriceValues, field: ProductPriceUpdateField): number | null {
  const price = productPrice(values[field]);
  return field === "sale_price" && price !== null ? roundSalePrice(price) : price;
}

export function changedPriceUpdateFields(
  before: ProductPriceValues,
  after: ProductPriceValues,
  fields: readonly ProductPriceUpdateField[],
): ProductPriceUpdateField[] {
  return fields.filter(field => submittedPrice(after, field) !== productPrice(before[field]));
}

export const previewPriceUpdate = (source: ProductPriceValues, divisor: number | null, selected: readonly ProductPriceUpdateField[]) =>
  priceUpdateFields.filter(({ key }) => selected.includes(key)).map(({ key, label, mode }) => {
    const origin = productPrice(source[key]);
    return { key, label, origin, amount: dividePrice(origin, divisor, mode) };
  });

export function priceUpdateRule(value: ProductPriceUpdateRule | null | undefined): ProductPriceUpdateRule | null {
  if (!value || typeof value.target_product_id !== "string" || !value.target_product_id ||
    !Array.isArray(value.fields) || !value.fields.length ||
    value.fields.some(field => !priceUpdateFields.some(option => option.key === field)) ||
    new Set(value.fields).size !== value.fields.length) return null;
  return value;
}
