import { z } from "zod";

export const inventoryStatuses = ["all", "sellable", "issues"] as const;
export type InventoryStatus = (typeof inventoryStatuses)[number];
export const inventoryLimit = 20;
const productId = z.string().regex(/^[1-9]\d{0,18}$/).pipe(
  z.string().refine(value => BigInt(value) <= 9223372036854775807n),
);
const quantity = z.string().regex(/^(0|-?[1-9]\d{0,15})$/).refine(value => Number.isSafeInteger(Number(value)));

const inventoryItem = z.object({
  productId,
  variantId: z.uuid(),
  name: z.string().min(1),
  code: z.string().nullable(),
  measurementUnit: z.enum(["unit", "bundle", "g", "kg"]),
  locationId: z.uuid().nullable(),
  recordedBalanceMillis: quantity.nullable(),
  heldMillis: quantity.nullable(),
  availableMillis: quantity.nullable(),
  isSellable: z.boolean(),
  reasonCode: z.enum([
    "NOT_ENROLLED", "SHADOW", "SUSPENDED", "LOCATION_INACTIVE", "UNIT_MISMATCH",
    "TRACKING_REQUIRED", "ZERO_STOCK_ALLOWED", "SKU_INACTIVE", "NOT_PUBLISHED",
    "BALANCE_CONFLICT", "INSUFFICIENT",
  ]).optional(),
}).refine(item => {
  const { recordedBalanceMillis: balance, heldMillis: held, availableMillis: available, reasonCode, isSellable } = item;
  if (isSellable !== (reasonCode === undefined) || (item.locationId === null) !== (reasonCode === "NOT_ENROLLED")) return false;
  if (balance === null || held === null || available === null) {
    return !isSellable && balance === null && held === null && available === null;
  }
  return item.locationId !== null && Number(held) >= 0 && Number(balance) - Number(held) === Number(available)
    && (!isSellable || Number(available) >= 1000);
});
export type InventoryItem = z.infer<typeof inventoryItem>;

const inventoryPage = z.object({
  businessId: z.uuid(),
  storeId: z.uuid(),
  items: z.array(inventoryItem).max(inventoryLimit),
  nextCursor: productId.nullable(),
  observedAt: z.iso.datetime({ offset: true }),
});

export function parseInventory(data: unknown, status: InventoryStatus, cursor?: string) {
  const result = inventoryPage.parse(data);
  let previous = BigInt(cursor ?? "0");
  for (const item of result.items) {
    if (BigInt(item.productId) <= previous || (status !== "all" && item.isSellable !== (status === "sellable"))) {
      throw new Error("Inventory page does not match the query");
    }
    previous = BigInt(item.productId);
  }
  if (result.nextCursor && result.nextCursor !== result.items.at(-1)?.productId) {
    throw new Error("Invalid inventory cursor");
  }
  return result;
}
