import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import type { StoreDetail } from "./adminSchemas";
import { StoreLoading } from "./StoreReadFeedback";
import type { StoreScope, StoreView } from "./types";

type AdminView = Exclude<StoreView, "overview" | "content" | "categories">;
type AdminViewProps = { scope: StoreScope; busy: boolean; privateReference: boolean;
  capabilities: readonly string[]; timeZone?: string | null; store?: StoreDetail;
};
const viewLoaders = {
  orders: () => import("./Operations").then(module => module.OrdersView),
  reconciliation: () => import("./Finance").then(module => module.FinanceReconciliationView),
  reports: () => import("./Finance").then(module => module.FinanceReportsView),
  privacy: () => import("./Privacy").then(module => module.PrivacyView),
  settings: () => import("./StoreSettingsView").then(module => module.StoreSettingsView),
  delivery: () => import("./Delivery").then(({ DeliveryView }) =>
    ({ scope, busy, store }: AdminViewProps) => store ? <DeliveryView scope={scope} busy={busy} store={store} /> : null),
  domains: () => import("./StoreDomainsView").then(module => module.StoreDomainsView),
  permissions: () => import("./StorePermissionsView").then(module => module.StorePermissionsView),
  publications: () => import("./PublicationsView").then(module => module.PublicationsView),
  inventory: () => import("./InventoryView").then(module => module.InventoryView),
  transfers: () => import("./CatalogTransferView").then(module => module.CatalogTransferView),
  organization: () => import("./OrganizationView").then(module => module.OrganizationView),
} satisfies Record<AdminView, () => Promise<(props: AdminViewProps) => ReactNode>>;

export function StoreAdministrationEntry({ view, ...props }: AdminViewProps & { view: AdminView }) {
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", view],
    queryFn: async ({ signal }) => {
      const component = await viewLoaders[view]();
      signal.throwIfAborted();
      return component;
    },
    enabled: !props.busy,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
    retry: false,
  });
  if (entry.isError && !entry.data) {
    return <QueryErrorAlert isError isFetching={props.busy || entry.isFetching} onRetry={entry.refetch} />;
  }
  const AdminViewPanel = entry.data;
  return AdminViewPanel ? <AdminViewPanel {...props} /> : <StoreLoading />;
}
