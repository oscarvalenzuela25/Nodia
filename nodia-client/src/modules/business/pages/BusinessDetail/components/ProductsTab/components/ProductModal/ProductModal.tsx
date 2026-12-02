import { useContext, useEffect, useId, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, FormHelperText, Grid, IconButton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography, useMediaQuery, useTheme } from "@mui/material";
import { isAxiosError } from "axios";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import BaseModal from "../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import { PriceDivisionAction } from "../../../../../../../../components/PriceDivisionDialog";
import { roundSalePrice } from "../../../../../../../../utils/salePrice";
import SelectSingleInput from "../../../../../../../../components/inputs/SelectSingleInput";
import type { SelectSingleInputProps } from "../../../../../../../../components/inputs/SelectSingleInput/types";
import type { ProductEntity, ProviderEntity } from "../../../../../../infrastructure/types";
import ProductImageDraft, { type ProductPhotoDraft } from "./ProductImageDraft";
import ProductAliasInput from "../../../../../../components/ProductAliasInput";
import { normalizeProductAlias, productAliasFits, productAliasUsesName, resolveProductAlias } from "../../../../../../infrastructure/productAliases";
import PriceSuggestion from "../PriceSuggestion";
import { useDeferredProductSave } from "./hooks/useDeferredProductSave";
import type { ProductSaveTarget } from "./hooks/useDeferredProductSave";
import { validVersion } from "./hooks/productSaveRecovery";
import { MEASUREMENT_UNITS } from "../../../../../../infrastructure/measurementUnits";
import { productCodeFits } from "../../../../../../infrastructure/productCodes";
import { parseStockQuantity } from "../../../../../../infrastructure/productStock";
import { formatQuantity } from "../../../../../../infrastructure/saleQuantities";
import { barcodeValue } from "../../../../../../infrastructure/salesPolicies";
import { getProduct } from "../../../../../../infrastructure/salesServices";
import { notifyHttpError } from "../../../../../../../../config/httpFeedback";
import { canUseDemoData, demoStorageErrorKey } from "../../../../../../../../demo/demoQuerySync";
import { DemoStorageError } from "../../../../../../../../demo/demoStorage";
import ConfirmDialog from "../../../../../../../../components/ConfirmDialog";
import QueryErrorAlert from "../../../../../../../../components/QueryErrorAlert";
import PriceUpdatePreview from "../../../../../../components/PriceUpdatePreview";
import { changedPriceUpdateFields, previewPriceUpdate, priceUpdateRule } from "../../../../../../infrastructure/priceUpdate";
import { useInvoiceMatchProduct } from "../ProductInvoiceImport/InvoiceProductMatch/infrastructure/useServices";
import { BusinessDemoCatalogContext } from "../../../../../../infrastructure/demoBusinessCatalogContext";
import { getDemoProductProviderOptions } from "../../../../../../infrastructure/demoBusinessCatalog";
import type { DemoProductImageChange } from "../../../../../../infrastructure/demoProductImage";
import { FormContainer, SwitchWrapper, StyledFormControlLabel, StyledSwitch, ModalActionsContainer } from "./styles";
import { calculateProductPricing, PRODUCT_PRICE_MAX, validProductTaxRate, type ProductPricingField } from "./productPricing";

const integerMoney = z.number().int().min(0).max(PRODUCT_PRICE_MAX);
const productSchema = z.object({
  code: z.string().trim().refine(productCodeFits).nullable().transform((value) => value || null), name: z.string().trim().min(1).refine(value => [...value].length <= 255),
  alias: z.string().nullable().refine(productAliasFits).transform(normalizeProductAlias),
  measurement_unit: z.enum(MEASUREMENT_UNITS),
  barcode: z.string().nullable().refine((value) => { if (value === null) return true; try { return barcodeValue(value) === value; } catch { return false; } }),
  cost_price: integerMoney, cost_price_tax: integerMoney, sale_price: integerMoney.transform((value, context) => {
    const rounded = roundSalePrice(value);
    if (rounded === null) { context.addIssue({ code: "custom" }); return z.NEVER; }
    return rounded;
  }),
  offer_price: integerMoney.nullable(), is_offer_enabled: z.boolean(),
  track_stock: z.boolean(), allow_zero_stock_sales: z.boolean(), stock: z.string(),
  provider_id: z.string().optional().nullable(), is_active: z.boolean(), is_publish: z.boolean(),
  expected_version: z.number().int().positive().optional(),
}).refine((value) => !value.is_offer_enabled || value.offer_price !== null, { path: ["offer_price"] })
  .transform(({ stock, ...data }, context) => {
    const balance = data.track_stock ? parseStockQuantity(stock) : null;
    if (data.track_stock && balance === null) {
      context.addIssue({ code: "custom", path: ["stock"] });
      return z.NEVER;
    }
    return { ...data, ...(balance === null ? {} : { stock: balance }) };
  });
