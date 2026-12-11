import { Button, FormControlLabel, FormHelperText, Stack, Switch, Typography } from "@mui/material";
import { useId, useState } from "react";
import { Controller, useFieldArray, useWatch } from "react-hook-form";
import type { Control, UseFormSetValue } from "react-hook-form";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "./EcommerceField";
import { OrderActions } from "./ListingOptionFields";
import { ListingSkuInfo, ListingSkuPicker } from "./ListingSkuPicker";
import { newListingVariant } from "./listingDraft";
import type { ListingForm, ListingOption, SkuCandidate } from "./listingSchemas";
import { ActivityControl, CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

export function ListingVariantFields({ scope, control, setValue, disabled, products, onSkuSelected }: {
  scope: StoreScope;
  control: Control<ListingForm>;
  setValue: UseFormSetValue<ListingForm>;
  disabled: boolean;
  products: Readonly<Record<string, SkuCandidate>>;
  onSkuSelected: (sku: SkuCandidate) => void;
}) {
  const { t } = useTranslation("business");
  const options = useWatch({ control, name: "options" });
  const variants = useFieldArray({ control, name: "variants" });
  const [pickerIndex, setPickerIndex] = useState<number>();
  return (
    <Stack spacing={1.5}>
      <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{t("business:ecommerce.listing_variants")}</Typography>
      <Typography variant="body2" color="text.secondary">{t("business:ecommerce.listing_variant_help")}</Typography>
      {variants.fields.map((variant, index) => (
        <VariantFields key={variant.id} index={index} control={control} options={options} products={products}
          disabled={disabled} canRemove={variants.fields.length > 1} canMoveDown={index < variants.fields.length - 1}
          move={to => variants.move(index, to)} remove={() => variants.remove(index)}
          chooseSku={() => setPickerIndex(index)} />
      ))}
      <CardActions><Button type="button" variant="outlined" disabled={disabled || variants.fields.length >= 100}
        onClick={() => variants.append(newListingVariant(), { shouldFocus: false })}>
        {t("business:ecommerce.listing_add_variant")}
      </Button></CardActions>
      {pickerIndex !== undefined && <ListingSkuPicker scope={scope} paused={disabled}
        currentVariantId={variants.fields[pickerIndex]?.savedId}
        onClose={() => setPickerIndex(undefined)}
        onSelect={sku => {
          onSkuSelected(sku);
          setValue(`variants.${pickerIndex}.productId`, sku.id, { shouldDirty: true, shouldValidate: true });
          setPickerIndex(undefined);
        }} />}
    </Stack>
  );
}

function VariantFields({ index, control, options, products, disabled, canRemove, canMoveDown, move, remove, chooseSku }: {
  index: number;
  control: Control<ListingForm>;
  options: ListingOption[];
  products: Readonly<Record<string, SkuCandidate>>;
  disabled: boolean;
  canRemove: boolean;
  canMoveDown: boolean;
  move: (to: number) => void;
  remove: () => void;
  chooseSku: () => void;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const name = `variants.${index}` as const;
  const savedId = useWatch({ control, name: `${name}.savedId` });
  const active = useWatch({ control, name: `${name}.isActive` });
  const variantLabel = t("business:ecommerce.listing_variant_number", { position: index + 1 });
  return (
    <SectionPanel variant="outlined" role="group" aria-labelledby={id}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Typography component="h5" variant="subtitle2" id={id} sx={{ flexGrow: 1 }}>{variantLabel}</Typography>
        <OrderActions label={variantLabel} disabled={disabled} canMoveUp={index > 0} canMoveDown={canMoveDown}
          canRemove={canRemove} up={() => move(index - 1)} down={() => move(index + 1)} remove={remove} />
      </Stack>

      <Controller control={control} name={`${name}.productId`} render={({ field, fieldState }) => {
        const sku = products[field.value];
        const label = t(sku ? "business:ecommerce.listing_change_sku" : "business:ecommerce.listing_choose_sku");
        return (
          <Stack spacing={1}>
            {sku && <ListingSkuInfo sku={sku} variantId={savedId} />}
            <CardActions><Button type="button" variant="outlined" onClick={chooseSku} disabled={disabled}
              aria-label={t("business:ecommerce.named_action", { action: label, name: variantLabel })}
              aria-invalid={Boolean(fieldState.error)}
              aria-describedby={fieldState.error ? id + "-sku-error" : undefined}>
              {label}
            </Button></CardActions>
            {fieldState.error && <FormHelperText error id={id + "-sku-error"} role="alert">
              {t(fieldState.error.message ?? "business:ecommerce.invalid_input")}
            </FormHelperText>}
          </Stack>
        );
      }} />

      {options.length > 0 && <FieldGrid>
        {options.map((option, optionIndex) => (
          <Controller key={option.ref} control={control} name={`${name}.assignments.${option.ref}`}
            render={({ field, fieldState }) => (
              <SelectSingleInput label={option.name.trim() || t("business:ecommerce.listing_option_number", { position: optionIndex + 1 })}
                value={option.values.some(value => value.ref === field.value) ? field.value ?? null : null}
                options={option.values.filter(value => value.label.trim()).map(value => ({ value: value.ref, label: value.label }))}
                required={active} disabled={disabled} clearable={false}
                error={Boolean(fieldState.error)} helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
                onChange={value => { if (value) field.onChange(value); }} />
            )} />
        ))}
      </FieldGrid>}

      <ActivityControl>
        <Controller control={control} name={`${name}.isActive`} render={({ field }) => (
          <FormControlLabel label={t("business:ecommerce.listing_variant_active")} labelPlacement="start"
            control={<Switch color="success" checked={field.value} disabled={disabled}
              onChange={event => field.onChange(event.target.checked)} />} />
        )} />
      </ActivityControl>
      <FieldGrid>
        <EcommerceField control={control} name={`${name}.weightGrams`}
          label={t("business:ecommerce.listing_weight")} inputMode="numeric" disabled={disabled} />
        <EcommerceField control={control} name={`${name}.length`}
          label={t("business:ecommerce.listing_length")} inputMode="numeric" disabled={disabled} />
        <EcommerceField control={control} name={`${name}.width`}
          label={t("business:ecommerce.listing_width")} inputMode="numeric" disabled={disabled} />
        <EcommerceField control={control} name={`${name}.height`}
          label={t("business:ecommerce.listing_height")} inputMode="numeric" disabled={disabled} />
      </FieldGrid>
    </SectionPanel>
  );
}
