import { expect, it } from "vitest";
import { parseInventory } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/inventorySchemas";

const item = {
  variantId: "7fa7afd3-2fa4-4075-b392-40f63d7d5b92", productId: "9007199254740993",
  name: "Lentejas", code: "L1", measurementUnit: "kg", locationId: "8dc0c0bc-2a23-47cb-9701-0c058084fa22",
  recordedBalanceMillis: "1125", heldMillis: "1000", availableMillis: "125",
  isSellable: false, reasonCode: "INSUFFICIENT",
};
const page = {
  businessId: "3bb94a7d-8ac9-4a46-87eb-b8238dfbac13", storeId: "43ecfb0a-fcca-45a1-89ca-7fc4aefc8922",
  observedAt: "2026-12-12T17:21:30.000Z", items: [item], nextCursor: item.productId,
};

it("keeps fractional stock, real zero and missing balances distinct across large SKU cursors", () => {
  const zero = { ...item, productId: "2", recordedBalanceMillis: "1000", availableMillis: "0" };
  const unknown = { ...item, productId: "1", reasonCode: "NOT_ENROLLED", locationId: null,
    recordedBalanceMillis: null, heldMillis: null, availableMillis: null };
  expect(parseInventory({ ...page, items: [unknown, zero, item] }, "issues").items).toEqual([unknown, zero, item]);
  expect(parseInventory(page, "issues", "9007199254740992").items).toEqual([item]);
});

it("rejects inconsistent readings, filter mismatches and repeated or skipped cursors", () => {
  expect(() => parseInventory(page, "sellable")).toThrow();
  expect(() => parseInventory(page, "all", page.nextCursor)).toThrow();
  expect(() => parseInventory({ ...page, nextCursor: "2" }, "all")).toThrow();
  for (const change of [
    { heldMillis: null }, { heldMillis: "-1" }, { availableMillis: "126" }, { isSellable: true },
    { reasonCode: undefined, isSellable: true }, { recordedBalanceMillis: 1125 }, { productId: "9223372036854775808" },
  ]) {
    expect(() => parseInventory({ ...page, items: [{ ...item, ...change }] }, "all")).toThrow();
  }
});
