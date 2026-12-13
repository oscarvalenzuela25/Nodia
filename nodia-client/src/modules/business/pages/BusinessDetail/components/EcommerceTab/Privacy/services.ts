import { operationCommand, operationRead } from "../infrastructure/operationServices";
import { assertStore, storePath } from "../infrastructure/services";
import type { StoreScope } from "../types";
import {
  privacyDeadline, privacyDetail, privacyList, privacyReceipt,
} from "./schemas";
import type { OpenPrivacyForm, PrivacyAction, PrivacyFilters, PrivacySummary, TransitionPrivacyForm } from "./schemas";

const requestsPath = (scope: StoreScope) => storePath(scope) + "/privacy-requests";

export async function readPrivacyPage(scope: StoreScope, filters: PrivacyFilters, signal: AbortSignal) {
  const result = await operationRead(scope, requestsPath(scope), { ...filters, limit: 20 }, signal, privacyList);
  result.items.forEach(item => assertStore(scope, item));
  return result;
}

export async function readPrivacyDetail(scope: StoreScope, requestId: string, signal: AbortSignal) {
  const result = await operationRead(scope, requestsPath(scope) + "/" + requestId, {}, signal, privacyDetail);
  assertStore(scope, result);
  if (result.requestId !== requestId) throw new Error("Ecommerce privacy request does not match the current selection");
  return result;
}

export function openPrivacyCommand(scope: StoreScope, input: OpenPrivacyForm) {
  return operationCommand(scope, requestsPath(scope), { ...input, dueAt: privacyDeadline(input.dueAt) },
    privacyReceipt, result => result.businessId === scope.businessId && result.storeId === scope.storeId
      && result.state === "received" && result.version === "1");
}

const transitionStates = {
  verify: "verified", review: "in_review", decide: "decision_recorded", close: "closed",
} as const;

export function transitionPrivacyCommand(scope: StoreScope, current: PrivacySummary, action: PrivacyAction, input: TransitionPrivacyForm) {
  return operationCommand(scope, requestsPath(scope) + "/" + current.requestId + "/transitions", {
    expectedVersion: current.version, action, reason: input.reason, evidenceReference: input.evidenceReference,
    ...(action === "verify" && { method: input.method }),
    ...(action === "decide" && { decision: input.decision }),
  }, privacyReceipt, result => result.businessId === scope.businessId && result.storeId === scope.storeId
    && result.requestId === current.requestId && result.state === transitionStates[action]
    && BigInt(result.version) === BigInt(current.version) + 1n);
}
