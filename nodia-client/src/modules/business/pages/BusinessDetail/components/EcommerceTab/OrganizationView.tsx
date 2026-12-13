import { Alert, Stack, Tab, Tabs } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { StoreLoading, StoreReadFeedback } from "./StoreReadFeedback";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useStoreDetail } from "./infrastructure/useAdminServices";
import type { StoreScope } from "./types";

const panels = ["collections", "attributes"] as const;
type OrganizationPanel = (typeof panels)[number];
export type OrganizationPanelProps = {
  scope: StoreScope;
  busy: boolean;
  writable: boolean;
  publishWritable: boolean;
};

const organizationLoaders = {
  collections: () => import("./CollectionsPanel").then(module => module.CollectionsPanel),
  attributes: () => import("./AttributesPanel").then(module => module.AttributesPanel),
} satisfies Record<OrganizationPanel, () => Promise<(props: OrganizationPanelProps) => ReactNode>>;

export function OrganizationView({ scope, busy }: { scope: StoreScope; busy: boolean }) {
  const { t } = useTranslation("business");
  const id = useId();
  const [panel, setPanel] = useState<OrganizationPanel>("collections");
  const store = useStoreDetail(scope);
  const denied = isEcommerceAccessError(store.error);
  const canWrite = store.data?.capabilities.includes("catalog:write") === true;
  const canPublish = store.data?.capabilities.includes("catalog:publish") === true;
  const canRead = !denied && store.data?.capabilities.includes("store:read") && (canWrite || canPublish);
  const disabled = busy || store.isFetching || store.isError;
  const editable = store.data?.state !== "retired";

  return (
    <Stack spacing={2}>
      <StoreReadFeedback error={store.error} loading={store.isLoading} fetching={store.isFetching} retry={store.refetch} />
      {store.data && !denied && !canRead && <Alert severity="error">{t("business:ecommerce.catalog_access_required")}</Alert>}
      {canRead && <>
        <Tabs value={panel} onChange={(_event, value: OrganizationPanel) => setPanel(value)}
          aria-label={t("business:ecommerce.organization")} variant="scrollable" scrollButtons="auto">
          {panels.map(name => <Tab key={name} id={id + "-" + name} aria-controls={id + "-" + name + "-panel"}
            value={name} label={t("business:ecommerce." + name)} disabled={disabled} />)}
        </Tabs>
        {panels.map(name => <div key={name} role="tabpanel" id={id + "-" + name + "-panel"}
          aria-labelledby={id + "-" + name} hidden={name !== panel}>
          {name === panel && <OrganizationPanelEntry panel={name} scope={scope} busy={disabled}
            writable={canWrite && editable} publishWritable={canPublish && editable} />}
        </div>)}
      </>}
    </Stack>
  );
}

function OrganizationPanelEntry({ panel, ...props }: OrganizationPanelProps & { panel: OrganizationPanel }) {
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "organization", panel],
    queryFn: async ({ signal }) => {
      const component = await organizationLoaders[panel]();
      signal.throwIfAborted();
      return component;
    },
    enabled: !props.busy, staleTime: Infinity, gcTime: Infinity, networkMode: "always", retry: false,
  });
  const Panel = entry.data;
  return Panel ? <Panel {...props} /> : entry.error ? (
    <StoreReadFeedback error={entry.error} loading={entry.isLoading} fetching={entry.isFetching} retry={entry.refetch} />
  ) : <StoreLoading />;
}
