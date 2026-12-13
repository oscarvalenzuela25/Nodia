import { z } from "zod";

export const prefix = "/api/v1/ecommerce/storefront";
const minor = z.string().regex(/^\d{1,19}$/);
const id = z.uuid();
const cartSchema = z.object({
  cartId: id, version: z.string().regex(/^[1-9]\d{0,18}$/),
  status: z.enum(["open", "checkout_locked", "converted"]), expiresAt: z.iso.datetime({ offset: true }),
  activeAttemptId: id.nullable(), lastAttemptId: id.nullable(),
  lines: z.array(z.object({
    variantId: id, quantity: z.int().min(1).max(99), title: z.string().nullable(),
    optionValues: z.array(z.object({ optionId: z.string(), valueId: z.string() })),
    unitBaseMinor: minor.nullable(), unitEffectiveMinor: minor.nullable(),
    availability: z.enum(["available", "insufficient", "unavailable"]), reasonCode: z.string().optional(),
  })),
  currency: z.literal("CLP"), subtotalMinor: minor.nullable(), discountMinor: minor.nullable(),
});
export type Cart = z.infer<typeof cartSchema>;
export const cartResponse = z.object({ cart: cartSchema.nullable() });

export class CommerceError extends Error {
  constructor(readonly code: string, readonly status: number, readonly details?: unknown) {
    super(code);
  }
}

interface Command {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  csrf?: string;
  key?: string;
  version?: string;
}

export async function commerceRequest<T>(path: string, command: Command = {}) {
  if (!/^\/[a-zA-Z0-9/-]+$/.test(path)) throw new CommerceError("PATH", 400);
  const { method = "GET", body, csrf, key, version } = command;
  const response = await fetch(prefix + path, {
    method, cache: "no-store", credentials: "same-origin", mode: "same-origin", redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      Accept: "application/json",
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(csrf && { "X-CSRF-Token": csrf }),
      ...(key && { "Idempotency-Key": key }),
      ...(version && { "If-Match": '"' + version + '"' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new CommerceError(
    typeof data?.code === "string" ? data.code : "UNAVAILABLE", response.status, data,
  );
  return { data: data as T, csrf: response.headers.get("X-CSRF-Token") ?? "" };
}

export async function readCart() {
  const { data, csrf } = await commerceRequest<unknown>("/cart");
  return { ...cartResponse.parse(data), csrf };
}

export async function setQuantity(cart: Cart, csrf: string, variantId: string, quantity: number) {
  const { data } = await commerceRequest<unknown>("/cart/items/" + id.parse(variantId), {
    csrf, version: cart.version, ...(quantity === 0 ? { method: "DELETE" } : { method: "PUT", body: { quantity } }),
  });
  return z.object({ cart: cartSchema }).parse(data).cart;
}

export const attemptSchema = z.object({
  attemptId: id, orderId: id, reservationExpiresAt: z.iso.datetime({ offset: true }),
  status: z.enum(["preparing_payment", "payment_ready", "verifying_payment", "confirmed", "payment_failed", "expired", "attention_required"]),
  continueUrl: z.string().optional(), nextCheckAfterSeconds: z.int().positive().optional(),
});
export type Attempt = z.infer<typeof attemptSchema>;
export function launchPath(attempt: Attempt) {
  const path = prefix + "/checkout/attempts/" + attempt.attemptId + "/launch";
  return attempt.status === "payment_ready" && attempt.continueUrl === path ? path : null;
}

const timestamp = z.iso.datetime({ offset: true });
export const orderSchema = z.object({
  orderId: id, orderNumber: z.string().min(1),
  orderState: z.enum(["pending_payment", "confirmed", "closed", "cancellation_pending", "cancelled", "attention_required"]),
  paymentState: z.enum(["pending", "paid", "declined", "expired", "uncertain", "partially_refunded", "refunded"]),
  fulfillmentState: z.enum(["unfulfilled", "preparing", "dispatched", "ready_for_pickup", "collected", "delivered", "cancelled"]),
  returnState: z.enum(["none", "open", "partially_received", "received", "closed"]),
  lines: z.array(z.object({ variantId: id, title: z.string(), quantity: z.int().positive(), unitEffectiveMinor: minor, totalMinor: minor })),
  totals: z.object({
    currency: z.literal("CLP"), subtotalMinor: minor, discountMinor: minor, shippingMinor: minor,
    taxMinor: minor, netMinor: minor, totalMinor: minor,
  }),
  deliverySummary: z.object({
    kind: z.enum(["shipping", "pickup"]), instructions: z.string().optional(),
    carrier: z.string().min(1).max(80).optional(),
    trackingCode: z.string().regex(/^[a-z0-9_-]{1,80}$/i).optional(),
    trackingUrl: z.string().optional(),
    promise: z.object({ startsAt: timestamp, endsAt: timestamp, timeZone: z.string() }).refine(window => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: window.timeZone });
        return Date.parse(window.startsAt) <= Date.parse(window.endsAt);
      } catch {
        return false;
      }
    }),
  }).refine(delivery => {
    if (!delivery.carrier && !delivery.trackingCode && delivery.trackingUrl === undefined) return true;
    return delivery.kind === "shipping" && !!delivery.carrier && !!delivery.trackingCode &&
      (delivery.trackingUrl === undefined || delivery.trackingUrl === "https://tracking.example.test/track/" + delivery.trackingCode);
  }),
  events: z.array(z.object({ kind: z.enum(["created", "payment_recorded", "preparing", "dispatched",
    "ready_for_pickup", "collected", "delivered", "cancellation_pending", "cancelled",
    "return_opened", "return_received", "return_resolved", "refund_requested", "refund_pending",
    "refund_confirmed", "refund_failed", "refund_uncertain"]), occurredAt: timestamp })),
}).refine(({ lines, totals }) => {
  const products = lines.reduce((sum, item) => sum + BigInt(item.totalMinor), 0n);
  return lines.length > 0 && lines.every(line => BigInt(line.unitEffectiveMinor) * BigInt(line.quantity) === BigInt(line.totalMinor)) &&
    products === BigInt(totals.subtotalMinor) - BigInt(totals.discountMinor) &&
    products + BigInt(totals.shippingMinor) === BigInt(totals.totalMinor) &&
    BigInt(totals.netMinor) + BigInt(totals.taxMinor) === BigInt(totals.totalMinor);
});
