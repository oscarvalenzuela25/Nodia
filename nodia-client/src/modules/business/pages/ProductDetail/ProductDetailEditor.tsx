import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { formatClp } from "../../infrastructure/salesPolicies";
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
  buildProductFieldChanges, editableFields, galleryOrderMatches, previewProductFields, productDraftIsDirty, rebaseGallery, type DetailField,
} from "./infrastructure/productDetailDraft";
import { productGalleryLimit, type ProductDetailData } from "./infrastructure/services";
import type { ProductDetailScope } from "./infrastructure/useServices";
import { useProductGalleryDraft } from "./infrastructure/useProductGalleryDraft";
import { DetailEditorForm, EditorActions, EditorHeader, EditorLayout, EditorNotice, EditorTitle, ReviewHeading, ReviewList, ReviewRow } from "./editorStyles";

type SaveFlow = ReturnType<typeof useProductDetailSave>;
type Confirm =
  | { kind: "remove"; imageId: string; name: string }
  | { kind: "cancel" }
  | { kind: "activity"; command: ProductDetailSaveInput; active: boolean };

type FocusRequest = { target: "commit" | "compare" | "rebase" | "recovery"; origin: Element | null };

const fieldLabels: Record<DetailField, string> = {
  name: "business:product_name", alias: "business:product_alias", code: "business:product_invoice_code",
  barcode: "business:pos.barcode", measurement_unit: "product:measurement_unit", provider_id: "business:product_provider",
  cost_price: "business:product_cost_price", cost_price_tax: "business:product_cost_tax", sale_price: "business:product_sale_price",
  offer_price: "business:pos.alternate_price", is_offer_enabled: "business:pos.use_alternate",
  track_stock: "business:stock_tracking.track", allow_zero_stock_sales: "business:stock_tracking.allow_zero_sales",
  stock: "business:product_stock", is_active: "product:detail.pos_activity", is_publish: "business:publication.label",
};

