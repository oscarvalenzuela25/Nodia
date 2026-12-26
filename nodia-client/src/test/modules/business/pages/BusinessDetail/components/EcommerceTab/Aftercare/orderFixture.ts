import type { OrderDetail } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/orderSchemas";

export const returnId = "c729a782-b438-445f-831b-66b5e66e8c9f";
export const orderLineId = "b8a47041-6795-4d04-ad8e-cfef18216706";
export const returnLineId = "08032f4e-0d17-4b60-82e1-474654ca1b32";
export const refundId = "4ed32e67-3ed9-4371-9b16-b61baa738be8";
export const refundQuoteId = "ef96727f-3ebe-4c0a-a053-e423eb184645";

export function deliveredOrder(): OrderDetail {
  return {
    orderId: "df342563-c42e-4254-8d9b-eda3ff14bc6e", orderNumber: "27", version: "6",
    createdAt: "2026-12-10T04:31:14.811349Z", orderState: "closed", paymentState: "paid",
    fulfillmentState: "delivered", returnState: "none", actions: [], inventoryDebited: true,
    totalMinor: "9800", currency: "CLP",
    totals: { subtotalMinor: "9450", discountMinor: "450", shippingMinor: "800",
      netMinor: "8235", taxMinor: "1565", totalMinor: "9800", currency: "CLP" },
    lines: [{
      orderLineId, variantId: "c843a9b0-31bb-4f1c-b034-d4ab0dee6b0c", title: "Café de laboratorio",
      quantity: 3, unitEffectiveMinor: "3000", discountMinor: "450", totalMinor: "9000",
    }],
    delivery: {
      kind: "shipping", deliveryOptionId: "c84507a4-8b0a-4fce-9941-d0ed4ac73990", locationId: "042c0f39-2167-4c59-ad82-9fd67aa5b4ed",
      promise: { startsAt: "2026-12-10T08:00:00Z", endsAt: "2026-12-12T22:00:00Z", timeZone: "America/Santiago" },
    },
    returns: [], refunds: [], timeline: [], links: {},
    refundAvailability: { lines: [{ orderLineId, quantity: 3 }], shipping: true, returns: [] },
  };
}

export const validRefundQuote = {
  refundQuoteId, expiresAt: "2026-12-12T23:59:00.000Z", orderVersion: "6", amount: "3000", currency: "CLP",
  breakdown: {
    shippingMinor: "0", shippingTaxMinor: "0", netMinor: "2521", taxMinor: "479", discountMinor: "150",
    lines: [
      { orderLineId, unitIndexes: [0], quantity: 1, subtotalMinor: "3150", discountMinor: "150",
        totalMinor: "3000", netMinor: "2521", taxMinor: "479" },
    ],
  },
} as const;