type ProductFormValues = z.infer<typeof productSchema>;
export type ProductFormData = Omit<ProductFormValues, "track_stock" | "allow_zero_stock_sales" | "is_publish"> & {
  track_stock?: boolean;
  allow_zero_stock_sales?: boolean;
  price_update_target_expected_version?: number;
  sale_price_edited?: boolean;
  publication?: { value: boolean; expectedVersion: number; only: boolean };
};
type ProductFormInput = z.input<typeof productSchema>;
interface Props {
  open: boolean; onClose: () => void;
  onSubmit: (data: ProductFormData, target?: ProductSaveTarget, demoPhoto?: DemoProductImageChange) => Promise<ProductEntity>;
  onSaved?: (product: ProductEntity) => void | Promise<void>;
  businessId: string;
  initialData?: ProductEntity | null; providers?: Pick<ProviderEntity, "id" | "name">[];
  initialBarcode?: string;
  providerSearch?: Pick<SelectSingleInputProps, "onSearchChange" | "onLoadMore" | "hasMore" | "loadingOptions">;
  isSubmitting?: boolean;
  showImageControls?: boolean;
}
const defaults = (product?: ProductEntity | null, initialBarcode?: string): ProductFormInput => ({
  code: product?.code ?? null, name: product?.name ?? "", alias: product?.alias ?? null, barcode: product ? product.barcode ?? null : initialBarcode ?? null, measurement_unit: product?.measurement_unit ?? "unit",
  cost_price: product?.cost_price ?? 0, cost_price_tax: product?.cost_price_tax ?? 0,
  sale_price: product?.sale_price ?? 0,
  offer_price: product ? product.offer_price ?? null : 0, is_offer_enabled: product?.is_offer_enabled ?? false,
  track_stock: product ? product.track_stock === true : true,
  allow_zero_stock_sales: product?.allow_zero_stock_sales === true,
  stock: product ? String(product.stock) : "0",
  provider_id: product?.provider_id ?? null, is_active: product?.is_active ?? true, is_publish: product?.is_publish === true,
});
const initialTaxRate = (product?: ProductEntity | null) => {
  if (!product || product.cost_price <= 0) return 19;
  const derived = Math.round((product.cost_price_tax / product.cost_price - 1) * 100);
  return derived >= 0 ? derived : 19;
};
type Saving = { save: (data: ProductFormData, image: ProductPhotoDraft) => Promise<ProductEntity> } &
  Pick<ReturnType<typeof useDeferredProductSave>, "busy" | "adoptReviewed"> &
  Partial<Pick<ReturnType<typeof useDeferredProductSave>, "savedProduct" | "phase" | "pendingIntent" | "reconcile" | "cancel">>;

function SessionProductModal(props: Props) {
  const saving = useDeferredProductSave({ businessId: props.businessId, initialProduct: props.initialData ?? null, persistFields: props.onSubmit });
  return <ProductEditor {...props} saving={saving} />;
}

