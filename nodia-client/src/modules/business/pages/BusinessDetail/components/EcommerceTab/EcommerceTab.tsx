import { Alert, Button, LinearProgress, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { CategoriesView } from "./CategoriesView";
import { ConfigureStoreDialog } from "./ConfigureStoreDialog";
import { DraftEditor } from "./DraftEditor";
import { StoreAdministrationEntry } from "./StoreAdministrationEntry";
import { StoreOverview } from "./StoreOverview";
import { StoreLoading } from "./StoreReadFeedback";
import { StoreViews } from "./StoreViews";
import { createStoreCommand, isEcommerceAccessError } from "./infrastructure/services";
import type { EcommerceDraft, StoreSummary } from "./infrastructure/services";
import { useStoreDetail } from "./infrastructure/useAdminServices";
import { ecommerceKeys, useEcommerceDraft, useEcommerceStore } from "./infrastructure/useServices";
import { StorePanel } from "./styles";
import { storeViews } from "./types";
import type { EcommerceScope, StoreScope, StoreView } from "./types";

type Props = EcommerceScope & { businessName: string; ownerControls: boolean };

export default function EcommerceTab({ businessName, ownerControls, ...authority }: Props) {
  const { t } = useTranslation("business");
  const scope: EcommerceScope = ownerControls ? authority : { ...authority, delegated: true };
  const { query, canRead } = useEcommerceStore(scope);
  const accessDenied = isEcommerceAccessError(query.error);
  const store = query.data?.store;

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
      {!accessDenied && store &&
        <StoreWorkspace key={store.id + (ownerControls ? ":owner" : ":staff")} scope={{ ...scope, storeId: store.id }} store={store}
          ownerControls={ownerControls} busy={!canRead || query.isFetching} />}
      {!accessDenied && store === null && (ownerControls
        ? <StoreSetup scope={scope} name={businessName} busy={!canRead || query.isFetching} reload={query.refetch} />
        : <Alert severity="info">{t("business:ecommerce.not_configured")}</Alert>)}
    </StorePanel>
  );
}

function StoreWorkspace({ scope, store, busy, ownerControls }: {
  scope: StoreScope;
  store: StoreSummary;
  busy: boolean;
  ownerControls: boolean;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const [params, setParams] = useSearchParams();
  const selection = params.get("ecommerceView");
  const requested = storeViews.find(view => view === selection);
  const detail = useStoreDetail(scope, !ownerControls || !requested || requested === "overview"
    || requested === "content" || requested === "transfers");
  const authorityDenied = isEcommerceAccessError(detail.error);
  const authorizedDetail = authorityDenied ? undefined : detail.data;
  const canWriteCatalog = authorizedDetail?.capabilities.includes("catalog:write");
  const canReadCatalog = canWriteCatalog || authorizedDetail?.capabilities.includes("catalog:publish");
  const storeViewsForOwner = canWriteCatalog || !authorizedDetail ? storeViews : storeViews.filter(view => view !== "transfers");
  const views: readonly StoreView[] = ownerControls ? storeViewsForOwner : canWriteCatalog
    ? ["settings", "publications", "transfers"] : canReadCatalog ? ["settings", "publications"] : ["settings"];
  const view = requested && views.includes(requested) ? requested : ownerControls ? "overview" : "settings";
  const setView = (next: StoreView) => {
    setParams(previous => {
      const search = new URLSearchParams(previous);
      search.set("section", "ecommerce");
      search.set("ecommerceView", next);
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
  if (ownerControls && (draft === null || authorizedDetail?.defaultLocale === null)) {
    return <StoreSetup scope={scope} name={store.displayName} busy={busy || content.isFetching || detail.isFetching}
      reload={async () => { await Promise.all([content.refetch(), detail.refetch()]); }} />;
  }

  return (
    <>
      <StoreViews id={id} selected={view} views={views} onSelect={setView} disabled={busy || content.isFetching} />
      {views.map(panel => (
        <div key={panel} role="tabpanel" id={id + "-" + panel + "-panel"} aria-labelledby={id + "-" + panel}
          hidden={view !== panel}>
          {view === panel && panel === "overview" && <>
            <QueryErrorAlert isError={detail.isError} isFetching={busy || detail.isFetching} onRetry={detail.refetch} />
            {detail.isLoading && <StoreLoading />}
            {authorizedDetail && <StoreOverview scope={scope} store={authorizedDetail} busy={busy || detail.isFetching}
              onSelect={next => {
                setView(next);
                requestAnimationFrame(() => document.getElementById(id + "-" + next)?.focus());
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
            <StoreAdministrationEntry view={panel} scope={scope}
              busy={busy || (panel === "transfers" && (!canWriteCatalog || detail.isFetching))} />}
        </div>
      ))}
    </>
  );
}

function StoreSetup({ scope, name, busy, reload }: {
  scope: EcommerceScope; name: string; busy: boolean; reload: () => unknown;
}) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const saved = ({ store, draft }: ReturnType<ReturnType<typeof createStoreCommand>["parse"]>) => {
    const target = { ...scope, storeId: store.id };
    const key = ecommerceKeys.draft(target);
    client.setQueryData<{ draft: EcommerceDraft | null }>(key, previous =>
      previous?.draft && BigInt(previous.draft.version) > BigInt(draft.version) ? previous : { draft });
    client.setQueryData(ecommerceKeys.store(scope), { store });
    void client.invalidateQueries({ queryKey: ecommerceKeys.detail(target), exact: true });
    void client.invalidateQueries({ queryKey: key, exact: true, refetchType: "none" });
    void client.invalidateQueries({ queryKey: ecommerceKeys.store(scope), exact: true, refetchType: "none" });
    setOpen(false);
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">{t("business:ecommerce.not_configured")}</Typography>
      <Button variant="contained" sx={{ alignSelf: { sm: "flex-start" } }} disabled={busy} onClick={() => setOpen(true)}>
        {t("business:ecommerce.configure")}
      </Button>
      {open && (
        <ConfigureStoreDialog scope={scope} name={name} onClose={() => setOpen(false)} onSaved={saved}
          onReload={() => { setOpen(false); void reload(); }} />
      )}
    </Stack>
  );
}
