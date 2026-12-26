import { Alert, Button, Chip, LinearProgress, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { CategoriesView } from "./CategoriesView";
import { ConfigureStoreDialog } from "./ConfigureStoreDialog";
import { DraftEditor } from "./DraftEditor";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreAdministrationEntry } from "./StoreAdministrationEntry";
import { StoreOverview } from "./StoreOverview";
import { StoreLoading } from "./StoreReadFeedback";
import { StoreViews } from "./StoreViews";
import { activateReferenceStoreCommand, createStoreCommand, isEcommerceAccessError } from "./infrastructure/services";
import type { EcommerceDraft, EcommerceStoreResponse, StoreReference, StoreSummary } from "./infrastructure/services";
import { useStoreDetail } from "./infrastructure/useAdminServices";
import { ecommerceKeys, useEcommerceDraft, useEcommerceStore } from "./infrastructure/useServices";
import { CardActions, SectionPanel, StorePanel } from "./styles";
import { operationViews, storeViews } from "./types";
import type { EcommerceScope, StoreScope, StoreView } from "./types";

type Props = EcommerceScope & { businessName: string; ownerControls: boolean };

export default function EcommerceTab({ businessName, ownerControls, ...authority }: Props) {
  const { t } = useTranslation("business");
  const scope: EcommerceScope = ownerControls ? authority : { ...authority, delegated: true };
  const { query, canRead } = useEcommerceStore(scope);
  const accessDenied = isEcommerceAccessError(query.error);
  const store = query.data?.store;
  const reference = ownerControls ? query.data?.reference : undefined;
  const storeScope = store ? { ...scope, storeId: store.id } : undefined;
  const busy = !canRead || query.isFetching || Boolean(reference && query.isError);

  return (
    <StorePanel variant="outlined" aria-busy={query.isFetching}>
      <Stack spacing={0.5}>
        <Typography component="h2" variant="h6">{t("business:ecommerce.store")}</Typography>
        {!accessDenied && store && <Typography sx={{ overflowWrap: "anywhere" }}>{store.displayName}</Typography>}
      </Stack>
      {query.isFetching && !query.isPending && <LinearProgress aria-label={t("business:ecommerce.loading")} />}
      {accessDenied
        ? <Alert severity="error" action={
          <Button color="inherit" size="small" disabled={!canRead || query.isFetching} onClick={() => { void query.refetch(); }}>
            {t("business:ecommerce.read_store")}
          </Button>
        }>{t("business:ecommerce.access_denied")}</Alert>
        : <QueryErrorAlert isError={query.isError} isFetching={!canRead || query.isFetching} onRetry={query.refetch} />}
      {query.isLoading && <StoreLoading />}
      {!accessDenied && reference && (
        <ReferenceStoreStatus key={scope.businessId} reference={reference} scope={storeScope} busy={busy} reload={query.refetch} />
      )}
      {!accessDenied && store && storeScope &&
        <StoreWorkspace key={store.id + (ownerControls ? ":owner" : ":staff")} scope={storeScope} store={store}
          ownerControls={ownerControls} busy={busy} privateReference={Boolean(reference)} />}
      {!accessDenied && store === null && (ownerControls
        ? <StoreSetup scope={scope} name={businessName} busy={busy} reload={query.refetch} reference={Boolean(reference)} />
        : <Alert severity="info">{t("business:ecommerce.not_configured")}</Alert>)}
    </StorePanel>
  );
}

