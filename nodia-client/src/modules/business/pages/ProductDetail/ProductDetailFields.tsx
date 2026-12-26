import { type ReactNode, useId } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Grid, IconButton, Stack, Tooltip, Typography, useTheme } from "@mui/material";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../components/inputs/TextInput";
import { MEASUREMENT_UNITS } from "../../infrastructure/measurementUnits";
import type { usePagedProviderOptions } from "../../infrastructure/usePagedOptions";
import type { ProductFormInput, ProductFormValues } from "../BusinessDetail/components/ProductsTab/components/ProductModal/productFormSchema";
import { StyledFormControlLabel, StyledSwitch, SwitchWrapper } from "../BusinessDetail/components/ProductsTab/components/ProductModal/styles";
import { ProductPanel } from "./ProductDetailPanels";
import { EditorFields } from "./editorStyles";
import type { ProductDetailData } from "./infrastructure/services";

type ProductForm = UseFormReturn<ProductFormInput, unknown, ProductFormValues>;
type PagedProviders = ReturnType<typeof usePagedProviderOptions>;
type ProviderLabel = NonNullable<ProductDetailData["provider"]>;

export function ProductDetailFields({
  form, values, original, busy, suppliers, provider, onProvider, priceReview,
}: {
  form: ProductForm;
  values: ProductFormInput;
  original: ProductDetailData["product"];
  busy: boolean;
  suppliers: PagedProviders;
  provider: ProviderLabel | null;
  onProvider: (provider: ProviderLabel | null) => void;
  priceReview: ReactNode;
}) {
  const { t } = useTranslation(["business", "core", "product"]);
  const editorial = Boolean(useTheme().editorial);
  const { control, setValue } = form;
  const prefix = useId();
  const suppliersById = new Map([...suppliers.providers, ...(provider ? [provider] : [])].map(item => [item.id, item]));
  const identityText = (name: "name" | "alias" | "barcode" | "code", label: string, required = false) => (
    <Controller name={name} control={control} render={({ field, fieldState }) => (
      <TextInput id={`${prefix}-${name}`} name={name} inputElementRef={field.ref} label={label} value={field.value ?? ""}
        onChange={event => field.onChange(name === "name" ? event.target.value : event.target.value || null)}
        onBlur={field.onBlur} disabled={busy} required={required}
        error={Boolean(fieldState.error)} helperText={fieldState.error ? t(`product:detail.invalid_${name}`)
          : editorial && name === "code" ? t("product:supplier_code_optional_help") : undefined}
      />
    )} />
  );
  const moneyField = (name: "cost_price" | "cost_price_tax" | "sale_price" | "offer_price", label: string) => (
    <Controller name={name} control={control} render={({ field, fieldState }) => (
      <TextInput id={`${prefix}-${name}`} name={name} inputElementRef={field.ref} type="number" inputMode="numeric" label={label}
        value={field.value !== null && Number.isFinite(field.value) ? String(field.value) : ""}
        onChange={event => {
          const raw = event.target.value;
          field.onChange(raw === "" ? (name === "offer_price" ? null : Number.NaN) : Number(raw));
        }}
        onBlur={field.onBlur} disabled={busy}
        required={name !== "offer_price" || values.is_offer_enabled}
        error={Boolean(fieldState.error)} helperText={fieldState.error ? t("product:detail.invalid_price") : undefined}
      />
    )} />
  );
  const switchField = (name: "is_active" | "is_publish" | "is_offer_enabled" | "track_stock" | "allow_zero_stock_sales", label: string, help?: string) => (
    <Controller name={name} control={control} render={({ field }) => (
      <SwitchWrapper>
        <StyledFormControlLabel labelPlacement="start" label={<Stack component="span" direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>{label}</Typography>
        </Stack>} control={<StyledSwitch checked={field.value} disabled={busy} name={name}
          onChange={(_, checked) => field.onChange(checked)}
          slotProps={{ input: { role: "switch", "aria-label": label } }}
        />} />
        {help && <Tooltip title={help} describeChild>
          <IconButton type="button" aria-label={t("business:pos.field_help_label", { field: label })} size="small"
            sx={{ width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 } }}
          ><InfoOutlined fontSize="small" /></IconButton>
        </Tooltip>}
      </SwitchWrapper>
    )} />
  );

  return <EditorFields>
    <ProductPanel title={t("product:detail.identity")}>
      <Grid container spacing={2}>
        <Grid size={12}>{identityText("name", t("business:product_name"), true)}</Grid>
        <Grid size={12}>{identityText("alias", t("business:product_alias"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{identityText("code", t("business:product_invoice_code"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{identityText("barcode", t("business:pos.barcode"))}</Grid>
        <Grid size={12}><Controller name="provider_id" control={control} render={({ field }) => <SelectSingleInput
          id={`${prefix}-provider`} label={t("business:product_provider")} value={field.value ?? null} clearable searchable
          options={[...suppliersById.values()].map(({ id, name }) => ({ value: id, label: name }))}
          onChange={id => { field.onChange(id); onProvider(id ? suppliersById.get(id) ?? null : null); }}
          onSearchChange={suppliers.setSearch} loadingOptions={suppliers.isFetching}
          onLoadMore={() => { void suppliers.fetchNextPage(); }} hasMore={suppliers.hasNextPage}
          disabled={busy} fullWidth
        />} /></Grid>
      </Grid>
    </ProductPanel>
    <ProductPanel title={t("product:detail.status")}>
      {switchField("is_active", t("business:status_active"))}
      {switchField("is_publish", t("business:publication.published"), t("business:pos.field_help.is_publish"))}
    </ProductPanel>
    <ProductPanel title={t("product:detail.prices")}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>{moneyField("cost_price", t("business:product_cost_price"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{moneyField("cost_price_tax", t("business:product_cost_tax"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{moneyField("sale_price", t("business:product_sale_price"))}</Grid>
        <Grid size={{ xs: 12, sm: 6 }}>{moneyField("offer_price", t("business:pos.alternate_price"))}</Grid>
        <Grid size={12}>{switchField("is_offer_enabled", t("business:pos.use_alternate"))}</Grid>
        {priceReview && <Grid size={12}>{priceReview}</Grid>}
      </Grid>
    </ProductPanel>
    <ProductPanel title={t("product:detail.inventory")}>
      <Controller name="measurement_unit" control={control} render={({ field }) => <SelectSingleInput
        id={`${prefix}-unit`} label={t("product:measurement_unit")} value={field.value}
        options={MEASUREMENT_UNITS.map(unit => ({ value: unit, label: t(`product:units.${unit}`) }))}
        onChange={unit => {
          if (!unit || unit === field.value || !MEASUREMENT_UNITS.some(value => value === unit)) return;
          setValue("stock", unit === original.measurement_unit ? String(original.stock) : "", { shouldValidate: true });
          field.onChange(unit);
        }}
        disabled={busy} fullWidth
      />} />
      {switchField("track_stock", t("business:stock_tracking.track"))}
      {values.track_stock && <>
        <Controller name="stock" control={control} render={({ field, fieldState }) => <TextInput
          id={`${prefix}-stock`} name="stock" inputElementRef={field.ref} label={t("business:product_stock")} value={field.value}
          onChange={event => field.onChange(event.target.value)} onBlur={field.onBlur}
          inputMode="decimal" disabled={busy} required
          error={Boolean(fieldState.error)}
          helperText={fieldState.error ? t("business:stock_tracking.invalid")
            : values.measurement_unit !== original.measurement_unit ? t("business:stock_tracking.unit_changed") : undefined}
        />} />
        {switchField("allow_zero_stock_sales", t("business:stock_tracking.allow_zero_sales"))}
      </>}
      {editorial && !values.track_stock && <Typography variant="body2" color="text.secondary">
        {t("business:stock_tracking.untracked")}
      </Typography>}
    </ProductPanel>
  </EditorFields>;
}
