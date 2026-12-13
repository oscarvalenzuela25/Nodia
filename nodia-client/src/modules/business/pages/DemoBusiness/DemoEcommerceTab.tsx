import { Alert, Box, Button, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { canUseDemoMarketData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import { DemoStorageError } from "../../../../demo/demoStorage";
import {
  DemoEcommerceConflict, demoEcommerceErrorKey, mutateDemoEcommerce, readDemoEcommerce,
} from "../../infrastructure/demoEcommerce";
import type { DemoEcommerceDraft, DemoEcommerceMutation } from "../../infrastructure/demoEcommerce";
import { SectionCard } from "../BusinessDetail/styles";
import { DemoEcommerceContentEditor, DemoEcommerceProductEditor } from "./DemoEcommerceEditors";
import DemoEcommercePreview from "./DemoEcommercePreview";

export type DemoEcommerceTabProps = { businessId: string; businessName: string; onOpenProducts: () => void };

type Action = Exclude<DemoEcommerceMutation["action"], "save">;
type Dialog = { revision: string | null } & (
  | { action: Action }
  | { action: "edit-content"; draft: DemoEcommerceDraft }
  | { action: "edit-product"; draft: DemoEcommerceDraft; product: { id: string; name: string } }
);
const actionLabels: Record<Action, string> = {
  activate: "ecommerce.reference_activate",
  deactivate: "ecommerce.reference_deactivate",
  publish: "demo_ecommerce.publish",
  withdraw: "demo_ecommerce.withdraw",
};
const actionButton = { minHeight: 44 };
const actionRow = { flexWrap: "wrap", gap: 1, "& > button": { width: { xs: "100%", sm: "auto" } } };

export default function DemoEcommerceTab({ businessId, businessName, onOpenProducts }: DemoEcommerceTabProps) {
  const { t, i18n } = useTranslation("business");
  const client = useQueryClient();
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>();
  const [preview, setPreview] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function describeError(error: unknown) {
    const key = demoEcommerceErrorKey(error) ?? demoStorageErrorKey(error);
    return key && t(key, error instanceof DemoEcommerceConflict ? { name: error.activeName } : {});
  }

  const query = useQuery({
    queryKey: ["demo", "business", "ecommerce", "detail", businessId],
    queryFn: ({ signal }) => readDemoEcommerce(businessId, signal),
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const write = useMutation({
    mutationFn: ({ command, scope }: { command: DemoEcommerceMutation; scope: AbortController }) =>
      mutateDemoEcommerce(command, scope.signal),
    networkMode: "always",
    onSuccess: async (_, { command, scope }) => {
      await notifyDemoChange(client);
      if (!scope.signal.aborted && canUseDemoMarketData()) {
        sileo.success({ title: t(`demo_ecommerce.feedback.${command.action}`) });
      }
    },
    onError: (error, { scope }) => {
      if (scope.signal.aborted || !canUseDemoMarketData()) return;
      const title = describeError(error);
      if (title) sileo.error({ title });
      if (error instanceof DemoStorageError && error.code === "conflict") void query.refetch();
    },
    onSettled: () => { pending.current = null; },
  });

  const busy = query.isFetching || write.isPending;
  const disabled = busy || query.isError;
  const data = query.data;
  const revision = data?.revision ?? null;
  const stale = Boolean(dialog && dialog.revision !== revision);
  const error = (write.isError && describeError(write.error)) || (stale && !write.isPending && t("demo_ecommerce.errors.stale")) || undefined;
  const locale = i18n.language.startsWith("en") ? "en" : "es";
  const draft: DemoEcommerceDraft = data?.store?.draft ?? { name: businessName, description: "", locale, products: {} };
  const product = data?.products.find(item => item.id === selectedProduct);
  const active = data?.active?.businessId === businessId;
  const published = Boolean(data?.store?.publishedRevision);
  const selection = !active ? data?.active : null;
  const visibility = active ? (published ? "live" : "maintenance") : (published ? "saved_publication" : "activation_required");

  const commit = (command: DemoEcommerceMutation) => {
    if (disabled || stale || pending.current) return;
    const scope = new AbortController();
    pending.current = scope;
    write.mutate({ command, scope }, { onSuccess: () => setDialog(undefined) });
  };
  const close = () => { if (!write.isPending) setDialog(undefined); };
  const open = (next: Dialog) => { write.reset(); setDialog(next); };
  const confirm = (action: Action) => commit(action === "activate"
    ? { businessId, expectedRevision: revision, action, locale }
    : { businessId, expectedRevision: revision, action });
  const saveDraft = (next: DemoEcommerceDraft) => commit({ action: "save", businessId, expectedRevision: revision, draft: next });
  const editor = { saving: write.isPending, disabled, submitBlocked: stale, onClose: close, error };
  const mainAction = active ? "publish" : "activate";
  const loadError = query.isError ? describeError(query.error) : undefined;

  return <Stack spacing={3} aria-busy={busy}>
    {busy && data && <LinearProgress aria-label={t("demo_ecommerce.loading")} sx={{ height: 2 }} />}
    {loadError && <Alert severity="error"
      action={<Button variant="outlined" color="inherit" disabled={busy} onClick={() => { void query.refetch(); }}>
        {t("core:retry")}
      </Button>}>{loadError}</Alert>}
    <Skeleton loading={query.isLoading} name="demo-ecommerce-overview">
      {query.isLoading && <SectionCard sx={{ height: 180 }} />}
    </Skeleton>
    {data && <>
      <SectionCard as="section">
        <Stack spacing={2}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
            <StorefrontOutlined color="primary" />
            <Typography component="h2" variant="h6">{t("demo_ecommerce.storefront_title")}</Typography>
          </Stack>
          <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
            <Chip size="small" color={active ? "success" : "default"}
              label={t(active ? "ecommerce.reference_active" : "ecommerce.reference_inactive")} />
            <Chip size="small" variant="outlined" label={t(published ? "demo_ecommerce.published" : "demo_ecommerce.unpublished")} />
            <Chip size="small" variant="outlined" label={t("ecommerce.reference_purchases_disabled")} />
          </Stack>
          <Typography color="text.secondary">{t("demo_ecommerce." + visibility)}</Typography>
          {selection && <Alert severity="info">{t("demo_ecommerce.errors.active_conflict", { name: selection.name })}</Alert>}
          <Stack direction={{ xs: "column", sm: "row" }} sx={actionRow}>
            <Button variant="contained" sx={actionButton} disabled={disabled}
              onClick={() => open({ action: mainAction, revision })}>{t(actionLabels[mainAction])}</Button>
            <Button variant="outlined" sx={actionButton} disabled={disabled} onClick={() => setPreview(true)}>
              {t("demo_ecommerce.view_storefront")}
            </Button>
            {active && <Button variant="outlined" sx={actionButton} disabled={disabled}
              onClick={() => open({ action: "deactivate", revision })}>{t(actionLabels.deactivate)}</Button>}
            {published && <Button variant="outlined" sx={actionButton} disabled={disabled}
              onClick={() => open({ action: "withdraw", revision })}>{t(actionLabels.withdraw)}</Button>}
          </Stack>
        </Stack>
      </SectionCard>
      <SectionCard as="section">
        <Stack spacing={2}>
          <Typography component="h2" variant="h6">{t("demo_ecommerce.draft_title")}</Typography>
          <Typography component="h3" variant="subtitle1">{draft.name}</Typography>
          {draft.description && <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>{draft.description}</Typography>}
          <Button variant="outlined" sx={{ ...actionButton, alignSelf: { xs: "stretch", sm: "flex-start" } }} disabled={disabled}
            onClick={() => open({ action: "edit-content", draft, revision })}>{t("demo_ecommerce.edit_content")}</Button>
        </Stack>
      </SectionCard>
      <SectionCard as="section">
        <Stack spacing={2}>
          <Typography component="h2" variant="h6">{t("demo_ecommerce.catalog_title")}</Typography>
          <Typography color="text.secondary">{t(data.products.length ? "demo_ecommerce.catalog_help" : "demo_ecommerce.catalog_empty")}</Typography>
          {data.products.length > 0 ? <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 2, alignItems: { sm: "flex-end" } }}>
            <Box sx={{ minWidth: 0, flex: 1, maxWidth: { sm: 440 } }}>
              <SelectSingleInput label={t("demo_ecommerce.select_product")} value={product?.id ?? null}
                options={data.products.map(({ id, name }) => ({ value: id, label: name }))} onChange={setSelectedProduct} disabled={disabled} />
            </Box>
            <Button variant="outlined" sx={actionButton} disabled={disabled || !product}
              onClick={() => { if (product) open({ action: "edit-product", draft, product, revision }); }}>
              {t("demo_ecommerce.edit_product")}
            </Button>
          </Stack> : <Button variant="outlined" sx={{ ...actionButton, alignSelf: { xs: "stretch", sm: "flex-start" } }}
            onClick={onOpenProducts} disabled={disabled}>{t("demo_ecommerce.go_to_products")}</Button>}
        </Stack>
      </SectionCard>
    </>}
    {dialog?.action === "edit-content" && <DemoEcommerceContentEditor {...editor} initial={dialog.draft}
      onSave={values => saveDraft({ ...dialog.draft, ...values })} />}
    {dialog?.action === "edit-product" && <DemoEcommerceProductEditor {...editor} productName={dialog.product.name}
      initial={dialog.draft.products[dialog.product.id]}
      onSave={value => saveDraft({ ...dialog.draft, products: { ...dialog.draft.products, [dialog.product.id]: value } })} />}
    {dialog && dialog.action !== "edit-content" && dialog.action !== "edit-product" && (
      <ConfirmDialog open title={t(actionLabels[dialog.action])} confirmText={t(actionLabels[dialog.action])}
        message={t(`demo_ecommerce.confirm.${dialog.action}`)} onClose={close} onConfirm={() => confirm(dialog.action)}
        isLoading={write.isPending} confirmDisabled={disabled || stale} autoFocusCancel closeOnEscape>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </ConfirmDialog>
    )}
    {preview && <DemoEcommercePreview onClose={() => setPreview(false)} />}
  </Stack>;
}
