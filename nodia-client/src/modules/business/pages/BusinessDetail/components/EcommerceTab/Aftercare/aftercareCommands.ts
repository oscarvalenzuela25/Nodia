import { z } from "zod";
import { instant, minor, revision } from "../Operations/orderSchemas";
import type { OrderDetail } from "../Operations/orderSchemas";
import { operationCommand } from "../infrastructure/operationServices";
import { storePath } from "../infrastructure/services";
import type { StoreScope } from "../types";
import type { AftercareAction, AftercarePreview } from "./aftercarePolicy";

const units = z.number().int().min(1).max(99);
const count = z.number().int().min(0).max(99);
const currency = z.literal("CLP");

const cancellationReceipt = z.object({
  orderId: z.uuid(), version: revision,
  orderState: z.enum(["cancellation_pending", "cancelled"]), fulfillmentState: z.literal("cancelled"),
});
const returnReceipt = z.object({
  returnId: z.uuid(), version: revision, state: z.enum(["open", "partially_received", "received", "closed"]),
  lines: z.array(z.object({
    returnLineId: z.uuid(), orderLineId: z.uuid(), quantity: units, received: count, restocked: count,
    writtenOff: count, inspectionPending: count, rejected: count,
  })).min(1).max(50),
});
const observationReceipt = z.object({ refundId: z.uuid(), observationId: z.uuid(), version: revision });
const refundAdmission = z.object({
  refundId: z.uuid(), version: revision, orderVersion: revision, amount: minor, currency, status: z.literal("requested"),
});
const refundQuoteSchema = z.object({
  refundQuoteId: z.uuid(), expiresAt: instant, orderVersion: revision, amount: minor, currency,
  breakdown: z.object({
    shippingMinor: minor, shippingTaxMinor: minor, netMinor: minor, taxMinor: minor, discountMinor: minor,
    lines: z.array(z.object({
      orderLineId: z.uuid(), quantity: units, unitIndexes: z.array(z.number().int().min(0).max(98)).min(1).max(99),
      subtotalMinor: minor, discountMinor: minor, netMinor: minor, taxMinor: minor, totalMinor: minor,
    })).max(50),
  }),
});

export type RefundQuote = z.infer<typeof refundQuoteSchema>;
export type AftercareReceipt = z.infer<
  typeof cancellationReceipt | typeof returnReceipt | typeof observationReceipt | typeof refundAdmission
> | RefundQuote;

export function matchesRefundQuote(quote: RefundQuote, preview: AftercarePreview, order: OrderDetail, version: string) {
  const { breakdown, amount } = quote;
  const requested = new Map(preview.lines.map(line => [line.orderLineId, line]));
  let total = BigInt(breakdown.shippingMinor), tax = BigInt(breakdown.shippingTaxMinor), discount = 0n;
  const shipping = "includeShipping" in preview.body && preview.body.includeShipping === true;
  if (quote.orderVersion !== version || quote.currency !== order.currency || (shipping
    ? breakdown.shippingMinor !== order.totals.shippingMinor || total === 0n
    : total !== 0n)) return false;
  if (tax > total) return false;
  for (const item of breakdown.lines) {
    const selected = requested.get(item.orderLineId);
    if (selected?.quantity !== item.quantity || selected.originalMinor !== item.totalMinor
        || item.unitIndexes.length !== item.quantity
        || new Set(item.unitIndexes).size !== item.quantity
        || BigInt(item.netMinor) + BigInt(item.taxMinor) !== BigInt(item.totalMinor)
        || BigInt(item.totalMinor) + BigInt(item.discountMinor) !== BigInt(item.subtotalMinor)) return false;
    requested.delete(item.orderLineId);
    total += BigInt(item.totalMinor);
    tax += BigInt(item.taxMinor);
    discount += BigInt(item.discountMinor);
  }
  return !requested.size && total > 0n && total === BigInt(amount)
    && tax === BigInt(breakdown.taxMinor) && discount === BigInt(breakdown.discountMinor)
    && total === tax + BigInt(breakdown.netMinor);
}

export function aftercareCommand(
  scope: StoreScope, order: OrderDetail, action: AftercareAction, preview: AftercarePreview, version: string,
) {
  const store = storePath(scope);
  const orderPath = store + "/orders/" + order.orderId;
  const { body } = preview;
  switch (action.kind) {
    case "cancel":
      return operationCommand(scope, orderPath + "/cancellation", body, cancellationReceipt,
        result => result.orderId === order.orderId);
    case "open_return":
      return operationCommand(scope, orderPath + "/returns", body, returnReceipt,
        result => result.lines.length === preview.lines.length && result.lines.every(line =>
          preview.lines.some(expected => expected.orderLineId === line.orderLineId && expected.quantity === line.quantity)));
    case "receive":
      return operationCommand(scope, orderPath + "/returns/" + action.returnId + "/receive", body, returnReceipt,
        result => result.returnId === action.returnId);
    case "resolve_inspection":
    case "reject_remaining":
    case "close_return":
      return operationCommand(scope, orderPath + "/returns/" + action.returnId + "/resolve", body, returnReceipt,
        result => result.returnId === action.returnId && (action.kind !== "close_return" || result.state === "closed"));
    case "quote":
      return operationCommand(scope, orderPath + "/refunds/quotes", body, refundQuoteSchema,
        result => matchesRefundQuote(result, preview, order, version));
    case "observe":
      return operationCommand(scope, store + "/refunds/" + action.refundId + "/reconcile", body, observationReceipt,
        result => result.refundId === action.refundId);
  }
}

export function confirmRefundCommand(scope: StoreScope, orderId: string, quote: RefundQuote) {
  return operationCommand(scope, storePath(scope) + "/orders/" + orderId + "/refunds", {
    expectedVersion: quote.orderVersion, refundQuoteId: quote.refundQuoteId,
  }, refundAdmission, result => result.amount === quote.amount && result.currency === quote.currency
    && BigInt(result.orderVersion) > BigInt(quote.orderVersion));
}
