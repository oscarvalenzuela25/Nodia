import { afterEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import { apiPath } from "../../../../../../../../config/apiPath";
import { prepareSettlement, downloadReport, listAccounts, readCase, readSummary, resolveCase } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/services";
import { reconciliationPage, resolutionFields } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/schemas";
import type { ReconciliationCase } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/schemas";

const scope = {
  actorId: "6", sessionVersion: 5, businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
};
const importId = "78785c18-e457-47dc-9209-500f5e51cd53";
const caseId = "78785c18-e457-47dc-9209-500f5e51cd54";
const otherCaseId = "78785c18-e457-47dc-9209-500f5e51cd55";
const key = "78785c18-e457-47dc-9209-500f5e51cd56";
const account = {
  connectionId: "78785c18-e457-47dc-9209-500f5e51cd57", provider: "fintoc", environment: "lab",
  formatVersion: "lab-v1", maxBytes: 123,
} as const;
const criteria = { axis: "ordersCreated", currency: "CLP", from: "2026-04-04T03:00:00Z", to: "2026-04-05T04:00:00Z" } as const;
const chosen: ReconciliationCase = {
  caseId, version: "9007199254740995", status: "open", orderNumber: "9007199254740994",
  caseKind: "amount_mismatch", createdAt: criteria.from, importId, connectionId: account.connectionId, environment: "lab",
  kind: "capture", line: 2, expectedAmount: "9007199254740993", expectedCurrency: "CLP",
  observedAmount: "0", observedCurrency: "CLP", lastObservation: null, entryKey: "ABC", batchId: "LAB",
  error: null, attempt: null, latestDecision: null,
};
afterEach(() => vi.restoreAllMocks());

describe("finance contracts", () => {
  it("opens scoped account selection and keeps exactly the selected file and account for recovery", async () => {
    const { signal } = new AbortController();
    const get = vi.spyOn(mainInstance, "get").mockResolvedValueOnce({ data: { items: [account] } });
    const { items } = await listAccounts(scope, signal);
    expect(get).toHaveBeenCalledWith(apiPath("/ecommerce/stores/" + scope.storeId + "/settlement-accounts"), {
      signal, expectedAuthSessionVersion: scope.sessionVersion, params: { businessId: scope.businessId },
    });
    const file = new File(["lab"], "local.csv");
    const command = prepareSettlement(scope, file, items[0]);
    expect(command.recoverByReplay).toBe(true);
    const qs = new URLSearchParams(command.path.split("?")[1]);
    expect(Object.fromEntries(qs)).toEqual({ businessId: scope.businessId, connectionId: account.connectionId });
    expect(Array.from(command.body instanceof FormData ? command.body.entries() : [])).toEqual([
      ["connectionId", account.connectionId], ["formatVersion", "lab-v1"], ["file", file],
    ]);
    expect(() => prepareSettlement(scope, new File([""], "local.csv"), account)).toThrow("file size");
    expect(() => prepareSettlement(scope, new File(["X".repeat(124)], "local.csv"), account)).toThrow("file size");
    expect(() => command.parse({ importId, status: "success", version: "1" }, key)).toThrow();
  });

  it("rejects another case and preserves the expected version and decision independently of any payment", async () => {
    const controller = new AbortController();
    const get = vi.spyOn(mainInstance, "get").mockResolvedValueOnce({
      data: { items: [{ ...chosen, caseId: otherCaseId }], nextCursor: null },
    });
    await expect(readCase(scope, caseId, controller.signal)).rejects.toThrow("selected case");
    expect(get).toHaveBeenCalledWith(apiPath("/ecommerce/stores/" + scope.storeId + "/reconciliation/cases"),
      expect.objectContaining({ params: expect.objectContaining({ businessId: scope.businessId, caseId }) }));
    expect(resolutionFields.safeParse({ decision: "verified_match", reason: "Evidence checked", evidenceReference: "" }).success)
      .toBe(false);
    const command = resolveCase(scope, chosen, { decision: "external_resolution", reason: "Checked", evidenceReference: "LAB-1" });
    expect(command.path.endsWith("/reconciliation/cases/" + caseId + "/resolve")).toBe(true);
    expect(command.body).toEqual({
      expectedVersion: chosen.version, reason: "Checked", evidenceReference: "LAB-1",
      decision: "external_resolution", businessId: scope.businessId,
    });
    expect(() => command.parse({ version: "2", caseId: otherCaseId, status: "resolved" }, key)).toThrow("selected operation");
  });

  it("keeps exact values, differentiates missing data, and rejects a malformed or mismatched summary", async () => {
    const item = reconciliationPage.parse({ items: [chosen], nextCursor: null }).items[0];
    expect([item.expectedAmount, item.observedAmount, item.lastObservation]).toEqual(["9007199254740993", "0", null]);
    const metric = { count: 0, amount: "0" };
    const reply = {
      ...criteria, asOf: criteria.to, timeZone: "America/Santiago", axis: "settlementsPosted",
      orders: metric, captures: metric, refunds: metric, pendingPayments: metric, pendingRefunds: metric,
      settlements: metric, settlementCaptures: metric, settlementRefunds: metric, reversals: metric, adjustments: metric,
      fees: { count: 0, amount: null }, withholdings: metric, net: metric, payouts: metric,
    };
    const get = vi.spyOn(mainInstance, "get");
    get.mockResolvedValueOnce({ data: reply }).mockResolvedValueOnce({ data: { ...reply, axis: criteria.axis, net: { ...metric, amount: 10 } } });
    const { signal } = new AbortController();
    await expect(readSummary(scope, criteria, signal)).rejects.toThrow("applied filters");
    await expect(readSummary(scope, criteria, signal)).rejects.toThrow();
    get.mockResolvedValueOnce({ data: { ...reply, axis: criteria.axis } });
    await expect(readSummary(scope, criteria, signal)).resolves.toMatchObject({ fees: { amount: null }, net: { amount: "0" } });
  });

  it("rejects non-CSV responses and retrieves export only for the selected period and store", async () => {
    const { signal } = new AbortController();
    const csv = new Blob(["source,kind\n"], { type: "text/csv" });
    const get = vi.spyOn(mainInstance, "get")
      .mockResolvedValueOnce({ data: new Blob(["{}"], { type: "application/json" }), headers: {} })
      .mockResolvedValueOnce({ data: csv, headers: { "content-type": "text/csv; charset=utf-8" } });
    await expect(downloadReport(scope, criteria, signal)).rejects.toThrow("did not return CSV");
    await expect(downloadReport(scope, criteria, signal)).resolves.toBe(csv);
    expect(get).toHaveBeenLastCalledWith(apiPath("/ecommerce/stores/" + scope.storeId + "/reports/financial-export"), {
      params: { ...criteria, businessId: scope.businessId }, responseType: "blob", headers: { Accept: "text/csv" },
      expectedAuthSessionVersion: scope.sessionVersion, signal,
    });
  });
});
