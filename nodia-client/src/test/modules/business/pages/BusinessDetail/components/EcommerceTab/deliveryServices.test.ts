import { expect, it } from "vitest";
import { deliveryConfigStateSchema, type DeliveryConfig } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Delivery/schemas";
import { publishDeliveryCommand, saveDeliveryCommand } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Delivery/services";

const scope = {
  actorId: "qa-delivery",
  sessionVersion: 1,
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
};
const legacyZone = {
  id: "567632a7-cc33-48af-ad0a-97242da06419",
  countryCode: "CL" as const, regionCode: "RM", communeCodes: ["SANTIAGO"], excludedVariantIds: [],
  startTime: "11:00", endTime: "17:30", feeMinor: "0", minDays: 1, maxDays: 3,
};
const legacyDraft: DeliveryConfig = {
  currency: "CLP", locationId: "86e32c07-ec83-4265-ada8-d45cc782e14c", timeZone: "America/Santiago",
  businessDates: ["2026-12-18"], cutoff: "10:00", pickup: null, zones: [legacyZone],
};
const draft: DeliveryConfig = {
  ...legacyDraft,
  zones: [{ ...legacyZone, carrierHandoff: { startTime: "08:00", endTime: "09:00" } }],
};
const uuid = "5a398379-e61b-4ba9-bfc6-2735e7e2cd7b";

it("reads older zones without inventing a carrier handoff", () => {
  const config = deliveryConfigStateSchema.parse({ version: "4", draft: legacyDraft, publishedRevisionId: uuid });
  expect(config.draft?.zones[0].carrierHandoff).toBeUndefined();
  expect(config.draft?.zones[0].feeMinor).toBe("0");
});

it("rejects a save receipt if the version or carrier handoff does not match the edit", () => {
  const save = saveDeliveryCommand(scope, "4", draft);
  expect(save.parse({ version: "5", draft, publishedRevisionId: null }, uuid).draft?.zones[0])
    .toMatchObject({ startTime: "11:00", endTime: "17:30", carrierHandoff: { startTime: "08:00", endTime: "09:00" } });
  expect(() => save.parse({ version: "5", draft: legacyDraft, publishedRevisionId: null }, uuid)).toThrow();
  expect(() => save.parse({ version: "4", draft, publishedRevisionId: null }, uuid)).toThrow();
});

it("requires a publication receipt for the exact saved draft", () => {
  const publish = publishDeliveryCommand(scope, "5", draft);
  expect(() => publish.parse({ version: "6", draft, publishedRevisionId: null }, uuid)).toThrow();
  expect(() => publish.parse({ version: "6", draft: legacyDraft, publishedRevisionId: uuid }, uuid)).toThrow();
  expect(publish.parse({ version: "6", draft, publishedRevisionId: uuid }, uuid)).toMatchObject({
    publishedRevisionId: uuid, draft,
  });
});
