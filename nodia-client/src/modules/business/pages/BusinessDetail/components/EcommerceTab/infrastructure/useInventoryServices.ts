import { useQuery } from "@tanstack/react-query";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { inventoryLimit, parseInventory, type InventoryStatus } from "../inventorySchemas";
import type { StoreScope } from "../types";
import { assertStore, storePath } from "./services";
import { assertEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./useServices";

export function useInventory(scope: StoreScope, status: InventoryStatus, cursor?: string) {
  const enabled = useActiveEcommerce(scope);
  return useQuery({
    queryKey: [...ecommerceKeys.inventory(scope), status, cursor],
    enabled,
    gcTime: 0,
    networkMode: "always",
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      assertEcommerceSession(scope);
      const { data } = await mainInstance.get<unknown>(apiPath(storePath(scope) + "/inventory"), {
        signal, expectedAuthSessionVersion: scope.sessionVersion,
        params: { businessId: scope.businessId, status, cursor, limit: inventoryLimit },
      });
      const result = parseInventory(data, status, cursor);
      assertStore(scope, result);
      return result;
    },
  });
}
