import { describe, expect, it } from "vitest";
import { deliveryConfig, deliveryDraftSchema, deliveryValues } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Delivery/deliveryDraft";
import type { DeliveryConfig } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Delivery/schemas";

const saved: DeliveryConfig = {
  currency: "CLP",
  timeZone: "America/Santiago",
  locationId: "49e13744-4347-4f9c-a051-4898d0607d0d",
  cutoff: "11:00",
  businessDates: ["2026-12-18", "2026-12-21"],
  pickup: {
    id: "b07eb9c5-c212-4ace-82ab-2a497a5c5689",
    feeMinor: "0",
    minDays: 1,
    maxDays: 2,
    startTime: "12:00",
    endTime: "19:00",
    instructions: "Sector prueba",
  },
  zones: [{
    id: "cd9bcedf-690d-4a41-a537-94d9592086d8",
    countryCode: "CL",
    regionCode: "R1",
    communeCodes: ["C1", "C2"],
    excludedVariantIds: ["2c3b570e-c605-497d-ae43-217f228e6d61"],
    feeMinor: "1900",
    minDays: 1,
    maxDays: 2,
    startTime: "14:00",
    endTime: "18:00",
  }],
};

describe("delivery draft form", () => {
  it("requires an inventory location, calendar and method for a first configuration", () => {
    const values = deliveryValues(null);
    expect(values.pickup.instructions).toBe("");
    expect(values.zones).toEqual([]);

    const result = deliveryDraftSchema.safeParse(values);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map(issue => issue.path)).toEqual([
      ["locationId"], ["cutoff"], ["businessDates"], ["hasPickup"],
    ]);
  });

  it("preserves legacy delivery settings, free pickup and variant exclusions", () => {
    const values = deliveryDraftSchema.parse(deliveryValues(saved));
    expect(deliveryConfig(values, saved.timeZone)).toEqual(saved);
  });

  it("keeps the carrier handoff window independent of the customer promise", () => {
    const values = deliveryValues(saved);
    Object.assign(values.zones[0], {
      hasCarrierHandoff: true,
      carrierStartTime: "09:00",
      carrierEndTime: "11:00",
    });
    const result = deliveryConfig(deliveryDraftSchema.parse(values), saved.timeZone);

    expect(result.zones[0]).toEqual({
      ...saved.zones[0],
      carrierHandoff: { startTime: "09:00", endTime: "11:00" },
    });
    expect(deliveryValues(result)).toEqual(values);

    values.hasShipping = false;
    const pickupOnly = deliveryConfig(deliveryDraftSchema.parse(values), saved.timeZone);
    expect(pickupOnly.zones).toEqual([]);
    expect(pickupOnly.pickup).toEqual(saved.pickup);
  });

  it("identifies a reversed handoff and duplicate destinations at their own fields", () => {
    const values = deliveryValues(saved);
    Object.assign(values.zones[0], {
      hasCarrierHandoff: true,
      carrierStartTime: "11:00",
      carrierEndTime: "09:00",
    });
    values.zones.push({
      ...values.zones[0],
      id: "01a4dc32-d169-4993-a874-bce9aca62f07",
      communeCodes: "c2, c3",
      hasCarrierHandoff: false,
    });
    const result = deliveryDraftSchema.safeParse(values);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map(issue => issue.path)).toEqual([
      ["zones", 0, "carrierEndTime"],
      ["zones", 1, "communeCodes"],
    ]);
  });
});