function ReferenceStoreStatus({ reference, scope, busy, reload }: {
  reference: StoreReference;
  scope?: StoreScope;
  busy: boolean;
  reload: () => unknown;
}) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const [confirmation, setConfirmation] = useState<StoreReference>();
  const actionLabel = (active: boolean) => t(active
    ? "business:ecommerce.reference_deactivate"
    : "business:ecommerce.reference_activate");
  const saved = (result: StoreReference) => {
    if (!scope) return;
    const key = ecommerceKeys.store(scope);
    client.setQueryData<EcommerceStoreResponse>(key, previous =>
      previous?.store?.id === scope.storeId && previous.reference &&
      BigInt(previous.reference.version) <= BigInt(result.version) ? { ...previous, reference: result } : previous);
    setConfirmation(undefined);
    void client.invalidateQueries({ queryKey: key, exact: true });
  };

  return (
    <SectionPanel variant="outlined">
      <Stack spacing={1} direction={{ xs: "column", sm: "row" }} useFlexGap
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
        <Stack spacing={1} role="status" sx={{ alignItems: "flex-start" }}>
          <Chip color={reference.active ? "success" : "default"} variant="outlined"
            label={t(reference.active ? "business:ecommerce.reference_active" : "business:ecommerce.reference_inactive")} />
          <Typography variant="body2" color="text.secondary">{t("business:ecommerce.reference_purchases_disabled")}</Typography>
        </Stack>
        {scope && <CardActions>
          <Button variant="outlined" disabled={busy} onClick={() => setConfirmation(reference)}>
            {actionLabel(reference.active)}
          </Button>
        </CardActions>}
      </Stack>
      {scope && confirmation && (
        <StoreActionDialog scope={scope} disabled={busy} title={actionLabel(confirmation.active)}
          message={t(confirmation.active ? "business:ecommerce.reference_deactivate_confirm"
            : "business:ecommerce.reference_activate_confirm")}
          confirmText={actionLabel(confirmation.active)}
          successMessage={confirmation.active ? "business:ecommerce.reference_inactive" : "business:ecommerce.reference_active"}
          command={() => activateReferenceStoreCommand(scope, confirmation)}
          onSaved={saved} onClose={() => setConfirmation(undefined)} onReviewCurrent={() => { void reload(); }} />
      )}
    </SectionPanel>
  );
}

