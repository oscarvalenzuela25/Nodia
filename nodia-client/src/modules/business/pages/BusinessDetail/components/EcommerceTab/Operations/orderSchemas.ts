import { z } from "zod";

export const orderStates = ["pending_payment", "confirmed", "closed", "cancellation_pending", "cancelled", "attention_required"] as const;
export const paymentStates = ["pending", "paid", "declined", "expired", "uncertain", "partially_refunded", "refunded"] as const;
export const fulfillmentStates = ["unfulfilled", "preparing", "dispatched", "delivered", "ready_for_pickup", "collected", "cancelled"] as const;
export const fulfillmentActions = ["start", "dispatch", "deliver", "ready_for_pickup", "collect"] as const;
export const returnStates = ["none", "open", "partially_received", "received", "closed"] as const;
export const eventKinds = ["created", "payment_recorded", "preparing", "dispatched", "delivered", "ready_for_pickup", "collected",
  "cancellation_pending", "cancelled", "return_opened", "return_received", "return_resolved", "refund_requested",
  "refund_pending", "refund_confirmed", "refund_failed", "refund_uncertain"] as const;

export const revision = z.string().regex(/^[1-9][0-9]{0,18}$/);
export const minor = z.string().regex(/^(?:0|[1-9][0-9]{0,18})$/);
export const instant = z.iso.datetime({ offset: true });
const currency = z.literal("CLP");
const id = z.uuid();
const units = z.number().int().nonnegative();
export const cursor = z.string().regex(/^[A-Za-z0-9_-]{1,256}$/);

const orderSummary = z.object({
  orderId: id, orderNumber: revision, version: revision, createdAt: instant, orderState: z.enum(orderStates),
  paymentState: z.enum(paymentStates), fulfillmentState: z.enum(fulfillmentStates), returnState: z.enum(returnStates),
  totalMinor: minor, currency,
});
export const orderPage = z.object({ items: z.array(orderSummary).max(100), nextCursor: cursor.nullable() });

const refundableLine = z.object({ orderLineId: id, quantity: units.positive() });

export const orderDetail = orderSummary.extend({
  refundAvailability: z.object({
    lines: z.array(refundableLine),
    shipping: z.boolean(),
    returns: z.array(z.object({ returnId: id, lines: z.array(refundableLine) })),
  }).optional(),
  actions: z.array(z.enum([...fulfillmentActions, "cancel"])).max(2).optional().transform(value => value ?? []),
  inventoryDebited: z.boolean().optional(),
  lines: z.array(z.object({
    orderLineId: id, variantId: id, title: z.string().min(1), quantity: units.positive(),
    unitEffectiveMinor: minor, discountMinor: minor, totalMinor: minor,
  })),
  totals: z.object({ subtotalMinor: minor, discountMinor: minor, shippingMinor: minor,
    netMinor: minor, taxMinor: minor, totalMinor: minor, currency }),
  delivery: z.object({
    locationId: id, kind: z.enum(["shipping", "pickup"]), deliveryOptionId: id,
    promise: z.object({ startsAt: instant, endsAt: instant, timeZone: z.string().min(1) }),
    pickupPointId: id.optional(), carrier: z.string().optional(), trackingCode: z.string().optional(),
    trackingUrl: z.string().optional(),
  }),
  timeline: z.array(z.object({
    kind: z.enum(eventKinds), occurredAt: instant, recordedAt: instant, actorId: revision.optional(),
    actorRole: z.string().optional(), version: revision.optional(),
    details: z.object({ reason: z.string().optional(), verificationKind: z.string().optional(),
      evidenceReference: z.string().optional() }).optional(),
  })),
  links: z.object({ attemptId: id.optional() }),
  customer: z.object({
    contact: z.object({ name: z.string(), email: z.email(), phone: z.string().optional() }),
    address: z.object({ countryCode: z.string(), regionCode: z.string(), communeCode: z.string(),
      street: z.string(), houseNumber: z.string(), addressExtra: z.string().optional() }).optional(),
  }).optional(),
  customerStatus: z.literal("unavailable").optional(),
  returns: z.array(z.object({
    returnId: id, state: z.enum(["open", "partially_received", "received", "closed"]),
    lines: z.array(z.object({
      returnLineId: id, orderLineId: id, quantity: units.positive(), received: units, restocked: units,
      writtenOff: units, inspectionPending: units, rejected: units,
    })),
  })).optional(),
  refunds: z.array(z.object({
    refundId: id, version: revision, amount: minor, currency,
    status: z.enum(["requested", "submitting", "pending", "confirmed", "uncertain", "failed"]),
  })).optional(),
});

export const orderReceipt = orderSummary.pick({ orderId: true, version: true, orderState: true, fulfillmentState: true });
export type OrderDetail = z.output<typeof orderDetail>;
export type OrderSummary = z.infer<typeof orderSummary>;
export type FulfillmentAction = typeof fulfillmentActions[number];
