import { describe, expect, it } from "vitest";
import {
  attemptBody, deliveryChoices, destination, emptyFields, quoteBody, readQuote, recoveredId,
} from "../../commerce/checkout/contracts";

const id = () => crypto.randomUUID();
const variantId = id();
const cart = {
  currency: "CLP" as const, version: "9007199254740993",
  lines: [{ variantId, title: "Test", optionValues: [], quantity: 2, unitBaseMinor: "55",
    unitEffectiveMinor: "50", availability: "available" as const }],
};
const pickup = {
  deliveryOptionId: "95de6e0d-7848-848e-b2dd-98102631b740", kind: "pickup" as const, currency: "CLP" as const,
  feeMinor: "0", instructions: "Test only", pickupPointId: id(),
  promise: { timeZone: "America/Santiago", startDate: "2026-12-14", endDate: "2026-12-15",
    startTime: "10:00", endTime: "14:00" },
};
const fields = { ...emptyFields, name: " Guest ", email: "guest@example.test", phone: " ",
  regionCode: "r1", communeCode: "c1", street: " Calle ", houseNumber: " 2-A ", addressExtra: " " };
const quote = {
  quoteId: id(), delivery: pickup, cartVersion: cart.version, expiresAt: "2026-12-12T20:00:00.000Z",
  sellerName: "Test", supportEmail: "qa@store.invalid", termsText: "test", termsLocale: "es" as const,
  policyRevisionIds: { terms: id(), delivery: id(), tax: id() },
  lines: [{ variantId, quantity: 2, title: "Test", totalMinor: "100" }],
  totals: { currency: "CLP", subtotalMinor: "110", discountMinor: "10", totalMinor: "100", shippingMinor: "0",
    netMinor: "84", taxMinor: "16" },
};

describe("guest checkout", () => {
  it("keeps only the pickup provided for uncovered destinations and omits address and contact from its quote", () => {
    const choices = deliveryChoices.parse({ options: [pickup], shippingStatus: "uncovered" });
    expect(quoteBody(cart.version, choices.options[0], fields)).toEqual({
      cartVersion: cart.version, deliveryOptionId: pickup.deliveryOptionId,
      delivery: { kind: "pickup", pickupPointId: pickup.pickupPointId },
    });
    expect(destination(emptyFields)).toBeUndefined();
    expect(() => deliveryChoices.parse({ options: [{ ...pickup, kind: "shipping" }], shippingStatus: "restricted" })).toThrow();
  });

  it("rejects malformed delivery windows before formatting civil dates", () => {
    const reversed = { ...pickup, promise: { ...pickup.promise, endDate: "2026-12-12" } };
    expect(deliveryChoices.safeParse({ options: [reversed], shippingStatus: "uncovered" }).success).toBe(false);
    expect(readQuote({ ...quote, delivery: reversed }, cart, pickup)).toBeNull();
  });

  it("sends normalized address only for shipping and omits empty extras", () => {
    const method = { ...pickup, kind: "shipping" as const };
    expect(quoteBody(cart.version, method, fields).delivery).toEqual({
      kind: "shipping", address: { countryCode: "CL", regionCode: "R1", communeCode: "C1", street: "Calle", houseNumber: "2-A" },
    });
  });

  it("submits only accepted revisions and contact with the server's exact version", () => {
    const parsed = readQuote(quote, cart, pickup);
    if (!parsed) throw new Error("expected quote");
    expect(attemptBody(parsed, fields)).toEqual({
      cartVersion: "9007199254740993", quoteId: quote.quoteId, acceptedPolicyRevisionIds: quote.policyRevisionIds,
      contact: { name: "Guest", email: "guest@example.test" },
    });
  });

  it("permits a new option ID on replacement only, still bound to the chosen method and pickup point", () => {
    const changed = { ...quote, delivery: { ...pickup, deliveryOptionId: id() } };
    expect(readQuote(changed, cart, pickup)).toBeNull();
    expect(readQuote(changed, cart, pickup, true)).toEqual(changed);
    expect(readQuote({ ...changed, delivery: { ...pickup, pickupPointId: id() } }, cart, pickup, true)).toBeNull();
  });

  it.each([
    { cartVersion: "9007199254740992" }, { policyRevisionIds: { tax: id() } },
      { termsText: " " }, { termsLocale: "xx" }, { supportEmail: null }, { sellerName: "" },
    { lines: [...quote.lines, ...quote.lines] }, { lines: [{ ...quote.lines[0], quantity: 3 }] },
    { totals: { ...quote.totals, totalMinor: "101" } }, { totals: { ...quote.totals, taxMinor: "NaN" } },
  ])("rejects stale, incomplete and inconsistent summaries", change => {
    expect(readQuote({ ...quote, ...change }, cart, pickup, true)).toBeNull();
  });

  it("recovers only an active attempt or a newly observed receipt for the same cart", () => {
    const before = { cartId: id(), lastAttemptId: id() };
    const after = { ...before, activeAttemptId: null };
    const attempt = id();
    expect(recoveredId(before, after)).toBeNull();
    expect(recoveredId(before, { ...after, cartId: id(), activeAttemptId: attempt })).toBeNull();
    expect(recoveredId(before, { ...after, activeAttemptId: "../other" })).toBeNull();
    expect(recoveredId(before, { ...after, activeAttemptId: attempt })).toBe(attempt);
    expect(recoveredId(before, { ...after, lastAttemptId: attempt })).toBe(attempt);
  });
});
