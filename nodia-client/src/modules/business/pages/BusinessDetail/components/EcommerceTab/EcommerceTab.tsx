import { Alert, Button, LinearProgress, Skeleton as Placeholder, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { CategoriesView } from "./CategoriesView";
import { ConfigureStoreDialog } from "./ConfigureStoreDialog";
import { DraftEditor } from "./DraftEditor";
import { StoreViews, type StoreView } from "./StoreViews";
import { createStoreCommand, isEcommerceAccessError } from "./infrastructure/services";
import type { EcommerceDraft, StoreSummary } from "./infrastructure/services";
import { ecommerceKeys, useEcommerceDraft, useEcommerceStore } from "./infrastructure/useServices";
import { StorePanel } from "./styles";
import type { EcommerceScope, StoreScope } from "./types";

type Props = EcommerceScope & { businessName: string };

export default function EcommerceTab({ businessName, ...scope }: Props) {
  const { t } = useTranslation("business");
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
        ? <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>
        : <QueryErrorAlert isError={query.isError} isFetching={!canRead || query.isFetching} onRetry={query.refetch} />}
      {query.isLoading && <ContentPlaceholder />}
      {!accessDenied && store &&
        <StoreWorkspace key={store.id} scope={{ ...scope, storeId: store.id }} store={store} busy={!canRead || query.isFetching} />}
      {!accessDenied && store === null &&
        <StoreSetup scope={scope} name={businessName} busy={!canRead || query.isFetching} reload={query.refetch} />}
    </StorePanel>
  );
}

function StoreWorkspace({ scope, store, busy }: { scope: StoreScope; store: StoreSummary; busy: boolean }) {
  const { t } = useTranslation("business");
  const id = useId();
  const [view, setView] = useState<StoreView>("content");
  const content = useEcommerceDraft(scope, view === "content");
  const denied = isEcommerceAccessError(content.error);
  const draft = content.data?.draft;

  if (denied) return <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>;

  return (
    <>
      <QueryErrorAlert isError={content.isError} isFetching={busy || content.isFetching} onRetry={content.refetch} />
      {content.isLoading && <ContentPlaceholder />}
      {draft === null && <StoreSetup scope={scope} name={store.displayName} busy={busy || content.isFetching}
        reload={content.refetch} />}
      {draft && (
        <>
          <StoreViews id={id} selected={view} onSelect={setView} disabled={busy || content.isFetching} />
          <div role="tabpanel" id={id + "-content-panel"} aria-labelledby={id + "-content"} hidden={view !== "content"}>
            <DraftEditor
              scope={scope}
              draft={draft}
              refreshing={busy || content.isFetching}
              showContent={() => setView("content")}
              readCurrent={async () => {
                const result = await content.refetch();
                return result.isError ? null : result.data?.draft ?? null;
              }}
            />
          </div>
          {view === "categories" && (
            <div role="tabpanel" id={id + "-categories-panel"} aria-labelledby={id + "-categories"}>
              <CategoriesView scope={scope} />
            </div>
          )}
        </>
      )}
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

function ContentPlaceholder() {
  return (
    <Skeleton loading fallback={<Placeholder variant="rounded" height={72} />}>
      <Stack sx={{ minHeight: 72 }} />
    </Skeleton>
  );
}
