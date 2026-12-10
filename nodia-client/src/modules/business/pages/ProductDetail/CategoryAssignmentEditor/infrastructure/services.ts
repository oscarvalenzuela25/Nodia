import { CanceledError, isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../../config/api";
import { apiPath } from "../../../../../../config/apiPath";
import useAuthStore, { hasValidatedSession } from "../../../../../../store/authStore";
import type { ProductDetailScope } from "../../infrastructure/useServices";

export const maxProductCategories = 50;
const version = z.string().regex(/^(0|[1-9]\d{0,18})$/);
const category = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  slug: z.string().min(1),
  isActive: z.boolean(),
});
const selection = z.object({
  businessId: z.uuid(),
  productId: z.string().regex(/^[1-9]\d{0,18}$/),
  storeId: z.uuid().nullable(),
  version,
  selected: z.array(category).max(maxProductCategories),
});
const page = selection.extend({
  items: z.array(category).max(50),
  nextCursor: z.uuid().nullable(),
});
const receiptOperation = "assign_product_categories";
const result = selection.extend({ storeId: z.uuid(), requestKey: z.uuidv4() });
const receipt = z.object({
  receipt: z.object({ requestKey: z.uuidv4(), operation: z.literal(receiptOperation), result }).nullable(),
});

export type CategoryOption = z.infer<typeof category>;
export type CategoryAssignmentPage = z.infer<typeof page>;
export type CategoryAssignmentCommand = {
  requestKey: string;
  storeId: string;
  expectedVersion: string;
  categoryIds: string[];
};

export const isCategoryAssignmentSession = (scope: ProductDetailScope, auth = useAuthStore.getState()) =>
  hasValidatedSession(auth) && auth.user?.id === scope.actorId && auth.sessionVersion === scope.sessionVersion;

function assertCurrent(scope: ProductDetailScope) {
  if (!isCategoryAssignmentSession(scope)) throw new CanceledError("Category assignment scope changed");
}

function assignmentEndpoint(scope: ProductDetailScope) {
  return apiPath(`/ecommerce/businesses/${scope.businessId}/products/${scope.productId}/category-assignment`);
}

function verifyTarget<T extends { businessId: string; productId: string }>(body: T, scope: ProductDetailScope): T {
  if (body.businessId !== scope.businessId || body.productId !== scope.productId) {
    throw new Error("Category assignment response has a different product scope");
  }
  return body;
}

export async function getCategoryAssignment(
  scope: ProductDetailScope,
  search: string,
  cursor: string | null,
  signal: AbortSignal,
) {
  assertCurrent(scope);
  const { data } = await mainInstance.get<unknown>(assignmentEndpoint(scope), {
    params: { search: search || undefined, cursor: cursor ?? undefined },
    signal,
    expectedAuthSessionVersion: scope.sessionVersion,
  });
  signal.throwIfAborted();
  assertCurrent(scope);
  return verifyTarget(page.parse(data), scope);
}

function parseResult(body: unknown, scope: ProductDetailScope, command: CategoryAssignmentCommand) {
  const saved = verifyTarget(result.parse(body), scope);
  if (saved.storeId !== command.storeId || saved.requestKey !== command.requestKey ||
      new Set(saved.selected.map(option => option.id)).size !== command.categoryIds.length ||
      !saved.selected.every(option => command.categoryIds.includes(option.id))) {
    throw new Error("Category assignment response does not match the request");
  }
  return saved;
}

export async function putCategoryAssignment(scope: ProductDetailScope, command: CategoryAssignmentCommand) {
  assertCurrent(scope);
  const { requestKey, ...body } = command;
  const { data } = await mainInstance.put<unknown>(assignmentEndpoint(scope), body, {
    headers: { "Idempotency-Key": requestKey },
    expectedAuthSessionVersion: scope.sessionVersion,
  });
  return parseResult(data, scope, command);
}

export async function readCategoryAssignmentReceipt(scope: ProductDetailScope, command: CategoryAssignmentCommand) {
  assertCurrent(scope);
  const { storeId, requestKey } = command;
  const { data } = await mainInstance.get<unknown>(apiPath(`/ecommerce/stores/${storeId}/receipts/${requestKey}`), {
    params: { businessId: scope.businessId, operation: receiptOperation },
    expectedAuthSessionVersion: scope.sessionVersion,
  });
  const observed = receipt.parse(data).receipt;
  if (!observed) return null;
  if (observed.requestKey !== requestKey) throw new Error("Category assignment receipt has a different request key");
  return parseResult(observed.result, scope, command);
}

export function categoryAssignmentIssue(error: unknown) {
  if (!isAxiosError(error)) return "unconfirmed";
  const { status, data } = error.response ?? {};
  if (status === 401 || status === 403 || status === 404) return "unavailable";
  if (status === 409 && (data?.code === "VERSION_CONFLICT" || data?.error === "VERSION_CONFLICT")) return "conflict";
  if (status !== undefined && status >= 400 && status < 500 && status !== 408) return "rejected";
  return "unconfirmed";
}
