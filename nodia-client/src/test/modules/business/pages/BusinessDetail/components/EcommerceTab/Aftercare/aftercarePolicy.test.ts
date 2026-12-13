import { describe, expect, it } from "vitest";
import {
  actionAvailable, aftercareForm, aftercarePreview, candidateLines, currentVersion, emptyAftercareFields,
} from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Aftercare/aftercarePolicy";
import { deliveredOrder, orderLineId, refundId, returnId, returnLineId } from "./orderFixture";

const returns = {
  returnId, state: "partially_received",
  lines: [{ returnLineId, orderLineId, quantity: 2, received: 1, restocked: 0, writtenOff: 0, inspectionPending: 1, rejected: 0 }],
} as const;
const capabilities = ["orders:read", "returns:manage", "refunds:manage", "refunds:reconcile"];

describe("after-sales actions", () => {
  it("uses separate limits for a new return, outstanding goods, and inspection", () => {
    const order = deliveredOrder();
    order.returns = [{ ...returns, lines: [...returns.lines] }];
    expect(candidateLines(order, { kind: "open_return" })[0]).toMatchObject({ id: orderLineId, max: 1 });
    expect(candidateLines(order, { kind: "receive", returnId })[0]).toMatchObject({ id: returnLineId, max: 1 });
    expect(candidateLines(order, { kind: "resolve_inspection", returnId })[0]).toMatchObject({ id: returnLineId, max: 1 });
    expect(actionAvailable({ order, capabilities }, { kind: "close_return", returnId })).toBe(false);
    const reject = { ...emptyAftercareFields, reason: "Unidades no recibidas", quantities: { [returnLineId]: "1" } };
    expect(aftercarePreview(order, { kind: "reject_remaining", returnId }, reject, order.version).body).toEqual({
      expectedVersion: order.version, reason: "Unidades no recibidas", decision: "reject_remaining",
      lines: [{ returnLineId, quantity: 1, disposition: "write_off" }],
    });
  });

  it("requires explicit inventory authority and retains original purchase amounts as integer strings", () => {
    const order = deliveredOrder();
    order.returns = [{ ...returns, lines: [...returns.lines] }];
    const action = { kind: "receive", returnId } as const;
    const form = { ...emptyAftercareFields, occurredAt: "2026-12-12T17:03:03Z",
      quantities: { [returnLineId]: "1", unfilled: undefined },
      dispositions: { [returnLineId]: "restock", unfilled: undefined } };
    const context = { order, capabilities };
    expect(aftercareForm(context, action).safeParse(form).success).toBe(false);
    expect(aftercareForm({ order, capabilities: [...capabilities, "inventory:restock"] }, action).safeParse(form).success)
      .toBe(true);
    const preview = aftercarePreview(order, action, form, order.version);
    expect(preview.lines[0]).toMatchObject({ disposition: "restock", originalMinor: "3000" });
  });

  it("does not offer a return for a late capture without an inventory debit", () => {
    const order = { ...deliveredOrder(), orderState: "cancellation_pending", fulfillmentState: "cancelled",
      inventoryDebited: false } as const;
    expect(actionAvailable({ order, capabilities }, { kind: "open_return" })).toBe(false);
    expect(actionAvailable({ order, capabilities }, { kind: "quote" })).toBe(true);
    expect(actionAvailable({ order, capabilities: [] }, { kind: "quote" })).toBe(false);
    expect(actionAvailable({ order: { ...order, inventoryDebited: undefined }, capabilities }, { kind: "open_return" }))
      .toBe(false);
  });

  it("uses the separately versioned refund and only offers observation for unresolved transport states", () => {
    const order = deliveredOrder();
    order.refunds = [{ refundId, amount: "3000", currency: "CLP", version: "2", status: "uncertain" }];
    const action = { kind: "observe", refundId } as const;
    expect(currentVersion(order, action)).toBe("2");
    expect(aftercarePreview(order, action, { ...emptyAftercareFields, reason: "Contrastar constancia" }, "2").body)
      .toEqual({ expectedVersion: "2", reason: "Contrastar constancia" });
    expect(actionAvailable({ order, capabilities }, action)).toBe(true);
    order.refunds[0].status = "confirmed";
    expect(actionAvailable({ order, capabilities }, action)).toBe(false);
  });

  it("sends the shipping-only reason defined by Server and omits lines without quantities", () => {
    const order = deliveredOrder();
    const fields = { ...emptyAftercareFields, includeShipping: true };
    const action = { kind: "quote" } as const;
    expect(aftercareForm({ order, capabilities }, action).safeParse(fields).success).toBe(true);
    expect(aftercarePreview(order, action, fields, "6").body)
      .toEqual({ expectedVersion: "6", reason: "shipping_adjustment", includeShipping: true, lines: [] });
    expect(aftercareForm({ order, capabilities }, action).safeParse({
      ...fields, quantities: { "aaaaaaaa-481a-480c-b020-72978880cd88": "1" },
    }).success).toBe(false);
  });
});
