import { Alert, Button, LinearProgress, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { CategoriesView } from "./CategoriesView";
import { ConfigureStoreDialog } from "./ConfigureStoreDialog";
import { DraftEditor } from "./DraftEditor";
import { StoreAdministrationEntry } from "./StoreAdministrationEntry";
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
  const [selection, setView] = useState<StoreView>("content");
  const delegatedStore = useStoreDetail(scope, !ownerControls);
  const canReadCatalog = !isEcommerceAccessError(delegatedStore.error)
    && delegatedStore.data?.capabilities.some(capability => capability === "catalog:write" || capability === "catalog:publish");
  const views: readonly StoreView[] = ownerControls ? storeViews : canReadCatalog ? ["settings", "publications"] : ["settings"];
  const view = views.includes(selection) ? selection : "settings";
  const content = useEcommerceDraft(scope, ownerControls && view === "content");
  const draft = content.data?.draft;

  if (ownerControls && isEcommerceAccessError(content.error)) {
    return <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>;
  }
  if (ownerControls && draft === null) {
    return <StoreSetup scope={scope} name={store.displayName} busy={busy || content.isFetching} reload={content.refetch} />;
  }

  return (
    <>
      <StoreViews id={id} selected={view} views={views} onSelect={setView} disabled={busy || content.isFetching} />
      {views.map(panel => (
        <div key={panel} role="tabpanel" id={id + "-" + panel + "-panel"} aria-labelledby={id + "-" + panel}
          hidden={view !== panel}>
          {panel === "content" && <>
            <QueryErrorAlert isError={content.isError} isFetching={busy || content.isFetching} onRetry={content.refetch} />
            {content.isLoading && <StoreLoading />}
            {draft && (
              <DraftEditor scope={scope} draft={draft} refreshing={busy || content.isFetching}
                showContent={() => setView("content")}
                readCurrent={async () => {
                  const result = await content.refetch();
                  return result.isError ? null : result.data?.draft ?? null;
                }} />
            )}
          </>}
          {view === panel && panel === "categories" && <CategoriesView scope={scope} />}
          {view === panel && panel !== "content" && panel !== "categories" &&
            <StoreAdministrationEntry view={panel} scope={scope} busy={busy} />}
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
