import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { StoreDetail, StoreTransition } from "./adminSchemas";
import { EditStoreSettingsDialog } from "./EditStoreSettingsDialog";
import { transitionStoreCommand } from "./infrastructure/adminServices";
import { updateStoreDetailCache, useStoreDetail } from "./infrastructure/useAdminServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

const actionsByState = {
  draft: ["activate", "retire"],
  active: ["pause"],
  paused: ["resume", "retire"],
  retired: [],
} satisfies Record<StoreDetail["state"], StoreTransition[]>;

type Edit = { kind: "edit"; store: StoreDetail } | { kind: "transition"; store: StoreDetail; action: StoreTransition };

export function StoreSettingsView({ scope, busy, privateReference }: {
  scope: StoreScope; busy: boolean; privateReference: boolean;
}) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const query = useStoreDetail(scope);
  const [edit, setEdit] = useState<Edit>();
  const store = isEcommerceAccessError(query.error) ? undefined : query.data;
  const disabled = busy || query.isFetching || Boolean(query.error);
  const canEdit = store?.state !== "retired" && Boolean(store?.capabilities.includes("store:manage"))
    && Boolean(store?.defaultLocale && store.timeZone);
  const canTransition = !privateReference && Boolean(store?.capabilities.includes("staff:manage"));
  const saved = (result: StoreDetail) => {
    updateStoreDetailCache(client, scope, result);
    setEdit(undefined);
  };

  return (
    <Stack spacing={2} aria-busy={query.isFetching}>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
      {store && (
        <SectionPanel variant="outlined">
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}
            sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
            <Typography variant="h6" component="h3">{t("business:ecommerce.settings")}</Typography>
            <Chip color={store.state === "active" ? "success" : "default"} variant="outlined"
              sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }}
              label={t(`business:ecommerce.store_states.${store.state}`)} />
          </Stack>
          <FieldGrid as="dl" style={{ margin: 0 }}>
            <Setting label={t("business:ecommerce.display_name")} value={store.displayName} />
            <Setting label={t("business:ecommerce.locale")} value={store.defaultLocale} />
            <Setting label={t("business:ecommerce.currency")} value={store.baseCurrency} />
            <Setting label={t("business:ecommerce.time_zone")} value={store.timeZone} />
            {store.templateVersion && <Setting label={t("business:ecommerce.standard_template")}
              value={t("business:ecommerce.version_label", { version: store.templateVersion })} />}
            {!privateReference && <Setting label={t("business:ecommerce.primary_domain")} value={store.canonicalHostname}
              empty={t("business:ecommerce.no_primary_domain")} />}
          </FieldGrid>
          <Alert severity="info">
            {t(store.hasPublication ? "business:ecommerce.publication_available" : "business:ecommerce.store_publication_missing")}
          </Alert>
          {canTransition && (store.state === "draft" || store.state === "paused") && !store.canonicalHostname && (
            <Alert severity="info">{t("business:ecommerce.canonical_domain_required")}</Alert>
          )}
          {canTransition && store.state === "draft" && !store.hasPublication && (
            <Alert severity="info">{t("business:ecommerce.content_publication_required")}</Alert>
          )}
          {(canEdit || canTransition) && (
            <CardActions>
              {canEdit && (
                <Button variant="contained" onClick={() => setEdit({ kind: "edit", store })} disabled={disabled}>
                  {t("business:ecommerce.edit_settings")}
                </Button>
              )}
              {canTransition && actionsByState[store.state].map(action => (
                <Button key={action} variant="outlined" color={action === "retire" ? "error" : "primary"}
                  disabled={disabled || ((action === "activate" || action === "resume") && !store.canonicalHostname)
                    || (action === "activate" && !store.hasPublication)}
                  onClick={() => setEdit({ kind: "transition", store, action })}>
                  {t(`business:ecommerce.store_actions.${action}`)}
                </Button>
              ))}
            </CardActions>
          )}
        </SectionPanel>
      )}
      {edit?.kind === "edit" && <EditStoreSettingsDialog scope={scope} store={store ?? edit.store}
        disabled={disabled || !canEdit} onSaved={saved} onClose={() => setEdit(undefined)}
        readCurrent={async () => {
          const result = await query.refetch();
          return result.isSuccess ? result.data : undefined;
        }} />}
      {!privateReference && edit?.kind === "transition" && <StoreActionDialog scope={scope}
        title={t(`business:ecommerce.store_actions.${edit.action}`)}
        message={t(`business:ecommerce.store_action_messages.${edit.action}`)}
        confirmText={t(`business:ecommerce.store_actions.${edit.action}`)}
        successMessage={`business:ecommerce.store_action_success.${edit.action}`}
        requireReason={edit.action === "retire"} disabled={disabled || !canTransition}
        command={reason => transitionStoreCommand(scope, edit.store.version, edit.action, reason)}
        onSaved={saved} onClose={() => setEdit(undefined)} />}
    </Stack>
  );
}

function Setting({ label, value, empty }: { label: string; value: string | null; empty?: string }) {
  if (value === null && !empty) return null;
  return <div>
    <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
    <Typography component="dd" sx={{ m: 0, overflowWrap: "anywhere" }}>{value ?? empty}</Typography>
  </div>;
}
