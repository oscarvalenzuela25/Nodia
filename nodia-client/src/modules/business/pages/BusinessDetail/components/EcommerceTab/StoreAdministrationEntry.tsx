import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { StoreLoading } from "./StoreReadFeedback";
import type { StoreScope, StoreView } from "./types";

type AdminView = Exclude<StoreView, "overview" | "content" | "categories">;
const viewLoaders = {
  settings: () => import("./StoreSettingsView").then(module => module.StoreSettingsView),
  domains: () => import("./StoreDomainsView").then(module => module.StoreDomainsView),
  permissions: () => import("./StorePermissionsView").then(module => module.StorePermissionsView),
  publications: () => import("./PublicationsView").then(module => module.PublicationsView),
  transfers: () => import("./CatalogTransferView").then(module => module.CatalogTransferView),
} satisfies Record<AdminView, () => Promise<(props: { scope: StoreScope; busy: boolean }) => ReactNode>>;

export function StoreAdministrationEntry({ view, scope, busy }: { view: AdminView; scope: StoreScope; busy: boolean }) {
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", view],
    queryFn: async ({ signal }) => {
      const component = await viewLoaders[view]();
      signal.throwIfAborted();
      return component;
    },
    enabled: !busy,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
    retry: false,
  });
  if (entry.isError && !entry.data) {
    return <QueryErrorAlert isError isFetching={busy || entry.isFetching} onRetry={entry.refetch} />;
  }
  const AdminViewPanel = entry.data;
  return AdminViewPanel ? <AdminViewPanel scope={scope} busy={busy} /> : <StoreLoading />;
}
