import type { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import type { EcommerceCommand, StoreScope } from "../types";
import { ecommerceKeys } from "./useServices";

export const operationKeys = (scope: StoreScope, ...segments: readonly unknown[]) =>
  [...ecommerceKeys.detail(scope), "operations", ...segments] as const;

export async function operationRead<Data>(scope: StoreScope, path: string, params: object, signal: AbortSignal,
  schema: z.ZodType<Data>): Promise<Data> {
  const { data } = await mainInstance.get<unknown>(apiPath(path), {
    params: { ...params, businessId: scope.businessId }, signal, expectedAuthSessionVersion: scope.sessionVersion,
  });
  return schema.parse(data);
}

export function operationCommand<Result>(scope: StoreScope, path: string, body: object, schema: z.ZodType<Result>,
  matches?: (result: Result) => boolean): EcommerceCommand<Result> {
  return {
    method: "POST", path, storeId: scope.storeId, operation: "store_operation", recoverByReplay: true,
    body: body instanceof FormData ? body : { ...body, businessId: scope.businessId },
    parse: data => {
      const result = schema.parse(data);
      if (matches && !matches(result)) throw new Error("Ecommerce receipt does not match the selected operation");
      return result;
    },
  };
}
