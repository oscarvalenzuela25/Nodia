import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, LinearProgress, Stack, Typography } from "@mui/material";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Skeleton } from "boneyard-js/react";
import { useBlocker } from "react-router";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import PriceUpdatePreview from "../../components/PriceUpdatePreview";
import { previewPriceUpdate, priceUpdateRule } from "../../infrastructure/priceUpdate";
import { usePagedProviderOptions } from "../../infrastructure/usePagedOptions";
import { useInvoiceMatchProduct } from "../BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoiceProductMatch/infrastructure/useServices";
import {
  productFormDefaults,
  productFormSchema,
  type ProductFormInput,
  type ProductFormValues,
} from "../BusinessDetail/components/ProductsTab/components/ProductModal/productFormSchema";
import { ProductGallery } from "./ProductGallery";
import { ProductGalleryEditor } from "./ProductGalleryEditor";
import { ProductDetailFields } from "./ProductDetailFields";
import { ProductDetailPanels } from "./ProductDetailPanels";
import { ProductDetailRecovery } from "./ProductDetailRecovery";
import type { ProductDetailSaveInput, useProductDetailSave } from "./infrastructure/detailSave";
import {
  buildProductFieldChanges, editableFields, galleryOrderMatches, previewProductFields, productDraftIsDirty, rebaseGallery,
} from "./infrastructure/productDetailDraft";
import { productGalleryLimit, type ProductDetailData } from "./infrastructure/services";
import type { ProductDetailScope } from "./infrastructure/useServices";
import { useProductGalleryDraft } from "./infrastructure/useProductGalleryDraft";
import { DraftActions, Header, SummaryGrid } from "./styles";

type SaveFlow = ReturnType<typeof useProductDetailSave>;
type Confirm =
  | { kind: "remove"; imageId: string; name: string }
  | { kind: "cancel" }
  | { kind: "activity"; command: ProductDetailSaveInput; active: boolean };

