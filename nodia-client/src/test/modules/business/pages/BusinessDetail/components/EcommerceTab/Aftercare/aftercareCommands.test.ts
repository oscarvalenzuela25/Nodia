import { describe, expect, it } from "vitest";
import { aftercareCommand } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Aftercare/aftercareCommands";
import { aftercarePreview, emptyAftercareFields } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Aftercare/aftercarePolicy";
import { deliveredOrder, orderLineId, validRefundQuote } from "./orderFixture";

const scope = {
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939", actorId: "1", sessionVersion: 13,
};

describe("contrato de cotización de reembolso", () => {
  it("limita la confirmación a la revisión y las cantidades exactas aceptadas", () => {
    const order = deliveredOrder();
    const input = { ...emptyAftercareFields, reason: "Sintético", quantities: { [orderLineId]: "1" } };
    const action = { kind: "quote" } as const;
    const preview = aftercarePreview(order, action, input, order.version);
    const command = aftercareCommand(scope, order, action, preview, order.version);
    expect(command.parse(validRefundQuote, "test-key")).toEqual(validRefundQuote);
    expect(() => command.parse({ ...validRefundQuote, orderVersion: "7" }, "test-key")).toThrow();
    expect(() => command.parse({ ...validRefundQuote, amount: "3001" }, "test-key")).toThrow();
    const foreign = { ...validRefundQuote, breakdown: {
      ...validRefundQuote.breakdown, lines: [{ ...validRefundQuote.breakdown.lines[0], orderLineId: order.orderId }],
    } };
    expect(() => command.parse(foreign, "test-key")).toThrow();
  });
});
