import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import { privacyDeadline } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Privacy/schemas";
import { readPrivacyPage, transitionPrivacyCommand } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Privacy/services";

const scope = {
  actorId: "42", sessionVersion: 9,
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a", storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
};
const summary = {
  requestId: "8bf68bdb-1e15-40bb-9dd5-3c6778e402eb", businessId: scope.businessId, storeId: scope.storeId,
  version: "3", state: "in_review", kind: "access", decision: null, responsibleId: scope.actorId,
  recordedAt: "2026-12-12T00:00:00.001000Z", dueAt: "2026-12-15T00:00:00.000Z",
} as const;

afterEach(() => vi.restoreAllMocks());

it("passes list filters to Market under the current session and rejects a returned row from another store", async () => {
  const result = { enabled: true, items: [summary], nextCursor: null };
  const foreignStore = "780e37fe-3c86-4731-9377-d7f5a5d6a30a";
  const read = vi.spyOn(mainInstance, "get").mockResolvedValueOnce({ data: result }).mockResolvedValueOnce({
    data: { ...result, items: [{ ...summary, storeId: foreignStore }] },
  });
  const signal = new AbortController().signal;
  const filters = { state: "in_review", kind: "access" } as const;
  await expect(readPrivacyPage(scope, filters, signal)).resolves.toEqual(result);
  expect(read).toHaveBeenCalledWith(expect.stringContaining("/" + scope.storeId + "/privacy-requests"), {
    params: { businessId: scope.businessId, limit: 20, ...filters },
    expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  await expect(readPrivacyPage(scope, filters, signal)).rejects.toThrow("does not match the requested store");
});

it("rejects a receipt for a different request or revision", () => {
  const command = transitionPrivacyCommand(scope, summary, "decide", {
    evidenceReference: "f2ec1c6a-a161-4724-ac68-6c00fcdae42e", reason: "scope_confirmed", method: "", decision: "proceed",
  });
  const receipt = {
    businessId: summary.businessId, storeId: summary.storeId, requestId: summary.requestId,
    state: "decision_recorded", version: "4",
  };
  const key = "10ec60ed-bcea-4175-ad26-d14bdd1eee80";
  expect(command.parse(receipt, key)).toEqual(receipt);
  expect(command.recoverByReplay).toBe(true);
  expect(() => command.parse({ ...receipt, version: "5" }, key)).toThrow("does not match");
  expect(() => command.parse({ ...receipt, requestId: key }, key)).toThrow("does not match");
});

it("stores a precise deadline without accepting normalized dates or implicit values", () => {
  expect(privacyDeadline("2026-12-14T09:30")).toBe(new Date(2026, 11, 14, 9, 30).toISOString());
  expect(privacyDeadline("2026-02-30T12:30")).toBeNull();
  expect(privacyDeadline("2026-12-14")).toBeNull();
  expect(privacyDeadline("")).toBeNull();
});
