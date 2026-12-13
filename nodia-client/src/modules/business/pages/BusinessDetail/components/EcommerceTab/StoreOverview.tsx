import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { StoreDetail } from "./adminSchemas";
import { storefrontHref } from "./contentSchemas";
import { transitionStoreCommand } from "./infrastructure/adminServices";
import { updateStoreDetailCache } from "./infrastructure/useAdminServices";
import { useContentPublications } from "./infrastructure/useContentServices";
import { ecommerceKeys } from "./infrastructure/useServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { CardActions, SectionPanel } from "./styles";
import type { StoreScope, StoreView } from "./types";

export function StoreOverview({ scope, store, busy, privateReference, onSelect }: {
  scope: StoreScope; store: StoreDetail; busy: boolean; privateReference: boolean; onSelect: (view: StoreView) => void;
}) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const [activation, setActivation] = useState<StoreDetail>();
  const canPublish = store.capabilities.includes("content:publish");
  const history = useContentPublications(scope, store.hasPublication && canPublish);
  const latest = isEcommerceAccessError(history.error) ? undefined : history.data?.current;
  const canActivate = !privateReference && store.state === "draft" && store.capabilities.includes("staff:manage");
  const ready = Boolean(store.canonicalHostname && store.hasPublication);
  const publicUrl = privateReference ? undefined : storefrontHref(store);
  return (
    <SectionPanel variant="outlined">
      <Stack spacing={1} direction={{ xs: "column", sm: "row" }} useFlexGap
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
        <Typography component="h3" variant="h6">{t("business:ecommerce.store_status")}</Typography>
        <Chip label={t(`business:ecommerce.store_states.${store.state}`)}
          color={store.state === "active" ? "success" : "default"} sx={{ alignSelf: { xs: "start", sm: "auto" } }} />
      </Stack>
      {!privateReference && <Typography variant="body2">
        {store.canonicalHostname ?? t("business:ecommerce.no_primary_domain")}
      </Typography>}
      {store.hasPublication
        ? <Typography variant="body2">
            {latest ? t("business:ecommerce.content_current_revision", { revision: latest.revision })
              : t("business:ecommerce.publication_available")}
          </Typography>
        : <Alert severity="info">{t("business:ecommerce.store_publication_missing")}</Alert>}
      <StoreReadFeedback error={history.error} loading={history.isLoading} fetching={history.isFetching} retry={history.refetch} />
      <CardActions>
        {canPublish && store.state !== "retired" && (
          <Button onClick={() => onSelect("content")} disabled={busy} variant="outlined">
            {t("business:ecommerce.edit_store_content")}
          </Button>
        )}
        {!privateReference && !store.canonicalHostname && store.state !== "retired" && (
          <Button onClick={() => onSelect("domains")} disabled={busy} variant="outlined">
            {t("business:ecommerce.domains")}
          </Button>
        )}
        {canActivate && (
          <Button onClick={() => setActivation(store)} disabled={busy || !ready} variant="contained">
            {t("business:ecommerce.store_actions.activate")}
          </Button>
        )}
        {publicUrl && <Button component="a" href={publicUrl} target="_blank" rel="noopener noreferrer" variant="contained">
          {t("business:ecommerce.open_storefront")}
        </Button>}
      </CardActions>
      {activation && canActivate && (
        <StoreActionDialog scope={scope} disabled={busy || !ready}
          title={t("business:ecommerce.store_actions.activate")}
          message={t("business:ecommerce.activate_store_confirm", { host: activation.canonicalHostname })}
          confirmText={t("business:ecommerce.store_actions.activate")}
          successMessage="business:ecommerce.store_action_success.activate"
          command={() => transitionStoreCommand(scope, activation.version, "activate", "")}
          onSaved={result => { updateStoreDetailCache(client, scope, result); setActivation(undefined); }}
          onReviewCurrent={() => { void client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true }); }}
          onClose={() => setActivation(undefined)} />
      )}
    </SectionPanel>
  );
}
