import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { operationCommand, operationRead } from "../infrastructure/operationServices";
import { storePath } from "../infrastructure/services";
import type { StoreScope } from "../types";
import {
  financialSummary, reconciliationPage, resolutionReceipt, settlementAccounts, settlementDetail,
  settlementPage, settlementReceipt,
} from "./schemas";
import type { ReconciliationCase, ReportCriteria, ResolutionFields, SettlementAccount } from "./schemas";

const importPath = (scope: StoreScope) => storePath(scope) + "/settlement-imports";

export function listAccounts(scope: StoreScope, signal: AbortSignal) {
  return operationRead(scope, storePath(scope) + "/settlement-accounts", {}, signal, settlementAccounts);
}

export function listImports(scope: StoreScope, cursor: string | undefined, signal: AbortSignal) {
  return operationRead(scope, importPath(scope), { limit: 10, cursor }, signal, settlementPage);
}

type ImportPage = { cursor?: string; issuesOnly: boolean };
export function readImport(scope: StoreScope, id: string, page: ImportPage, signal: AbortSignal) {
  return operationRead(scope, importPath(scope) + "/" + id, { ...page, limit: 10 }, signal, settlementDetail)
    .then(result => {
      if (result.importId !== id) throw new Error("Settlement response does not match the selected import");
      return result;
    });
}

export type CaseQuery = {
  from?: string;
  to?: string;
  orderNumber?: string;
  entryKey?: string;
  status?: ReconciliationCase["status"];
  caseKind?: ReconciliationCase["caseKind"];
  importId?: string;
  caseId?: string;
};

export function listCases(scope: StoreScope, filters: CaseQuery, cursor: string | undefined, signal: AbortSignal) {
  return operationRead(scope, storePath(scope) + "/reconciliation/cases", { ...filters, cursor, limit: 10 },
    signal, reconciliationPage);
}

export async function readCase(scope: StoreScope, caseId: string, signal: AbortSignal) {
  const page = await listCases(scope, { caseId }, undefined, signal);
  if (page.items.length > 1 || page.items.some(item => item.caseId !== caseId)) {
    throw new Error("Reconciliation response does not match the selected case");
  }
  return page.items[0] ?? null;
}

export function prepareSettlement(scope: StoreScope, file: File, account: SettlementAccount) {
  if (!file.size || file.size > account.maxBytes) throw new RangeError("Invalid settlement file size");
  const body = new FormData();
  body.set("connectionId", account.connectionId);
  body.set("formatVersion", account.formatVersion);
  body.set("file", file);
  const params = new URLSearchParams({ businessId: scope.businessId, connectionId: account.connectionId });
  return operationCommand(scope, importPath(scope) + "?" + params.toString(), body, settlementReceipt);
}

export function resolveCase(scope: StoreScope, item: ReconciliationCase, fields: ResolutionFields) {
  return operationCommand(scope, storePath(scope) + "/reconciliation/cases/" + item.caseId + "/resolve", {
    businessId: scope.businessId, expectedVersion: item.version, decision: fields.decision, reason: fields.reason,
    evidenceReference: fields.evidenceReference || undefined,
  }, resolutionReceipt, result => result.caseId === item.caseId);
}

export async function readSummary(scope: StoreScope, criteria: ReportCriteria, signal: AbortSignal) {
  const result = await operationRead(scope, storePath(scope) + "/reports/financial-summary", criteria, signal, financialSummary);
  if (result.axis !== criteria.axis || result.currency !== criteria.currency
     || Date.parse(result.from) !== Date.parse(criteria.from) || Date.parse(result.to) !== Date.parse(criteria.to)) {
    throw new Error("Financial summary does not match the applied filters");
  }
  return result;
}

const csvError = z.object({ code: z.string().optional(), message: z.union([z.string(), z.array(z.string())]).optional() });

export async function downloadReport(scope: StoreScope, criteria: ReportCriteria, signal: AbortSignal) {
  try {
    const { data, headers } = await mainInstance.get<Blob>(apiPath(storePath(scope) + "/reports/financial-export"), {
      params: { ...criteria, businessId: scope.businessId },
      responseType: "blob", headers: { Accept: "text/csv" }, expectedAuthSessionVersion: scope.sessionVersion, signal,
    });
    if (!(data instanceof Blob) || data.size === 0 || !/^text\/csv(?:\s*;|$)/i.test(String(headers["content-type"] ?? data.type))) {
      throw new Error("Financial export did not return CSV");
    }
    return data;
  } catch (error) {
    const body: unknown = isAxiosError(error) && error.response?.data;
    if (isAxiosError(error) && error.response && body instanceof Blob && body.size <= 32_768 && /json/i.test(body.type)) {
      const result = csvError.safeParse(await body.text().then(text => JSON.parse(text)).catch(() => undefined));
      if (result.success) error.response.data = result.data;
    }
    throw error;
  }
}
