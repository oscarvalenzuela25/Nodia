import { useQuery } from "@tanstack/react-query";
import type { StoreScope } from "../types";
import { operationKeys } from "../infrastructure/operationServices";
import { assertEcommerceSession, useActiveEcommerce } from "../infrastructure/useServices";

export function useOperationQuery<Data>(scope: StoreScope, segments: readonly unknown[], enabled: boolean,
  load: (signal: AbortSignal) => Promise<Data>, poll?: (data: Data) => boolean) {
  const active = useActiveEcommerce(scope);
  return useQuery({
    queryKey: operationKeys(scope, ...segments),
    enabled: active && enabled,
    networkMode: "always",
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => {
      assertEcommerceSession(scope);
      return load(signal);
    },
    refetchInterval: poll ? ({ state }) => state.status === "success" && state.data && poll(state.data) ? 15_000 : false : false,
  });
}
