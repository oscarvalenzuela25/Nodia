import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { category, draft, storeReference, storeSummary } from "../schemas";
import type { StoreAppearance } from "../contentSchemas";
import type {
  CategoryFields, CategoryFilter, DraftSections, EcommerceCommand, EcommerceScope, StoreConfiguration, StoreScope,
} from "../types";

const storesPath = "/ecommerce/stores";
export const storePath = (scope: StoreScope) => storesPath + "/" + scope.storeId;
const categoryPath = (scope: StoreScope, id?: string) => storePath(scope) + "/categories" + (id ? "/" + id : "");
const storeResponse = z.object({ store: storeSummary.nullable(), reference: storeReference.optional() })
  .refine(result => result.store !== null || result.reference?.active !== true);
const draftResponse = z.object({ draft: draft.nullable() });
const categoriesResponse = z.object({ items: z.array(category).max(50), nextCursor: z.string().nullable() });
const categoryResponse = z.object({ category });
const createdStoreResponse = z.object({
  requestKey: z.uuid(),
  store: storeSummary.extend({ state: z.literal("draft"), version: z.literal("1") }),
  draft,
  reference: storeReference.extend({ active: z.literal(true) }).optional(),
});
const referenceActivationResponse = z.object({ requestKey: z.uuid(), reference: storeReference });
const savedDraftResponse = z.object({ requestKey: z.uuid(), draft });
const savedCategoryResponse = z.object({ requestKey: z.uuid(), category });
const receiptResponse = z.object({
  receipt: z.object({ requestKey: z.uuid(), operation: z.string(), result: z.unknown() }).nullable(),
});

export type StoreSummary = z.infer<typeof storeSummary>;
export type EcommerceStoreResponse = z.infer<typeof storeResponse>;
export type StoreReference = z.infer<typeof storeReference>;
export type EcommerceDraft = z.infer<typeof draft>;
export type EcommerceCategory = z.infer<typeof category>;

function assertBusiness(scope: EcommerceScope, resource: { businessId: string }) {
  if (scope.businessId !== resource.businessId) {
    throw new Error("Ecommerce response does not match the requested business");
  }
}

export function assertStore(scope: StoreScope, resource: { businessId: string; storeId: string }) {
  assertBusiness(scope, resource);
  if (scope.storeId !== resource.storeId) {
    throw new Error("Ecommerce response does not match the requested store");
  }
}

export function assertReceipt(requestKey: string, response: { requestKey: string }) {
  if (requestKey !== response.requestKey) {
    throw new Error("Ecommerce receipt does not match the command");
  }
}