function LocalProductModal(props: Props) {
  const [reviewed, setReviewed] = useState<ProductEntity>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const supplierId = (reviewed ?? props.initialData)?.provider_id;
  const { data: supplierOptions, isFetching, error, refetch } = useQuery({ queryKey: ["demo", "product-providers", props.businessId, supplierId],
    queryFn: ({ signal }) => getDemoProductProviderOptions(props.businessId, supplierId, signal),
    enabled: props.open && canUseDemoData(), networkMode: "always", retry: false,
    meta: { errorNotification: "handled-locally" } });
  const save: Saving["save"] = async (data, image) => {
    if (pending.current) throw new Error("product_save_pending");
    const current = reviewed ?? props.initialData;
    if (current && current.version === undefined) throw new DemoStorageError("invalid");
    const target = current && { id: current.id, version: current.version! };
    let demoPhoto: DemoProductImageChange | undefined;
    if (image.kind === "replace") {
      if (!image.prepared) throw new DemoStorageError("invalid");
      demoPhoto = { kind: "replace", image: image.prepared };
    } else if (image.kind === "remove") demoPhoto = { kind: "remove" };
    pending.current = true;
    setBusy(true);
    try {
      return await props.onSubmit(data, target ?? undefined, demoPhoto);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return <ProductEditor {...props} providers={supplierOptions} providerSearch={{ loadingOptions: isFetching }}
    localProviderQuery={{ isFetching, error, refetch }} saving={{ save, busy, savedProduct: reviewed, adoptReviewed: setReviewed }} />;
}

export const ProductModal = (props: Props) => (
  useContext(BusinessDemoCatalogContext) ? <LocalProductModal {...props} /> : <SessionProductModal {...props} />
);

type LocalProviderQuery = { isFetching: boolean; error: Error | null; refetch: () => Promise<unknown> };

function ProductEditor({ open, onClose, onSaved, businessId, initialData, initialBarcode, providers = [], providerSearch,
  isSubmitting: submitting = false, showImageControls = true, localProviderQuery, saving }: Props & { saving: Saving; localProviderQuery?: LocalProviderQuery }) {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const catalog = useContext(BusinessDemoCatalogContext);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [imageChange, setImageChange] = useState<ProductPhotoDraft>({ kind: "keep" });
  const [restoredProduct] = useState(() => saving.savedProduct ?? initialData);
  const [openingBarcode] = useState(initialBarcode);
  const focusProductName = Boolean(openingBarcode && !initialData && !restoredProduct);
  const [aliasUsesName, setAliasUsesName] = useState(() => productAliasUsesName(restoredProduct?.name ?? "", restoredProduct?.alias));
  const [activeHelp, setActiveHelp] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [completing, setCompleting] = useState(false);
  const savedCompletion = useRef(false);
  useEffect(() => { if (open) savedCompletion.current = false; }, [open, initialData]);
  const [latest, setLatest] = useState<ProductEntity | null>(null);
  const isSubmitting = submitting || imageBusy || checking || saving.busy || completing;
  const imageRecoveryPending = Boolean(saving.pendingIntent) || saving.phase === "image_pending" || saving.phase === "image_conflict";
  const imageRecoveryBlocked = !showImageControls && imageRecoveryPending;
  const form = useRef<HTMLFormElement>(null);
  const barcodeFocusPending = useRef(false);
  useEffect(() => { barcodeFocusPending.current = open; }, [open]);
  useEffect(() => {
    if (!open || isSubmitting || !barcodeFocusPending.current) return;
    const activeAtRequest = document.activeElement;
    const frame = requestAnimationFrame(() => {
      const input = form.current?.querySelector<HTMLInputElement>(focusProductName ? 'input[name="name"]' : 'input[name="barcode"]');
      if (input && !input.disabled && barcodeFocusPending.current) {
        barcodeFocusPending.current = false;
        if (document.activeElement !== activeAtRequest && document.activeElement !== input && form.current?.contains(document.activeElement)) return;
        input.focus();
        input.select();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open, isSubmitting, focusProductName]);
  const [taxRate, setTaxRate] = useState(() => initialTaxRate(restoredProduct));
  const [pricingError, setPricingError] = useState<ProductPricingField | null>(null);
  const [previousOpen, setPreviousOpen] = useState(open);
  if (previousOpen !== open) { setPreviousOpen(open); if (open) { setPricingError(null); setTaxRate(initialTaxRate(initialData ?? restoredProduct)); setAliasUsesName(productAliasUsesName((initialData ?? restoredProduct)?.name ?? "", (initialData ?? restoredProduct)?.alias)); } }
  const [previousProduct, setPreviousProduct] = useState(initialData);
  if (previousProduct !== initialData) { setPreviousProduct(initialData); setTaxRate(initialTaxRate(initialData)); setPricingError(null); setImageChange({ kind: "keep" }); setAliasUsesName(productAliasUsesName(initialData?.name ?? "", initialData?.alias)); }
  const currentProduct = saving.savedProduct ?? initialData;
  const version = currentProduct?.version;
  const publicationVersion = currentProduct?.publication_version;
  const canEditPublication = !catalog && Boolean(initialData) && typeof currentProduct?.is_publish === "boolean" &&
    validVersion(publicationVersion) && validVersion(version);
  const { control, reset, resetField, handleSubmit, getValues, setValue, formState: { dirtyFields, errors } } = useForm<ProductFormInput, unknown, ProductFormValues>({ resolver: zodResolver(productSchema), defaultValues: defaults(restoredProduct, openingBarcode) });
  const publication = useWatch({ control, name: "is_publish" });
  const publicationChanged = canEditPublication && publication !== currentProduct?.is_publish;
  // The form normalizes prices on commercial saves. An editorial save must leave
  // legacy prices, stock and any linked price rule untouched.
  const publicationOnly = (publicationChanged || dirtyFields.is_publish === true) && Object.keys(dirtyFields).every(field => field === "is_publish") &&
    aliasUsesName === productAliasUsesName(currentProduct?.name ?? "", currentProduct?.alias);
  const costPrice = useWatch({ control, name: "cost_price" });
  const costPriceTax = useWatch({ control, name: "cost_price_tax" });
  const productName = useWatch({ control, name: "name" });
  const productAlias = useWatch({ control, name: "alias" });
  const salePrice = useWatch({ control, name: "sale_price" });
  const trackStock = useWatch({ control, name: "track_stock" });
  const unit = useWatch({ control, name: "measurement_unit" });
  const [reviewedPriceUpdate, setReviewedPriceUpdate] = useState<string | null>(null);
  const relatedRule = priceUpdateRule(currentProduct?.price_update_rule);
  const relatedDivisor = currentProduct?.price_update_divisor ?? 1;
  const submittedPrices = { cost_price: costPrice, cost_price_tax: costPriceTax, sale_price: roundSalePrice(salePrice) ?? Number.NaN };
  const relatedFields = currentProduct && relatedRule ? changedPriceUpdateFields(currentProduct, submittedPrices, relatedRule.fields) : [];
  const needsPriceReview = !publicationOnly && relatedFields.length > 0;
  const { selected: priceTargetQuery, canInteract: canReviewPriceTarget, scopeKey: reviewScope } = useInvoiceMatchProduct(
    businessId, open && needsPriceReview ? relatedRule?.target_product_id ?? null : null,
  );
  const priceTarget = priceTargetQuery.data;
  const relatedPreview = previewPriceUpdate(submittedPrices, relatedDivisor, relatedFields);
  const priceReviewKey = needsPriceReview && priceTarget?.version && priceTarget.is_active && canReviewPriceTarget && !priceTargetQuery.isFetching
    && !priceTargetQuery.isError && relatedPreview.every(item => item.amount !== null)
    ? JSON.stringify([reviewScope, currentProduct?.id, version, priceTarget.id, priceTarget.version, relatedDivisor, relatedPreview]) : null;
  const priceReviewed = !needsPriceReview || (priceReviewKey !== null && reviewedPriceUpdate === priceReviewKey);
  const stockUnitChanged = !!currentProduct && unit !== (currentProduct.measurement_unit ?? "unit");
  const stockHintId = useId();
  const publicationHintId = useId();
  const publicationHint = !initialData ? t("business:publication.create_hint")
    : !canEditPublication ? t("business:publication.review_hint") : undefined;
  const stockError = trackStock && Boolean(errors.stock);
  const stockHint = stockError ? t("business:stock_tracking.invalid")
    : trackStock && stockUnitChanged ? t("business:stock_tracking.unit_changed") : undefined;
  const sendStockTracking = !initialData || !!dirtyFields.track_stock;
  const sendStockBalance = trackStock && (!initialData || !!dirtyFields.track_stock || !!dirtyFields.stock || stockUnitChanged);
  const validSalePrice = Number.isInteger(salePrice) && roundSalePrice(salePrice) !== null;
  useEffect(() => { if (open) {
    const source = initialData ?? restoredProduct;
    const editorDefaults = defaults(source, openingBarcode);
    if (restoredProduct?.id === source?.id && validVersion(restoredProduct?.publication_version) &&
        restoredProduct.publication_version > (source?.publication_version ?? 0)) {
      editorDefaults.is_publish = restoredProduct.is_publish === true;
    }
    reset(editorDefaults);
  } }, [initialData, restoredProduct, open, reset, openingBarcode]);
  const help = (name: string, label: string) => <Tooltip title={t(name === "code" ? "product:supplier_code_optional_help" : name === "measurement_unit" ? "product:measurement_unit_help" : name === "sale_price" ? "business:product_field_help_sale_price" : `business:pos.field_help.${name}`)} open={activeHelp === name}
    onOpen={() => setActiveHelp(name)} onClose={() => setActiveHelp(null)}>
    <IconButton type="button" size="small" disabled={isSubmitting} aria-label={t("business:pos.field_help_label", { field: label })}
      onClick={() => setActiveHelp(activeHelp === name ? null : name)} onBlur={() => setActiveHelp(null)}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setActiveHelp(null); } }}
      sx={{ width: { xs: 44, sm: 28 }, height: { xs: 44, sm: 28 }, flexShrink: 0, p: 0.5, color: "text.secondary" }}><HelpOutlineOutlinedIcon sx={{ fontSize: 17 }} /></IconButton>
  </Tooltip>;
  const applyPricing = (source: ProductPricingField, value: number) => {
    const current = getValues();
    // A rate correction must not hide a failed primary calculation behind stale costs.
    const failedPrimary = pricingError === "cost_price" || pricingError === "cost_price_tax" ? pricingError : null;
    const recoverySource = failedPrimary && source === "tax_rate" ? failedPrimary : null;
    const calculationSource = recoverySource ?? source;
    const calculationValue = recoverySource ? current[recoverySource] : value;
    const result = calculateProductPricing(calculationSource, calculationValue, current, source === "tax_rate" ? value : taxRate);
    setPricingError(result.valid ? null : calculationSource);
    if (result.valid) for (const [name, derived] of Object.entries(result.values)) setValue(name as keyof typeof result.values, derived, { shouldDirty: true, shouldValidate: true });
  };
  const moneyField = (name: "cost_price" | "cost_price_tax" | "sale_price" | "offer_price", label: string) => <Controller name={name} control={control} render={({ field }) => {
    const invalidSale = name === "sale_price" && typeof field.value === "number" && Number.isFinite(field.value) && roundSalePrice(field.value) === null;
    return <TextInput
    id={`product-${name.replaceAll("_", "-")}`} name={field.name} type="number" label={label} data-testid={`product-${name === "cost_price_tax" ? "cost-tax" : name.replaceAll("_", "-")}-input`}
    labelAdornment={<Box sx={{ display: "inline-flex", alignItems: "center" }}>{help(name, label)}
      {(name === "sale_price" || name === "cost_price") && <PriceDivisionAction value={Number.isFinite(field.value) ? field.value : null} mode={name === "sale_price" ? "sale" : "net"} label={label} disabled={isSubmitting}
        contextKey={`${businessId}:${currentProduct?.id ?? "new"}:${version ?? "new"}:${name}`} onApply={value => {
          setValue(name, value, { shouldDirty: true, shouldValidate: true });
          if (name === "cost_price") applyPricing(name, value);
        }} />}</Box>} value={field.value === null || !Number.isFinite(field.value) ? "" : String(field.value)}
    onChange={(event) => {
      const raw = event.target.value;
      const value = raw === "" ? Number.NaN : Number(raw);
      field.onChange(name === "offer_price" && raw === "" ? null : value);
      if (name === "cost_price" || name === "cost_price_tax") applyPricing(name, value);
    }} onBlur={() => {
      field.onBlur();
      if (name === "sale_price" && field.value !== null) {
        const rounded = roundSalePrice(field.value);
        if (rounded !== null) setValue("sale_price", rounded, { shouldDirty: true, shouldValidate: true });
      }
    }} error={Boolean(errors[name]) || invalidSale} helperText={errors[name] || invalidSale ? t("business:pos.invalid_price") : undefined} disabled={isSubmitting} />; } } />;
  const options = initialData?.provider && !providers.some((provider) => provider.id === initialData.provider?.id) ? [initialData.provider, ...providers] : providers;
  const notifyError = (error: unknown) => {
    if (!catalog) { notifyHttpError(error); return; }
    if (!canUseDemoData()) return;
    const key = catalog.errorKey(error) ?? demoStorageErrorKey(error);
    if (key) sileo.error({ title: t(key) });
  };
  const inspectCurrent = async () => {
    if (!currentProduct || isSubmitting) return;
    setChecking(true);
    try {
      setLatest(await (catalog ? catalog.read(businessId, currentProduct.id) : getProduct(currentProduct.id)));
    } catch (error) { notifyError(error); } finally { setChecking(false); }
  };
  const reviewValue = (field: keyof ProductFormInput, value: unknown) => {
    if (value === null || value === undefined || value === "") return t("business:pos.value_not_set");
    if (field === "measurement_unit") return t(`product:units.${String(value)}`);
    if (field === "provider_id") return options.find((provider) => provider.id === value)?.name ?? String(value);
    if (field === "is_publish" && typeof value === "boolean") return t(value ? "business:publication.published" : "business:publication.unpublished");
    if (typeof value === "boolean") return t(value ? "business:pos.yes" : "business:pos.no");
    if (field === "stock" && typeof value === "number") return formatQuantity(value, i18n.language);
    if (["sale_price", "offer_price", "cost_price", "cost_price_tax"].includes(field) && typeof value === "number") return new Intl.NumberFormat(i18n.language, { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value);
    return String(value);
  };
  const fieldLabels = { name: "product_name", alias: "product_alias", code: "pos.supplier_code", measurement_unit: "measurement_unit", barcode: "pos.barcode", sale_price: "product_sale_price", offer_price: "pos.alternate_price", is_offer_enabled: "pos.use_alternate", track_stock: "stock_tracking.track", allow_zero_stock_sales: "stock_tracking.allow_zero_sales", stock: "product_stock", is_active: "active_label", is_publish: "publication.published", cost_price: "product_cost_price", cost_price_tax: "product_cost_tax", provider_id: "product_provider" } as const;
  const canonicalReviewValue = (field: keyof ProductFormInput, value: unknown) => {
    if (field === "measurement_unit" && value === undefined) return "unit";
    if ((field === "track_stock" || field === "allow_zero_stock_sales") && value === undefined) return false;
    if (field === "stock" && typeof value === "string") return parseStockQuantity(value);
    if (field === "code" && typeof value === "string") return value.trim() || null;
    return value ?? null;
  };
  const reviewRows = latest ? (Object.keys(fieldLabels) as (keyof typeof fieldLabels)[]).filter(field => field !== "is_publish" || !catalog).map(field => {
    const saved = canonicalReviewValue(field, latest[field]);
    const untouchedField = (field === "is_publish" && !publicationChanged)
      || (field === "track_stock" && !dirtyFields.track_stock)
      || (field === "allow_zero_stock_sales" && !dirtyFields.allow_zero_stock_sales)
      || (field === "stock" && !sendStockBalance)
      || (field === "measurement_unit" && !dirtyFields.measurement_unit);
    const draft = untouchedField ? saved : canonicalReviewValue(field,
      field === "alias" ? resolveProductAlias(getValues("name"), getValues("alias"), aliasUsesName) : getValues(field));
    return { field, label: field === "measurement_unit" ? t("product:measurement_unit") : t(`business:${fieldLabels[field]}`), saved: reviewValue(field, saved), draft: reviewValue(field, draft), changed: saved !== draft };
  }) : [];
  const submitForm = async ({ track_stock, allow_zero_stock_sales, stock, is_publish, ...data }: ProductFormValues) => {
    if (savedCompletion.current || isSubmitting || imageRecoveryBlocked || pricingError || !validProductTaxRate(taxRate) || !priceReviewed) return;
    if (!publicationOnly) setValue("sale_price", data.sale_price, { shouldDirty: true });
    let product: ProductEntity;
    try { product = await saving.save({
      ...data,
      ...(sendStockTracking ? { track_stock } : {}),
      ...(!currentProduct || dirtyFields.allow_zero_stock_sales ? { allow_zero_stock_sales } : {}),
      ...(sendStockBalance ? { stock } : {}),
      ...(dirtyFields.sale_price ? { sale_price_edited: true } : {}),
      ...(needsPriceReview ? { price_update_target_expected_version: priceTarget?.version } : {}),
      ...(publicationChanged ? { publication: { value: is_publish, expectedVersion: publicationVersion, only: publicationOnly } } : {}),
      alias: resolveProductAlias(data.name, data.alias, aliasUsesName), expected_version: version,
    }, imageChange); }
    catch (error) {
      const localKey = catalog?.errorKey(error);
      if (needsPriceReview && (localKey === "product:price_update_target_conflict" || (isAxiosError(error) && error.response?.status === 409))) {
        setReviewedPriceUpdate(null);
        void priceTargetQuery.refetch();
      }
      return; /* Keep the form and image draft for recovery. */
    }
    savedCompletion.current = true;
    setCompleting(true);
    // Persistence and image recovery have finished. Failure in a consumer must
    // never return to a form that could repeat the already confirmed creation.
    try { await onSaved?.(product); }
    catch (error) { notifyError(error); }
    finally { onClose(); setCompleting(false); }
  };
  return <BaseModal open={open} onClose={() => { if (!isSubmitting) { saving.cancel?.(); onClose(); } }} title={t(currentProduct ? "business:pos.edit_product" : "business:add_single_product")} size="md" actions={<ModalActionsContainer>
    <Button disabled={isSubmitting} onClick={() => { saving.cancel?.(); onClose(); }}>{t("business:cancel")}</Button>
    <Button variant="contained" disabled={isSubmitting || imageRecoveryBlocked || saving.phase === "fields_unknown" || Boolean(pricingError) || !validProductTaxRate(taxRate) || !validSalePrice || !priceReviewed} type="submit" form="product-form" data-testid="save-product-btn">{t("business:save")}</Button>
  </ModalActionsContainer>}>
    <FormContainer ref={form} id="product-form" onSubmit={event => {
      if (aliasUsesName) setValue("alias", getValues("name"));
      void handleSubmit(submitForm)(event);
    }}>
      {saving.phase === "fields_unknown" && <Alert severity="warning">{t("business:pos.product_save_unknown")}</Alert>}
      {saving.savedProduct && imageChange.kind !== "keep" && <Alert severity="info">{t("business:pos.product_saved_image_pending")}</Alert>}
      {imageRecoveryBlocked && <Alert severity="warning">{t("product:detail.recover_cover_in_catalog")}</Alert>}
      {showImageControls && imageRecoveryPending && <Alert severity="warning" action={<Button disabled={isSubmitting} onClick={() => void saving.reconcile?.().catch(() => undefined)}>{t("business:pos.reconcile")}</Button>}>{t(saving.phase === "image_conflict" ? "business:pos.image_review_before_retry" : "business:pos.image_pending")}</Alert>}
      {pricingError && <Alert severity="error">{t("business:product_price_calculation_invalid")}</Alert>}
      <Grid container spacing={2}>
        <Grid size={12}><Controller name="name" control={control} render={({ field }) => <TextInput id="product-name" name="name" label={t("business:product_name")} labelAdornment={help("name", t("business:product_name"))}
          value={field.value} onChange={field.onChange} error={Boolean(errors.name)} helperText={errors.name ? t("business:pos.invalid_field") : undefined}
          disabled={isSubmitting} required autoFocus={focusProductName} data-testid="product-name-input" />} /></Grid>
        <Grid size={12}><ProductAliasInput name={productName} value={productAlias} useName={aliasUsesName} disabled={isSubmitting}
          error={Boolean(errors.alias)} helperText={errors.alias ? t("business:product_alias_invalid") : undefined}
          onChange={value => setValue("alias", value, { shouldDirty: true })} onUseNameChange={setAliasUsesName} /></Grid>
        {(["barcode", "code"] as const).map((name) => <Grid key={name} size={12}><Controller name={name} control={control} render={({ field }) => <TextInput
          id={`product-${name}`} name={name} label={t(name === "barcode" ? "business:pos.barcode" : "business:pos.supplier_code")}
          labelAdornment={help(name, t(name === "barcode" ? "business:pos.barcode" : "business:pos.supplier_code"))} type="text"
          autoFocus={name === "barcode" && !focusProductName}
          value={field.value ?? ""} onChange={(event) => field.onChange(name === "barcode" && event.target.value === "" ? null : event.target.value)}
          onFocus={name === "barcode" ? (event) => event.currentTarget.select() : undefined}
          onKeyDown={name === "barcode" ? (event) => { if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); } } : undefined}
          error={Boolean(errors[name])} helperText={errors[name] ? t("business:pos.invalid_field") : name === "barcode" ? t("business:pos.barcode_input_help") : undefined} disabled={isSubmitting} data-testid={`product-${name}-input`} /> } /></Grid>)}
        <Grid size={12}><Controller name="measurement_unit" control={control} render={({ field }) => <SelectSingleInput id="product-measurement-unit" label={t("product:measurement_unit")} labelAdornment={help("measurement_unit", t("product:measurement_unit"))} required clearable={false}
          value={field.value} options={MEASUREMENT_UNITS.map((unit) => ({ value: unit, label: t(`product:units.${unit}`) }))}
          onChange={(value) => {
            if (currentProduct && value !== field.value) {
              const originalUnit = currentProduct.measurement_unit ?? "unit";
              setValue("stock", value === originalUnit ? String(currentProduct.stock) : "", { shouldDirty: true });
            }
            field.onChange(value);
          }} disabled={isSubmitting} error={Boolean(errors.measurement_unit)} helperText={errors.measurement_unit ? t("product:invalid_measurement_unit") : undefined} data-testid="product-measurement-unit-input" /> } /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{moneyField("cost_price", t("business:product_cost_price"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextInput label={t("business:product_tax_rate")} labelAdornment={<Box sx={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}>{help("tax_rate", t("business:product_tax_rate"))}</Box>} type="number" value={Number.isFinite(taxRate) ? String(taxRate) : ""} data-testid="product-tax-rate-input" disabled={isSubmitting} error={!Number.isFinite(taxRate) || taxRate < 0} onChange={(event) => {
          const value = event.target.value === "" ? Number.NaN : Number(event.target.value); setTaxRate(value);
          applyPricing("tax_rate", value);
        }} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{moneyField("cost_price_tax", t("business:product_cost_tax"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }} sx={{ alignSelf: "end" }}><PriceSuggestion key={`${open}-${currentProduct?.id ?? "new"}`} costPriceTax={costPriceTax} disabled={isSubmitting || Boolean(pricingError) || !validProductTaxRate(taxRate)} onApply={(price) => setValue("sale_price", price, { shouldDirty: true, shouldValidate: true })} /></Grid>
        <Grid size={12}>{moneyField("sale_price", t("business:product_sale_price"))}</Grid>
        {needsPriceReview && <Grid size={12}><Stack spacing={1}>
          <QueryErrorAlert isError={priceTargetQuery.isError} isFetching={priceTargetQuery.isFetching}
            onRetry={() => priceTargetQuery.refetch()} />
          {priceTarget?.is_active === false && <Alert severity="error">{t("product:price_update_target_invalid")}</Alert>}
          <Skeleton loading={priceTargetQuery.isLoading}>
            {priceTargetQuery.isLoading ? <Box sx={{ minHeight: 120 }} /> : priceTarget && (
              <PriceUpdatePreview source={submittedPrices} target={priceTarget} divisor={relatedDivisor} fields={relatedFields} showTarget />
            )}
          </Skeleton>
          <FormControlLabel label={t("business:price_update.review_confirmation")} control={<Checkbox
            checked={priceReviewed} disabled={isSubmitting || !priceReviewKey}
            onChange={(_, checked) => setReviewedPriceUpdate(checked ? priceReviewKey : null)}
          />} />
        </Stack></Grid>}
        <Grid size={12}><Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2, alignItems: "end" }}>
          {moneyField("offer_price", t("business:pos.alternate_price"))}
          <Box><Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: "6px" }}><Typography variant="body2" sx={{ fontWeight: 600 }}>{t("business:pos.use_alternate")}</Typography>{help("is_offer_enabled", t("business:pos.use_alternate"))}</Box>
            <Controller name="is_offer_enabled" control={control} render={({ field }) => <SwitchWrapper sx={{ height: { xs: "auto", sm: 42 }, minHeight: { xs: 44, sm: 0 }, boxSizing: "border-box" }}><StyledFormControlLabel labelPlacement="start" label={t(field.value ? "business:pos.alternate_applied" : "business:status_inactive")} control={<StyledSwitch checked={field.value} onChange={(_, value) => field.onChange(value)} disabled={isSubmitting} slotProps={{ input: { "aria-label": t("business:pos.use_alternate") } }} />} /></SwitchWrapper>} />
          </Box>
        </Box></Grid>
        <Grid size={12}><Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, columnGap: 2, alignItems: "end" }}>
          <Controller name="track_stock" control={control} render={({ field }) => <SwitchWrapper sx={{ mb: { xs: 2, sm: 0 } }}>
            <StyledFormControlLabel labelPlacement="start" label={t("business:stock_tracking.track")} control={
              <StyledSwitch checked={field.value} onChange={(_, value) => field.onChange(value)} disabled={isSubmitting}
                slotProps={{ input: { role: "switch", "aria-label": t("business:stock_tracking.track") } }} />
            } />
          </SwitchWrapper>} />
          <Controller name="stock" control={control} render={({ field }) => <TextInput
            id="product-stock" name={field.name} label={t("business:product_stock")} inputMode="decimal"
            disabled={isSubmitting || !trackStock} value={trackStock ? field.value : currentProduct ? String(currentProduct.stock) : "0"}
            onChange={field.onChange} onBlur={field.onBlur} error={stockError}
            aria-describedby={stockHint ? stockHintId : undefined}
          />} />
          {stockHint && <FormHelperText id={stockHintId} error={stockError} sx={{ gridColumn: { xs: 1, sm: 2 }, mx: 1.75 }}>
            {stockHint}
          </FormHelperText>}
        </Box></Grid>
        <Grid size={12}>
          <Controller name="allow_zero_stock_sales" control={control} render={({ field }) => <SwitchWrapper>
            <StyledFormControlLabel labelPlacement="start" label={t("business:stock_tracking.allow_zero_sales")} control={
              <StyledSwitch checked={field.value} onChange={(_, value) => field.onChange(value)} disabled={isSubmitting || !trackStock}
                slotProps={{ input: { role: "switch" } }} />
            } />
          </SwitchWrapper>} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Controller name="provider_id" control={control} render={({ field }) => <SelectSingleInput id="product-provider" label={t("business:product_provider")} labelAdornment={help("provider_id", t("business:product_provider"))} {...providerSearch}
            options={options.map((provider) => ({ value: provider.id, label: provider.name }))} value={field.value ?? null} onChange={field.onChange}
            disabled={isSubmitting || Boolean(localProviderQuery?.isFetching || localProviderQuery?.error)} data-testid="product-provider-select" /> } />
          {localProviderQuery?.error && <Alert severity="error" action={<Button disabled={localProviderQuery.isFetching} onClick={() => void localProviderQuery.refetch()}>
            {t("core:retry")}</Button>}>{t(demoStorageErrorKey(localProviderQuery.error) ?? "product:demo_provider_unavailable")}</Alert>}
        </Grid>
        <Grid size={12} container spacing={2}>
          <Grid size={{ xs: 12, sm: catalog ? 12 : 6 }}><Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 0.5 }}><Typography variant="body2" sx={{ fontWeight: 600 }}>{t("business:active_label")}</Typography>{help("is_active", t("business:active_label"))}</Box><Controller name="is_active" control={control} render={({ field }) => <SwitchWrapper data-testid="product-active-switch"><StyledFormControlLabel labelPlacement="start" label={t("business:active_label")} control={<StyledSwitch checked={field.value} onChange={(_, value) => field.onChange(value)} disabled={isSubmitting} />} /></SwitchWrapper>} /></Grid>
          {!catalog && <Grid size={{ xs: 12, sm: 6 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("business:publication.label")}</Typography>
              {help("is_publish", t("business:publication.label"))}
            </Box>
            <Controller name="is_publish" control={control} render={({ field }) => <SwitchWrapper>
              <StyledFormControlLabel labelPlacement="start" label={t("business:publication.published")} control={
                <StyledSwitch checked={field.value} onChange={(_, value) => field.onChange(value)} disabled={isSubmitting || !canEditPublication}
                  slotProps={{ input: { role: "switch", "aria-describedby": publicationHint ? publicationHintId : undefined } }} />
              } />
            </SwitchWrapper>} />
            {publicationHint && <FormHelperText id={publicationHintId} sx={{ mx: 1.75 }}>{publicationHint}</FormHelperText>}
          </Grid>}
        </Grid>
      </Grid>
      {showImageControls && <ProductImageDraft businessId={businessId} productId={currentProduct?.id} value={imageChange} onChange={setImageChange}
        disabled={isSubmitting} onBusyChange={setImageBusy} readLocal={catalog?.readImage} />}
      {currentProduct && <Button disabled={isSubmitting || imageRecoveryBlocked} onClick={() => void inspectCurrent()}>{t("business:pos.inspect_product")}</Button>}
    </FormContainer>
    <ConfirmDialog open={Boolean(latest)} size="lg" onClose={() => setLatest(null)} confirmDisabled={!latest?.version || saving.phase === "fields_unknown" || Boolean(saving.pendingIntent && !saving.pendingIntent.needsReview)} onConfirm={() => {
      if (!latest?.version) return;
      try {
        saving.adoptReviewed(latest);
        const draftValues = getValues();
        resetField("track_stock", { defaultValue: latest.track_stock === true });
        resetField("allow_zero_stock_sales", { defaultValue: latest.allow_zero_stock_sales === true });
        resetField("stock", { defaultValue: String(latest.stock) });
        resetField("measurement_unit", { defaultValue: latest.measurement_unit ?? "unit" });
        if (!catalog) resetField("is_publish", { defaultValue: latest.is_publish === true });
        if (dirtyFields.track_stock) setValue("track_stock", draftValues.track_stock, { shouldDirty: true });
        if (dirtyFields.allow_zero_stock_sales) setValue("allow_zero_stock_sales", draftValues.allow_zero_stock_sales, { shouldDirty: true });
        if (sendStockBalance) setValue("stock", draftValues.stock, { shouldDirty: true });
        if (dirtyFields.measurement_unit) setValue("measurement_unit", draftValues.measurement_unit, { shouldDirty: true });
        if (publicationChanged) setValue("is_publish", draftValues.is_publish, { shouldDirty: true });
        setLatest(null);
      } catch (error) { notifyError(error); }
    }} title={t("business:pos.inspect_product")} message={t("business:pos.inspect_product_explanation")}>
      {saving.pendingIntent && !saving.pendingIntent.needsReview && <Alert severity="warning" sx={{ mt: 2 }}>{t("business:pos.image_pending")}</Alert>}
      {latest && (mobile ? <Box sx={{ display: "grid", gap: 1.5, mt: 2 }}>{reviewRows.map(row => <Box key={row.field} sx={{ p: 1.5, border: "1px solid", borderColor: row.changed ? "primary.main" : "divider", borderRadius: 1 }}>
        <Typography sx={{ fontWeight: 600, mb: 1 }}>{row.label}</Typography>
        <Typography variant="caption" color="text.secondary">{t("business:pos.saved_value")}</Typography><Typography sx={{ overflowWrap: "anywhere", mb: 1 }}>{row.saved}</Typography>
        <Typography variant="caption" color="text.secondary">{t("business:pos.my_changes")}</Typography><Typography sx={{ overflowWrap: "anywhere" }}>{row.draft}</Typography>
        <Chip size="small" sx={{ mt: 1 }} color={row.changed ? "primary" : "default"} label={t(row.changed ? "business:pos.value_changed" : "business:pos.value_unchanged")} />
      </Box>)}</Box> : <TableContainer sx={{ mt: 2 }}><Table size="small" aria-label={t("business:pos.inspect_product")} sx={{ tableLayout: "fixed", minWidth: 650 }}><TableHead><TableRow>
        <TableCell sx={{ width: "28%" }}>{t("business:pos.field_name")}</TableCell><TableCell>{t("business:pos.saved_value")}</TableCell><TableCell>{t("business:pos.my_changes")}</TableCell>
      </TableRow></TableHead><TableBody>{reviewRows.map(row => <TableRow key={row.field} sx={row.changed ? { backgroundColor: "action.selected" } : undefined}>
        <TableCell component="th" scope="row" sx={{ overflowWrap: "anywhere", verticalAlign: "top" }}><Typography variant="body2" sx={{ fontWeight: 600 }}>{row.label}</Typography><Chip size="small" sx={{ mt: 1 }} color={row.changed ? "primary" : "default"} label={t(row.changed ? "business:pos.value_changed" : "business:pos.value_unchanged")} /></TableCell>
        <TableCell sx={{ overflowWrap: "anywhere", verticalAlign: "top" }}>{row.saved}</TableCell><TableCell sx={{ overflowWrap: "anywhere", verticalAlign: "top" }}>{row.draft}</TableCell>
      </TableRow>)}</TableBody></Table></TableContainer>)}
    </ConfirmDialog>
  </BaseModal>;
}
export default ProductModal;