function StoreWorkspace({ scope, store, busy, ownerControls, privateReference }: {
  scope: StoreScope;
  store: StoreSummary;
  busy: boolean;
  ownerControls: boolean;
  privateReference: boolean;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [params, setParams] = useSearchParams();
  const selection = params.get("ecommerceView");
  const availableViews = privateReference ? storeViews.filter(view => view !== "domains") : storeViews;
  const requested = availableViews.find(view => view === selection);
  const isOperation = operationViews.some(view => view === requested);
  const requiresDetail = requested === "inventory" || requested === "delivery" || isOperation;
  const detail = useStoreDetail(scope, !ownerControls || !requested || requested === "overview"
    || requested === "content" || requested === "transfers" || requiresDetail);
  const authorityDenied = isEcommerceAccessError(detail.error);
  const authorizedDetail = authorityDenied ? undefined : detail.data;
  const canWriteCatalog = authorizedDetail?.capabilities.includes("catalog:write");
  const canReadCatalog = canWriteCatalog || authorizedDetail?.capabilities.includes("catalog:publish");
  const canReadInventory = authorizedDetail?.capabilities.includes("inventory:read");
  const capabilities = authorizedDetail?.capabilities ?? [];
  const views = availableViews.filter(view => {
    if (view === "orders") return capabilities.includes("orders:read");
    if (view === "reconciliation") return capabilities.some(capability => ["finance:read", "settlements:import", "settlements:resolve"].includes(capability));
    if (view === "reports") return capabilities.includes("finance:read") || capabilities.includes("finance:export");
    if (view === "privacy") return capabilities.includes("privacy:manage");
    if (view === "inventory") return canReadInventory || (ownerControls && !authorizedDetail);
    if (view === "delivery") return capabilities.includes("store:manage") || (ownerControls && !authorizedDetail);
    if (view === "transfers") return canWriteCatalog || (ownerControls && !authorizedDetail);
    if (view === "organization") return canReadCatalog || (ownerControls && !authorizedDetail);
    if (view === "publications") return canReadCatalog || ownerControls;
    return ownerControls || view === "settings";
  });
  const compact = mobile && views.length > 5;
  const view = requested && views.includes(requested) ? requested : ownerControls ? "overview" : "settings";
  const setView = (next: StoreView) => {
    setParams(previous => {
      const search = new URLSearchParams(previous);
      search.set("section", "ecommerce");
      search.set("ecommerceView", next);
      if (next !== "orders") search.delete("ecommerceOrder");
      return search;
    }, { preventScrollReset: true });
  };
  const content = useEcommerceDraft(scope, ownerControls && view === "content");
  const draft = content.data?.draft;

  if (authorityDenied || (ownerControls && isEcommerceAccessError(content.error))) {
    return <Alert severity="error" action={
      <Button color="inherit" size="small" disabled={detail.isFetching || content.isFetching}
        onClick={() => { void (authorityDenied ? detail.refetch() : content.refetch()); }}>
        {t("business:ecommerce.read_store")}
      </Button>
    }>{t("business:ecommerce.access_denied")}</Alert>;
  }
  if (requiresDetail && !authorizedDetail) {
    return detail.isError
      ? <QueryErrorAlert isError isFetching={busy || detail.isFetching} onRetry={detail.refetch} />
      : <StoreLoading />;
  }
  if (ownerControls && (draft === null || authorizedDetail?.defaultLocale === null)) {
    return <StoreSetup scope={scope} name={store.displayName} busy={busy || content.isFetching || detail.isFetching} reference={privateReference}
      reload={async () => { await Promise.all([content.refetch(), detail.refetch()]); }} />;
  }

  return (
    <>
      <StoreViews id={id} selected={view} views={views} onSelect={setView} disabled={busy || content.isFetching} />
      {(isOperation || requested === "delivery") && authorizedDetail && detail.isError &&
        <QueryErrorAlert isError isFetching={detail.isFetching} onRetry={detail.refetch} />}
      {(isOperation || requested === "delivery") && view !== requested &&
        <Alert severity="info">{t("business:ecommerce.access_denied")}</Alert>}
      {views.map(panel => (
        <div key={panel} role={compact ? "region" : "tabpanel"} id={id + "-" + panel + "-panel"}
          aria-labelledby={compact ? undefined : id + "-" + panel}
          aria-label={compact ? t(`business:ecommerce.${panel}`) : undefined}
          hidden={view !== panel}>
          {view === panel && panel === "overview" && <>
            <QueryErrorAlert isError={detail.isError} isFetching={busy || detail.isFetching} onRetry={detail.refetch} />
            {detail.isLoading && <StoreLoading />}
            {authorizedDetail && <StoreOverview scope={scope} store={authorizedDetail} busy={busy || detail.isFetching} privateReference={privateReference}
              onSelect={next => {
                setView(next);
                requestAnimationFrame(() => (document.getElementById(id + "-" + next) ?? document.getElementById(id + "-view"))?.focus());
              }} />}
          </>}
          {panel === "content" && <>
            <QueryErrorAlert isError={content.isError} isFetching={busy || content.isFetching} onRetry={content.refetch} />
            {content.isLoading && <StoreLoading />}
            {draft && (
              <DraftEditor scope={scope} draft={draft} store={authorizedDetail} visible={view === panel}
                refreshing={busy || content.isFetching || detail.isFetching}
                showContent={() => setView("content")}
                readCurrent={async () => {
                  const result = await content.refetch();
                  return result.isError ? null : result.data?.draft ?? null;
                }} />
            )}
          </>}
          {view === panel && panel === "categories" && <CategoriesView scope={scope} />}
          {view === panel && panel !== "overview" && panel !== "content" && panel !== "categories" &&
            <StoreAdministrationEntry view={panel} scope={scope} privateReference={privateReference}
              capabilities={capabilities} timeZone={authorizedDetail?.timeZone} store={authorizedDetail}
              busy={busy || ((isOperation || panel === "delivery") && (detail.isFetching || detail.isError))
                || (panel === "transfers" && (!canWriteCatalog || detail.isFetching))} />}
        </div>
      ))}
    </>
  );
}

function StoreSetup({ scope, name, busy, reload, reference }: {
  scope: EcommerceScope; name: string; busy: boolean; reload: () => unknown; reference: boolean;
}) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const saved = ({ store, draft, reference: selection }: ReturnType<ReturnType<typeof createStoreCommand>["parse"]>) => {
    const target = { ...scope, storeId: store.id };
    const key = ecommerceKeys.draft(target);
    client.setQueryData<{ draft: EcommerceDraft | null }>(key, previous =>
      previous?.draft && BigInt(previous.draft.version) > BigInt(draft.version) ? previous : { draft });
    const storeKey = ecommerceKeys.store(scope);
    if (!selection) {
      client.setQueryData<EcommerceStoreResponse>(storeKey, previous => ({ ...previous, store }));
    }
    void client.invalidateQueries({ queryKey: ecommerceKeys.detail(target), exact: true });
    void client.invalidateQueries({ queryKey: key, exact: true, refetchType: "none" });
    // A creation receipt can predate a later deactivation.
    void client.invalidateQueries({ queryKey: storeKey, exact: true, refetchType: selection ? "active" : "none" });
    setOpen(false);
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">{t("business:ecommerce.not_configured")}</Typography>
      <Button variant="contained" sx={{ alignSelf: { sm: "flex-start" } }} disabled={busy} onClick={() => setOpen(true)}>
        {t(reference ? "business:ecommerce.reference_activate" : "business:ecommerce.configure")}
      </Button>
      {open && (
        <ConfigureStoreDialog scope={scope} name={name} reference={reference} onClose={() => setOpen(false)} onSaved={saved}
          onReload={() => { setOpen(false); void reload(); }} />
      )}
    </Stack>
  );
}
