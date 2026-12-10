import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import type { EcommerceScope } from "../types";

const storeResponse = z.object({
  store: z.object({
    id: z.uuid(),
    businessId: z.uuid(),
    displayName: z.string().min(1).max(120),
  }).nullable(),
});

export async function getEcommerceStore(scope: EcommerceScope, signal: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(apiPath("/ecommerce/stores"), {
    params: { businessId: scope.businessId },
    expectedAuthSessionVersion: scope.sessionVersion,
    signal,
  });
  const result = storeResponse.parse(data);
  if (result.store && result.store.businessId !== scope.businessId) {
    throw new Error("Ecommerce store response does not match the requested business");
  }
  return result;
}

export function isEcommerceAccessError(error: unknown) {
  return isAxiosError(error) && [401, 403, 404].some(status => status === error.response?.status);
}
