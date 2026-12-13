import { z } from "zod";
import type { Cart } from "../api";

const money = z.string().regex(/^(?:0|[1-9]\d{0,17})$/);
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const method = z.object({
  deliveryOptionId: z.uuid(),
  currency: z.literal("CLP"),
  feeMinor: money,
  promise: z.object({
    timeZone: z.string().min(1),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    startTime: clock,
    endTime: clock,
  }).refine(p => p.startDate < p.endDate || (p.startDate === p.endDate && p.startTime < p.endTime)),
});
const choice = z.discriminatedUnion("kind", [
  method.extend({ kind: z.literal("shipping") }),
  method.extend({ kind: z.literal("pickup"), pickupPointId: z.uuid(), instructions: z.string().min(1) }),
]);

export const deliveryChoices = z.object({
  shippingStatus: z.enum(["available", "uncovered", "restricted", "destination_required", "calendar_unavailable"]),
  options: z.array(choice),
}).refine(({ options, shippingStatus }) =>
  options.some(item => item.kind === "shipping") === (shippingStatus === "available") &&
  new Set(options.map(item => item.deliveryOptionId)).size === options.length);

const quoteSchema = z.object({
  quoteId: z.uuidv4(),
  cartVersion: z.string().regex(/^[1-9]\d{0,18}$/),
  expiresAt: z.iso.datetime({ offset: true }),
  lines: z.array(z.object({
    variantId: z.uuid(),
    title: z.string().min(1),
    quantity: z.int().positive(),
    totalMinor: money,
  })).min(1),
  delivery: choice,
  totals: z.object({
    currency: z.literal("CLP"),
    subtotalMinor: money,
    discountMinor: money,
    shippingMinor: money,
    netMinor: money,
    taxMinor: money,
    totalMinor: money,
  }),
  sellerName: z.string().trim().min(1), supportEmail: z.email(),
  termsText: z.string().min(1).max(8000).refine(text => !!text.trim()), termsLocale: z.enum(["es", "en"]),
  policyRevisionIds: z.object({ delivery: z.uuid(), tax: z.uuid(), terms: z.uuid() }),
});
export type Choice = z.infer<typeof choice>;
export type Choices = z.infer<typeof deliveryChoices>;
export type Quote = z.infer<typeof quoteSchema>;
export const receipt = z.object({ attemptId: z.uuidv4() });
export const replacement = z.object({ quote: quoteSchema });

export function readQuote(data: unknown, cart: Pick<Cart, "version" | "lines" | "currency">, selected: Choice,
  changed = false): Quote | null {
  const result = quoteSchema.safeParse(data);
  if (!result.success) return null;
  const { cartVersion, lines, delivery, totals } = result.data;
  if (cartVersion !== cart.version || totals.currency !== cart.currency ||
    delivery.kind !== selected.kind || (!changed && delivery.deliveryOptionId !== selected.deliveryOptionId) ||
    (delivery.kind === "pickup" && selected.kind === "pickup" && delivery.pickupPointId !== selected.pickupPointId)) return null;
  const quantities = new Map(cart.lines.map(line => [line.variantId, line.quantity]));
  for (const line of lines) {
    if (quantities.get(line.variantId) !== line.quantity) return null;
    quantities.delete(line.variantId);
  }
  const products = lines.reduce((sum, line) => sum + BigInt(line.totalMinor), 0n);
  const total = BigInt(totals.totalMinor);
  if (quantities.size || total === 0n || totals.shippingMinor !== delivery.feeMinor ||
    BigInt(totals.subtotalMinor) - BigInt(totals.discountMinor) !== products ||
    products + BigInt(totals.shippingMinor) !== total ||
    BigInt(totals.taxMinor) + BigInt(totals.netMinor) !== total) return null;
  return result.data;
}

export const emptyFields = {
  regionCode: "", communeCode: "", street: "", houseNumber: "", addressExtra: "",
  name: "", email: "", phone: "",
};
export type Fields = typeof emptyFields;

export function destination({ regionCode, communeCode }: Fields) {
  if (!regionCode && !communeCode) return undefined;
  return { countryCode: "CL", regionCode: regionCode.toUpperCase(), communeCode: communeCode.toUpperCase() };
}

export function quoteBody(cartVersion: string, selected: Choice, fields: Fields) {
  const { street, houseNumber, addressExtra } = fields;
  return {
    cartVersion,
    deliveryOptionId: selected.deliveryOptionId,
    delivery: selected.kind === "pickup" ? { kind: "pickup", pickupPointId: selected.pickupPointId }
      : { kind: "shipping", address: {
        ...destination(fields), street: street.trim(), houseNumber: houseNumber.trim(),
        ...(addressExtra.trim() && { addressExtra: addressExtra.trim() }),
      } },
  };
}

export function attemptBody({ quoteId, cartVersion, policyRevisionIds }: Quote, { name, email, phone }: Fields) {
  return {
    quoteId, cartVersion,
    contact: { name: name.trim(), email: email.trim(), ...(phone.trim() && { phone: phone.trim() }) },
    acceptedPolicyRevisionIds: policyRevisionIds,
  };
}

type PriorCart = Pick<Cart, "cartId" | "lastAttemptId">;
export function recoveredId(before: PriorCart, current: (PriorCart & Pick<Cart, "activeAttemptId">) | null) {
  if (!current || current.cartId !== before.cartId) return null;
  const id = current.activeAttemptId ?? current.lastAttemptId;
  if (!current.activeAttemptId && id === before.lastAttemptId) return null;
  return z.uuidv4().safeParse(id).data ?? null;
}