export function ProductDetailEditor({ data, scope, busy, save, onReload, onExit }: {
  data: ProductDetailData;
  scope: ProductDetailScope;
  busy: boolean;
  save: SaveFlow;
  onReload: () => Promise<ProductDetailData | null>;
  onExit: () => void;
}) {
  const { t } = useTranslation(["business", "core", "product"]);
  const [baseline, setBaseline] = useState(data);
  const [provider, setProvider] = useState(data.provider);
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirm | null>(null);
  const [latest, setLatest] = useState<ProductDetailData | null>(null);
  const [reviewedPrice, setReviewedPrice] = useState<string | null>(null);
  const galleryRoot = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const gallery = useProductGalleryDraft(baseline.images, data.images);
  const form = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productFormSchema), mode: "onTouched", defaultValues: productFormDefaults(data.product),
  });
  const values = { ...productFormDefaults(baseline.product), ...useWatch({ control: form.control }) };
  const validValues = productFormSchema.safeParse(values);
  const changes = validValues.success ? buildProductFieldChanges(baseline.product, values, validValues.data) : {};
  const galleryChanged = !galleryOrderMatches(gallery.draft, baseline.images);
  const dirty = galleryChanged || productDraftIsDirty(baseline.product, values);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  const blocked = blocker.state === "blocked";
  const waiting = save.pendingRecovery || save.issue === "uncertain";
  const controlsDisabled = busy || save.isPending || waiting;
  const suppliers = usePagedProviderOptions(scope.businessId, true, { actorScope: [scope.actorId, scope.sessionVersion] });
  const effectiveDraft = previewProductFields(baseline.product, changes);
  const rule = priceUpdateRule(baseline.product.price_update_rule);
  const related = rule?.fields.filter(field => Object.hasOwn(changes, field)) ?? [];
  const { selected: priceTarget, canInteract, scopeKey } = useInvoiceMatchProduct(
    scope.businessId, related.length ? rule?.target_product_id ?? null : null,
  );
  const divisor = baseline.product.price_update_divisor;
  const priceEffects = previewPriceUpdate(effectiveDraft, divisor, related);
  const targetVersion = priceTarget.data?.version;
  const reviewKey = related.length > 0 && canInteract && priceTarget.data?.is_active && targetVersion
    && !priceTarget.isFetching && !priceTarget.isError && priceEffects.every(item => item.amount !== null)
    ? JSON.stringify([scopeKey, baseline.product.version, priceTarget.data.id, targetVersion, divisor, priceEffects]) : null;
  const priceReviewed = related.length === 0 || (reviewKey !== null && reviewKey === reviewedPrice);
  const hasConflict = save.issue === "conflict" || data.product.version !== baseline.product.version
    || data.product.publication_version !== baseline.product.publication_version;
  const rebasedGallery = latest && rebaseGallery(gallery.draft, baseline.images, latest.images);
  const exceedsLimit = Boolean(rebasedGallery && rebasedGallery.length > productGalleryLimit);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => { heading.current?.focus(); }, [preview]);

  const refreshMedia = async () => Boolean(await onReload());
  const beginPreview = form.handleSubmit(() => setPreview(true));
  const closeConfirmation = () => {
    setConfirmation(null);
    if (blocker.state === "blocked") blocker.reset();
  };
  const discard = () => {
    if (save.isPending) return;
    save.discardDraft();
    if (blocker.state === "blocked") blocker.proceed();
    onExit();
  };
  const finish = () => {
    if (blocker.state === "blocked") blocker.reset();
    onExit();
  };
  const commit = async (command: ProductDetailSaveInput) => {
    try {
      await save.save(command);
      finish();
    } catch {
      // Keep the draft and its confirmation open. Save reports the failure.
    }
  };
  const submit = form.handleSubmit(async (fields) => {
    if (!dirty || controlsDisabled || !priceReviewed || hasConflict) return;
    const intended = buildProductFieldChanges(baseline.product, form.getValues(), fields);
    const command = {
      expected_version: baseline.product.version,
      ...(Object.hasOwn(intended, "is_publish") && { expected_publication_version: baseline.product.publication_version }),
      changes: { ...intended, ...(related.length && targetVersion ? { price_update_target_expected_version: targetVersion } : {}) },
      ...(galleryChanged && {
        imageEntries: gallery.draft.map(image => "id" in image ? { id: image.id } : { localId: image.localId, file: image.file }),
      }),
    };
    if (intended.is_active !== undefined) setConfirmation({ kind: "activity", command, active: intended.is_active });
    else await commit(command);
  });
  const compare = async () => {
    const [current] = await Promise.all([onReload(), related.length ? priceTarget.refetch() : undefined]);
    if (current) setLatest(current);
  };
  const applyReview = () => {
    if (!latest || !rebasedGallery || exceedsLimit) return;
    const previous = productFormDefaults(baseline.product);
    const current = productFormDefaults(latest.product);
    const changed = (field: typeof editableFields[number]) =>
      validValues.success ? Object.hasOwn(changes, field) : values[field] !== previous[field];
    const transfer = <Field extends typeof editableFields[number]>(field: Field) => {
      if (changed(field)) current[field] = values[field];
    };
    editableFields.forEach(transfer);
    if (!changed("provider_id")) setProvider(latest.provider);
    if (!changed("measurement_unit") && changed("stock") && current.measurement_unit !== previous.measurement_unit) {
      current.stock = "";
    }
    form.reset(current);
    gallery.setDraft(rebasedGallery);
    setBaseline(latest);
    setLatest(null);
    setReviewedPrice(null);
    save.resetIssue();
  };

  const leave = blocked || confirmation?.kind === "cancel";
  const remove = !leave && confirmation?.kind === "remove" ? confirmation : null;
  const activity = !leave && confirmation?.kind === "activity" ? confirmation : null;
  const confirmRemoval = () => {
    if (!remove) return;
    gallery.remove(remove.imageId);
    setConfirmation(null);
    requestAnimationFrame(() => {
      const selector = gallery.draft.length === 1 ? "[data-gallery-add]" : "button[aria-pressed='true']";
      galleryRoot.current?.querySelector<HTMLElement>(selector)?.focus();
    });
  };

  const review = related.length > 0 && <Stack spacing={1}>
    <QueryErrorAlert isError={priceTarget.isError} isFetching={priceTarget.isFetching} onRetry={() => priceTarget.refetch()} />
    {priceTarget.data?.is_active === false && <Alert severity="error">{t("product:price_update_target_invalid")}</Alert>}
    <Skeleton loading={priceTarget.isLoading} fallback={<Box sx={{ minHeight: 120 }} />}>
      {priceTarget.data && <PriceUpdatePreview source={effectiveDraft} target={priceTarget.data} divisor={divisor} fields={related} showTarget />}
    </Skeleton>
    <FormControlLabel label={t("business:price_update.review_confirmation")} control={<Checkbox
      checked={priceReviewed} disabled={controlsDisabled || reviewKey === null}
      onChange={(_, checked) => setReviewedPrice(checked ? reviewKey : null)}
    />} />
  </Stack>;

  return <Stack component="form" noValidate onSubmit={submit} spacing={3} useFlexGap sx={{ minWidth: 0, position: "relative" }}>
    {save.isPending && <LinearProgress aria-label={t("product:detail.saving")} sx={{ position: "absolute", insetInline: 0, top: -12 }} />}
    <Header>
      <Box sx={{ minWidth: 0 }}>
        <Typography ref={heading} tabIndex={-1} component="h1" variant="h4" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>
          {t(preview ? "product:detail.preview_title" : "product:detail.edit")}
        </Typography>
        <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{effectiveDraft.name}</Typography>
      </Box>
      <DraftActions>
        <Button type="button" variant="text" disabled={save.isPending} onClick={() => dirty ? setConfirmation({ kind: "cancel" }) : discard()}>
          {t("core:cancel")}
        </Button>
        <Button type="button" variant="outlined" startIcon={<VisibilityOutlined />} disabled={controlsDisabled}
          onClick={() => preview ? setPreview(false) : void beginPreview()}
        >{t(preview ? "product:detail.preview_back" : "product:detail.preview")}</Button>
        <Button type="submit" variant="contained" startIcon={<SaveOutlined />}
          disabled={controlsDisabled || !dirty || !priceReviewed || hasConflict}
        >{t("product:detail.save_changes")}</Button>
      </DraftActions>
    </Header>

    {waiting && <ProductDetailRecovery save={save} busy={busy || save.isPending} onCommitted={finish} />}
    {save.issue === "error" && <Alert severity="error">{t("product:detail.save_failed")}</Alert>}
    {preview && !priceReviewed && <Alert severity="info">{t("product:detail.preview_price_review")}</Alert>}
    {hasConflict && !waiting && <Alert severity="warning">
      {t("product:detail.review_conflict")}
      <DraftActions>
        {!latest && <Button type="button" disabled={busy} onClick={() => void compare()}>{t("product:detail.review_latest")}</Button>}
        {latest && <Button type="button" disabled={busy || exceedsLimit} onClick={applyReview}>{t("product:detail.review_apply")}</Button>}
      </DraftActions>
      {latest && <Stack spacing={1} sx={{ mt: 1 }}>
        <Typography variant="body2">{t("product:detail.review_summary", { name: latest.product.name, count: latest.images.length })}</Typography>
        {exceedsLimit && <Typography variant="body2">{t("product:detail.review_gallery_full", { limit: productGalleryLimit })}</Typography>}
        <ProductDetailPanels data={latest} gallery={null} />
      </Stack>}
    </Alert>}

    {preview ? <ProductDetailPanels
      data={{ product: effectiveDraft, provider }}
      gallery={<ProductGallery images={gallery.images} productName={effectiveDraft.name} selectedId={gallery.selectedId}
        onSelect={gallery.setSelection} onRefresh={refreshMedia} busy={busy || save.isPending} />}
    /> : <SummaryGrid>
      <ProductGalleryEditor gallery={gallery} productName={effectiveDraft.name} onRefresh={refreshMedia} disabled={controlsDisabled}
        focusRef={galleryRoot} onRemove={(imageId, name) => setConfirmation({ kind: "remove", imageId, name })} />
      <ProductDetailFields form={form} values={values} original={baseline.product} busy={controlsDisabled}
        suppliers={suppliers} provider={provider} onProvider={setProvider} priceReview={review} />
    </SummaryGrid>}

    <ConfirmDialog open={Boolean(remove)} closeOnEscape autoFocusCancel
      title={t("product:detail.gallery_remove_title")} message={t("product:detail.gallery_remove_message", { name: remove?.name })}
      confirmText={t("product:detail.gallery_remove_confirm")} onClose={closeConfirmation} onConfirm={confirmRemoval}
    />
    <ConfirmDialog open={leave} closeOnEscape autoFocusCancel
      title={t("product:detail.discard_title")} message={t("product:detail.discard_message")}
      cancelText={t("product:detail.keep_editing")} confirmText={t("product:detail.discard_confirm")}
      confirmDisabled={save.isPending} onClose={closeConfirmation} onConfirm={discard}
    />
    <ConfirmDialog open={Boolean(activity)} closeOnEscape autoFocusCancel isLoading={save.isPending}
      title={t(activity?.active ? "business:confirm_activate_product_title" : "business:confirm_deactivate_product_title")}
      message={t(waiting ? "product:detail.save_unconfirmed"
        : activity?.active ? "business:confirm_activate_product_message" : "business:confirm_deactivate_product_message")}
      cancelText={waiting ? t("core:close") : undefined}
      confirmText={t("product:detail.save_changes")} confirmDisabled={controlsDisabled || hasConflict}
      onClose={closeConfirmation} onConfirm={() => { if (activity) return commit(activity.command); }}
    />
  </Stack>;
}
