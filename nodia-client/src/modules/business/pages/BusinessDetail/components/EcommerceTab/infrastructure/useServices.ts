import { useQuery } from "@tanstack/react-query";
import { CanceledError } from "axios";
import useAuthStore, { hasActiveSession } from "../../../../../../../store/authStore";
import { getEcommerceStore } from "./services";
import type { EcommerceScope } from "../types";

export function useEcommerceStore({ actorId, sessionVersion, businessId }: EcommerceScope) {
  const isCurrentSession = (auth: ReturnType<typeof useAuthStore.getState>) =>
    auth.user?.id === actorId && auth.sessionVersion === sessionVersion && hasActiveSession(auth);
  const canRead = useAuthStore(isCurrentSession);
  const query = useQuery({
    queryKey: ["ecommerce", actorId, sessionVersion, businessId, "store"],
    queryFn: ({ signal }) => {
      if (!isCurrentSession(useAuthStore.getState())) throw new CanceledError("Ecommerce session changed");
      return getEcommerceStore({ actorId, sessionVersion, businessId }, signal);
    },
    enabled: canRead,
    networkMode: "always",
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  return { query, canRead };
}