export function ProductDetailEditor({ data, scope, busy, save, onReload, onExit }: {
  data: ProductDetailData;
  scope: ProductDetailScope;
  busy: boolean;
  save: SaveFlow;
  onReload: () => Promise<ProductDetailData | null>;
  onExit: () => void;
}) {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const [baseline, setBaseline] = useState(data);
  const [provider, setProvider] = useState(data.provider);
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirm | null>(null);
  const [latest, setLatest] = useState<ProductDetailData | null>(null);
  const [reviewedPrice, setReviewedPrice] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const handledFocus = useRef<FocusRequest | null>(null);
  const galleryRoot = useRef<HTMLDivElement>(null);
  const removedImage = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const checkReceipt = useRef<HTMLButtonElement>(null);
  const compareButton = useRef<HTMLButtonElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const priceReview = useRef<HTMLInputElement>(null);
  const gallery = useProductGalleryDraft(baseline.images, data.images);
  const form = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productFormSchema), mode: "onTouched", defaultValues: productFormDefaults(data.product),
  });
  const baselineValues = productFormDefaults(baseline.product);
  const values = { ...baselineValues, ...useWatch({ control: form.control }) };
  const validValues = productFormSchema.safeParse(values);
  const changes = validValues.success ? buildProductFieldChanges(baseline.product, values, validValues.data) : {};
  const galleryChanged = !galleryOrderMatches(gallery.draft, baseline.images);
  const dirty = galleryChanged || productDraftIsDirty(baseline.product, values);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  const blocked = blocker.state === "blocked";
  const waiting = save.pendingRecovery || save.issue === "uncertain";
  const controlsDisabled = busy || save.isPending || waiting || checking;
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
  const leave = blocked || confirmation?.kind === "cancel";
  const remove = !leave && confirmation?.kind === "remove" ? confirmation : null;
  const activity = !leave && confirmation?.kind === "activity" ? confirmation : null;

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

  useLayoutEffect(() => {
    if (!focusRequest || focusRequest === handledFocus.current || busy || save.isPending || checking) return;
    if (focusRequest.target === "recovery" && waiting) {
      handledFocus.current = focusRequest;
      return;
    }
    const { activeElement, body } = document;
    const isFallback = activeElement === body || activeElement?.matches('[role="dialog"], .MuiDialog-container');
    if (!isFallback && activeElement !== focusRequest.origin && activeElement !== heading.current) return;

    let target: HTMLElement | null = saveButton.current;
    if (focusRequest.target === "compare") target = latest ? reviewHeading.current : compareButton.current;
    if (focusRequest.target === "recovery" && hasConflict) target = compareButton.current;
    if (focusRequest.target === "commit") {
      if (waiting) target = checkReceipt.current;
      else if (hasConflict) target = compareButton.current;
      else if (activity && focusRequest.origin instanceof HTMLElement) target = focusRequest.origin;
    }
    if (focusRequest.target === "rebase" && saveButton.current?.disabled) {
      if (priceTarget.isFetching) return;
      target = priceReview.current;
    }
    handledFocus.current = focusRequest;
    (target && !target.matches(":disabled") ? target : heading.current)?.focus();
  }, [activity, busy, checking, focusRequest, hasConflict, latest, priceTarget.isFetching, save.isPending, waiting]);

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
    const origin = document.activeElement;
    try {
      await save.save(command);
      finish();
    } catch {
      setFocusRequest({ target: "commit", origin });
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
    if (controlsDisabled) return;
    const origin = document.activeElement;
    if (activity) setConfirmation(null);
    setChecking(true);
    try {
      const [current] = await Promise.all([onReload(), related.length ? priceTarget.refetch() : undefined]);
      if (current) setLatest(current);
    } catch {
      // The detail and related price queries expose retryable errors.
    } finally {
      setChecking(false);
      setFocusRequest({ target: "compare", origin });
    }
  };
  const changed = (field: DetailField) =>
    validValues.success ? Object.hasOwn(changes, field) : values[field] !== baselineValues[field];

  const applyReview = () => {
    if (!latest || !rebasedGallery || exceedsLimit) return;
    const origin = document.activeElement;
    const current = productFormDefaults(latest.product);
    const transfer = <Field extends typeof editableFields[number]>(field: Field) => {
      if (changed(field)) current[field] = values[field];
    };
    editableFields.forEach(transfer);
    if (!changed("provider_id")) setProvider(latest.provider);
    if (!changed("measurement_unit") && changed("stock") && current.measurement_unit !== baselineValues.measurement_unit) {
      current.stock = "";
    }
    form.reset(current);
    gallery.setDraft(rebasedGallery);
    setBaseline(latest);
    setLatest(null);
    setReviewedPrice(null);
    save.resetIssue();
    setFocusRequest({ target: "rebase", origin });
  };

  const confirmRemoval = () => {
    if (!remove) return;
    removedImage.current = true;
    gallery.remove(remove.imageId);
    setConfirmation(null);
  };
  const focusGalleryAfterRemoval = () => {
    if (!removedImage.current) return;
    removedImage.current = false;
    const root = galleryRoot.current;
    const control = root?.querySelector<HTMLElement>("button[aria-pressed='true']") ?? root?.querySelector<HTMLElement>("[data-gallery-add]");
    control?.focus();
  };

  const reviewValue = (field: DetailField, value: ProductFormInput[DetailField], supplier: typeof provider) => {
    if (value === null || value === undefined || value === "") return t("business:pos.value_not_set");
    if (field === "provider_id") return supplier?.name ?? value;
    if (field === "measurement_unit") return t(`product:units.${value}`);
    if (typeof value === "boolean") return t(value ? "business:pos.yes" : "business:pos.no");
    if (typeof value === "number") {
      return Number.isFinite(value) ? formatClp(value, i18n.language) : t("business:pos.value_not_set");
    }
    return value;
  };
  const latestValues = latest && productFormDefaults(latest.product);
  const comparison = latestValues && editableFields.filter(field => changed(field) || baselineValues[field] !== latestValues[field]);

  const review = related.length > 0 && <Stack spacing={1}>
    <QueryErrorAlert isError={priceTarget.isError} isFetching={priceTarget.isFetching} onRetry={() => priceTarget.refetch()} />
    {priceTarget.data?.is_active === false && <Alert severity="error">{t("product:price_update_target_invalid")}</Alert>}
    <Skeleton loading={priceTarget.isLoading} fallback={<Box sx={{ minHeight: 120 }} />}>
      {priceTarget.data && <PriceUpdatePreview source={effectiveDraft} target={priceTarget.data} divisor={divisor} fields={related} showTarget />}
    </Skeleton>
    <FormControlLabel label={t("business:price_update.review_confirmation")} control={<Checkbox
      checked={priceReviewed} disabled={controlsDisabled || reviewKey === null}
      slotProps={{ input: { ref: priceReview } }}
      onChange={(_, checked) => setReviewedPrice(checked ? reviewKey : null)}
    />} />
  </Stack>;

  const compareAction = <Button ref={compareButton} variant="outlined" type="button" disabled={controlsDisabled}
    loading={checking} onClick={() => void compare()}>{t("product:detail.review_latest")}</Button>;
  const recovery = waiting && <ProductDetailRecovery save={save} busy={busy || save.isPending} checkRef={checkReceipt}
    onCommitted={finish} onFailure={origin => setFocusRequest({ target: "recovery", origin })} />;

  return <DetailEditorForm noValidate onSubmit={submit}>
    {save.isPending && <LinearProgress aria-label={t("product:detail.saving")} sx={{ position: "absolute", insetInline: 0, top: -12 }} />}
    <EditorHeader>
      <Box sx={{ minWidth: 0 }}>
        <EditorTitle ref={heading} tabIndex={-1}>
          {t(preview ? "product:detail.preview_title" : "product:detail.edit")}
        </EditorTitle>
        <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{effectiveDraft.name}</Typography>
      </Box>
      <EditorActions>
        <Button type="button" variant="outlined" disabled={save.isPending} onClick={() => dirty ? setConfirmation({ kind: "cancel" }) : discard()}>
          {t("core:cancel")}
        </Button>
        <Button type="button" variant="outlined" startIcon={<VisibilityOutlined />} disabled={controlsDisabled}
          onClick={() => preview ? setPreview(false) : void beginPreview()}
        >{t(preview ? "product:detail.preview_back" : "product:detail.preview")}</Button>
        <Button ref={saveButton} type="submit" variant="contained" startIcon={<SaveOutlined />}
          disabled={controlsDisabled || !dirty || !priceReviewed || hasConflict}
        >{t("product:detail.save_changes")}</Button>
      </EditorActions>
    </EditorHeader>

    {!activity && recovery}
    {save.issue === "error" && !activity && <EditorNotice severity="error">{t("product:detail.save_failed")}</EditorNotice>}
    {preview && !priceReviewed && <EditorNotice severity="info">{t("product:detail.preview_price_review")}</EditorNotice>}
    {hasConflict && !waiting && !activity && <Stack spacing={2}>
      <EditorNotice severity="warning">
        <Typography variant="body2">{t("product:detail.review_conflict")}</Typography>
        {!latest && <Box sx={{ mt: 1 }}>{compareAction}</Box>}
      </EditorNotice>
      {latest && latestValues && comparison && <Stack component="section" spacing={1.5} sx={{ minWidth: 0 }}>
        <ReviewHeading ref={reviewHeading} tabIndex={-1}>
          {t("product:detail.review_summary", { name: latest.product.name, count: latest.images.length })}
        </ReviewHeading>
        {exceedsLimit && <EditorNotice severity="warning">{t("product:detail.review_gallery_full", { limit: productGalleryLimit })}</EditorNotice>}
        {comparison.length > 0 && <ReviewList>
          {comparison.map(field => <ReviewRow key={field}>
            <Typography component="h3" variant="body2" sx={{ fontWeight: 600 }}>{t(fieldLabels[field])}</Typography>
            <dl>
              <div><dt>{t("business:price_update.preview_current")}</dt><dd>{reviewValue(field, latestValues[field], latest.provider)}</dd></div>
              <div><dt>{t("business:pos.my_changes")}</dt><dd>{reviewValue(field, changed(field) ? values[field] : latestValues[field], changed(field) ? provider : latest.provider)}</dd></div>
            </dl>
          </ReviewRow>)}
        </ReviewList>}
        <Button variant="outlined" type="button" disabled={controlsDisabled || exceedsLimit} onClick={applyReview}
          sx={{ minHeight: 44, alignSelf: { xs: "stretch", sm: "start" } }}>
          {t("product:detail.review_apply")}
        </Button>
      </Stack>}
    </Stack>}

    {preview ? <ProductDetailPanels
      data={{ product: effectiveDraft, provider }}
      gallery={<ProductGallery images={gallery.images} productName={effectiveDraft.name} selectedId={gallery.selectedId}
        onSelect={gallery.setSelection} onRefresh={refreshMedia} busy={busy || save.isPending} />}
    /> : <EditorLayout>
      <ProductDetailFields form={form} values={values} original={baseline.product} busy={controlsDisabled}
        suppliers={suppliers} provider={provider} onProvider={setProvider} priceReview={review} />
      <ProductGalleryEditor gallery={gallery} productName={effectiveDraft.name} onRefresh={refreshMedia} disabled={controlsDisabled}
        focusRef={galleryRoot} onRemove={(imageId, name) => setConfirmation({ kind: "remove", imageId, name })} />
    </EditorLayout>}

    <ConfirmDialog open={Boolean(remove)} closeOnEscape autoFocusCancel
      title={t("product:detail.gallery_remove_title")} message={t("product:detail.gallery_remove_message", { name: remove?.name })}
      confirmText={t("product:detail.gallery_remove_confirm")} onClose={closeConfirmation} onConfirm={confirmRemoval}
      onExited={focusGalleryAfterRemoval}
    />
    <ConfirmDialog open={leave} closeOnEscape autoFocusCancel
      title={t("product:detail.discard_title")} message={t("product:detail.discard_message")}
      cancelText={t("product:detail.keep_editing")} confirmText={t("product:detail.discard_confirm")}
      confirmDisabled={save.isPending} onClose={closeConfirmation} onConfirm={discard}
    />
    <ConfirmDialog open={Boolean(activity)} closeOnEscape autoFocusCancel isLoading={save.isPending}
      title={t(activity?.active ? "business:confirm_activate_product_title" : "business:confirm_deactivate_product_title")}
      message={waiting ? undefined : t(activity?.active ? "business:confirm_activate_product_message" : "business:confirm_deactivate_product_message")}
      cancelText={waiting ? t("core:close") : undefined}
      confirmText={t("product:detail.save_changes")} confirmDisabled={controlsDisabled || hasConflict}
      onClose={closeConfirmation} onConfirm={() => { if (activity) return commit(activity.command); }}
    >
      {activity && recovery}
      {activity && hasConflict && !waiting && <EditorNotice severity="warning" sx={{ mt: 2 }}>
        <Typography variant="body2">{t("product:detail.review_conflict")}</Typography>
        <Box sx={{ mt: 1 }}>{compareAction}</Box>
      </EditorNotice>}
      {activity && save.issue === "error" && <EditorNotice severity="error" sx={{ mt: 2 }}>{t("product:detail.save_failed")}</EditorNotice>}
    </ConfirmDialog>
  </DetailEditorForm>;
}