export async function getEcommerceStore(scope: EcommerceScope, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(storesPath), {
    params: { businessId: scope.businessId }, expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = storeResponse.parse(data);
  if (result.store) assertBusiness(scope, result.store);
  return result;
}

export async function getEcommerceDraft(scope: StoreScope, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(storePath(scope) + "/content"), {
    params: { businessId: scope.businessId }, expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = draftResponse.parse(data);
  if (result.draft) assertStore(scope, result.draft);
  return result;
}

export async function listEcommerceCategories(scope: StoreScope, filters: CategoryFilter, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(categoryPath(scope)), {
    params: { businessId: scope.businessId, limit: 20, ...filters },
    expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = categoriesResponse.parse(data);
  for (const item of result.items) assertStore(scope, item);
  return result;
}

export async function getEcommerceCategory(scope: StoreScope, id: string, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath(categoryPath(scope, id)), {
    params: { businessId: scope.businessId }, expectedAuthSessionVersion: scope.sessionVersion, signal,
  });
  const result = categoryResponse.parse(data).category;
  assertStore(scope, result);
  if (id !== result.id) throw new Error("Ecommerce response does not match the requested category");
  return result;
}

export function createStoreCommand(
  scope: EcommerceScope, values: StoreConfiguration, reference = false,
): EcommerceCommand<z.infer<typeof createdStoreResponse>> {
  return {
    method: "POST", path: storesPath, operation: "create_store",
    body: { businessId: scope.businessId, ...values, templateKey: "standard" },
    parse: (data, key) => {
      const result = createdStoreResponse.parse(data);
      assertReceipt(key, result);
      assertBusiness(scope, result.store);
      assertStore({ ...scope, storeId: result.store.id }, result.draft);
      if (reference && !result.reference) throw new Error("Ecommerce reference activation was not confirmed");
      return result;
    },
  };
}

export function activateReferenceStoreCommand(scope: StoreScope, current: StoreReference): EcommerceCommand<StoreReference> {
  const active = !current.active;
  return {
    method: "PUT",
    path: storePath(scope) + "/reference-activation",
    storeId: scope.storeId,
    operation: "activate_reference_store",
    recoverByReplay: true,
    body: { businessId: scope.businessId, active, expectedVersion: current.version },
    parse: (data, key) => {
      const result = referenceActivationResponse.parse(data);
      assertReceipt(key, result);
      if (result.reference.active !== active || BigInt(result.reference.version) <= BigInt(current.version)) {
        throw new Error("Ecommerce reference response does not confirm the requested selection");
      }
      return result.reference;
    },
  };
}

export function saveDraftCommand(
  scope: StoreScope, version: string, sections: DraftSections, appearance?: StoreAppearance,
): EcommerceCommand<EcommerceDraft> {
  return {
    method: "PUT", path: storePath(scope) + "/content/draft", storeId: scope.storeId, operation: "save_draft",
    body: { businessId: scope.businessId, expectedVersion: version, sections, ...(appearance && { appearance }) },
    parse: (data, key) => {
      const result = savedDraftResponse.parse(data);
      assertReceipt(key, result);
      assertStore(scope, result.draft);
      return result.draft;
    },
  };
}

function parseCategory(scope: StoreScope, id: string | undefined, data: unknown, key: string) {
  const result = savedCategoryResponse.parse(data);
  assertReceipt(key, result);
  assertStore(scope, result.category);
  if (id && id !== result.category.id) throw new Error("Ecommerce response does not match the requested category");
  return result.category;
}

export function saveCategoryCommand(scope: StoreScope, values: CategoryFields, current?: EcommerceCategory): EcommerceCommand<EcommerceCategory> {
  return {
    method: current ? "PATCH" : "POST",
    path: categoryPath(scope, current?.id),
    storeId: scope.storeId,
    operation: current ? "update_category" : "create_category",
    body: { businessId: scope.businessId, ...values, ...(current && { expectedVersion: current.version }) },
    parse: (data, key) => parseCategory(scope, current?.id, data, key),
  };
}

export function changeCategoryStatusCommand(scope: StoreScope, current: EcommerceCategory, isActive: boolean, reason: string): EcommerceCommand<EcommerceCategory> {
  return {
    method: "PATCH",
    path: categoryPath(scope, current.id) + "/status",
    storeId: scope.storeId,
    operation: "change_category_status",
    body: {
      businessId: scope.businessId, expectedVersion: current.version, isActive,
      ...(reason && { reason }),
    },
    parse: (data, key) => parseCategory(scope, current.id, data, key),
  };
}

export async function sendEcommerceCommand<R>(
  scope: EcommerceScope,
  command: EcommerceCommand<R>,
  requestKey: string,
) {
  const { data } = await mainInstance.request<unknown>({
    method: command.method, url: apiPath(command.path), data: command.body,
    headers: { "Idempotency-Key": requestKey }, expectedAuthSessionVersion: scope.sessionVersion,
  });
  return command.parse(data, requestKey);
}

export async function readEcommerceReceipt<R>(
  scope: EcommerceScope,
  command: EcommerceCommand<R>,
  requestKey: string,
) {
  const route = command.storeId
    ? storesPath + "/" + command.storeId + "/receipts/" + requestKey
    : storesPath + "/creation-receipts/" + requestKey;
  const { data } = await mainInstance.get<unknown>(apiPath(route), {
    params: {
      businessId: scope.businessId,
      ...(command.storeId && { operation: command.operation }),
    },
    expectedAuthSessionVersion: scope.sessionVersion,
  });
  const { receipt } = receiptResponse.parse(data);
  if (!receipt) return null;
  assertReceipt(requestKey, receipt);
  if (receipt.operation !== command.operation) throw new Error("Ecommerce receipt has another operation");
  return command.parse(receipt.result, requestKey);
}

export function isEcommerceAccessError(error: unknown) {
  return isAxiosError(error) && [401, 403, 404].some(status => status === error.response?.status);
}

const operationError = z.object({
  code: z.string().optional(),
  fields: z.record(z.string(), z.string()).optional(),
});

export function ecommerceError(error: unknown) {
  const data = isAxiosError(error) ? error.response?.data : undefined;
  const result = operationError.safeParse(data);
  return result.success ? result.data : {};
}

export function isUncertainEcommerceWrite(error: unknown) {
  // A malformed success response also leaves the write outcome unknown.
  return !isAxiosError(error) || !error.response || error.response.status >= 500;
}
