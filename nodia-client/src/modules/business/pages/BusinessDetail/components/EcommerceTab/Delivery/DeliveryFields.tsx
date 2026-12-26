import { Alert, Button, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { Controller, useFieldArray, useWatch } from "react-hook-form";
import type { Control, UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "../EcommerceField";
import { ActivityControl, CardActions, FieldGrid, SectionPanel } from "../styles";
import { emptyDeliveryZone } from "./deliveryDraft";
import type { DeliveryDraft } from "./deliveryDraft";

type FieldsProps = { control: Control<DeliveryDraft>; disabled: boolean };
type LocationOption = { value: string; label: string };

type MethodProps = FieldsProps & { prefix: "pickup" | `zones.${number}` };

function DeliverySwitch({ name, label, control, disabled, onEnable }: FieldsProps & {
  name: "hasPickup" | "hasShipping" | `zones.${number}.hasCarrierHandoff`;
  label: string;
  onEnable?: () => void;
}) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <ActivityControl>
        <FormControlLabel labelPlacement="start" label={label} control={
          <Switch color="success" checked={field.value} disabled={disabled} slotProps={{ input: { ref: field.ref } }} onBlur={field.onBlur}
            onChange={(_, checked) => {
              field.onChange(checked);
              if (checked) onEnable?.();
            }} />
        } />
      </ActivityControl>
    )} />
  );
}

function MethodFields({ prefix, control, disabled }: MethodProps) {
  const { t } = useTranslation("business", { keyPrefix: "ecommerce.delivery_settings" });
  const pickup = prefix === "pickup";
  return (
    <Stack spacing={2}>
      <FieldGrid>
        <EcommerceField control={control} name={`${prefix}.feeMinor`} label={t("fee")} inputMode="numeric"
          disabled={disabled} required />
        <EcommerceField control={control} name={`${prefix}.minDays`} label={t(pickup ? "pickup_min_days" : "delivery_min_days")}
          inputMode="numeric" disabled={disabled} required />
        <EcommerceField control={control} name={`${prefix}.maxDays`} label={t(pickup ? "pickup_max_days" : "delivery_max_days")}
          inputMode="numeric" disabled={disabled} required />
      </FieldGrid>
      <FieldGrid>
        <EcommerceField control={control} name={`${prefix}.startTime`} type="time"
          label={t(pickup ? "pickup_start" : "customer_start")} disabled={disabled} required />
        <EcommerceField control={control} name={`${prefix}.endTime`} type="time"
          label={t(pickup ? "pickup_end" : "customer_end")} disabled={disabled} required />
      </FieldGrid>
    </Stack>
  );
}

function ZoneFields({ index, control, disabled, onRemove }: FieldsProps & { index: number; onRemove: () => void }) {
  const { t } = useTranslation("business", { keyPrefix: "ecommerce.delivery_settings" });
  const prefix = `zones.${index}` as const;
  const hasHandoff = useWatch({ control, name: `${prefix}.hasCarrierHandoff` });

  return (
    <SectionPanel variant="outlined" role="group" aria-label={t("zone_number", { number: index + 1 })}>
      <Typography component="h5" variant="subtitle1">{t("zone_number", { number: index + 1 })}</Typography>
      <FieldGrid>
        <EcommerceField control={control} name={`${prefix}.regionCode`} label={t("region")} disabled={disabled} required />
        <EcommerceField control={control} name={`${prefix}.communeCodes`} label={t("communes")}
          helperText={t("commune_codes_hint")} disabled={disabled} required />
      </FieldGrid>
      <MethodFields prefix={prefix} control={control} disabled={disabled} />
      <DeliverySwitch control={control} name={`${prefix}.hasCarrierHandoff`} label={t("handoff_enabled")} disabled={disabled} />
      {hasHandoff && (
        <FieldGrid>
          <EcommerceField control={control} name={`${prefix}.carrierStartTime`} type="time"
            label={t("carrier_start")} disabled={disabled} required />
          <EcommerceField control={control} name={`${prefix}.carrierEndTime`} type="time"
            label={t("carrier_end")} disabled={disabled} required />
        </FieldGrid>
      )}
      <CardActions>
        <Button type="button" variant="outlined" disabled={disabled} onClick={onRemove}>
          {t("remove_zone", { number: index + 1 })}
        </Button>
      </CardActions>
    </SectionPanel>
  );
}

export function DeliveryFields({ form, disabled, timeZone, locations, locationFeedback }: {
  form: UseFormReturn<DeliveryDraft>;
  disabled: boolean;
  timeZone: string | null;
  locations: LocationOption[];
  locationFeedback: ReactNode;
}) {
  const { t } = useTranslation("business", { keyPrefix: "ecommerce.delivery_settings" });
  const { control, formState: { errors }, getValues, setValue } = form;
  const hasPickup = useWatch({ control, name: "hasPickup" });
  const hasShipping = useWatch({ control, name: "hasShipping" });
  const zones = useFieldArray({ control, name: "zones", keyName: "fieldKey" });

  return (
    <>
      <SectionPanel variant="outlined" aria-label={t("calendar")}>
        <Typography component="h4" variant="subtitle1">{t("calendar")}</Typography>
        {timeZone && <Typography variant="body2" color="text.secondary">{t("time_zone", { timeZone })}</Typography>}
        {locationFeedback}
        <FieldGrid>
          <Controller control={control} name="locationId" render={({ field, fieldState }) => (
            <SelectSingleInput label={t("location")} options={locations} value={field.value || null} required
              disabled={disabled || locations.length === 0} error={Boolean(fieldState.error)}
              helperText={fieldState.error ? t("required_location") : undefined}
              onChange={value => field.onChange(value ?? "")} />
          )} />
          <EcommerceField control={control} name="cutoff" label={t("cutoff")} type="time" disabled={disabled} required />
        </FieldGrid>
        <EcommerceField control={control} name="businessDates" label={t("business_dates")}
          helperText={t("business_dates_hint")} multiline rows={4} disabled={disabled} required />
      </SectionPanel>

      <SectionPanel variant="outlined" aria-label={t("pickup_title")}>
        <Typography component="h4" variant="subtitle1">{t("pickup_title")}</Typography>
        <DeliverySwitch control={control} name="hasPickup" label={t("pickup_enabled")} disabled={disabled}
          onEnable={() => {
            if (!getValues("pickup.id")) setValue("pickup.id", crypto.randomUUID(), { shouldDirty: true });
          }} />
        {errors.hasPickup && <Alert severity="error">{t("required_method")}</Alert>}
        {hasPickup && (
          <>
            <EcommerceField control={control} name="pickup.instructions" label={t("pickup_instructions")}
              multiline rows={2} disabled={disabled} required />
            <MethodFields prefix="pickup" control={control} disabled={disabled} />
          </>
        )}
      </SectionPanel>

      <SectionPanel variant="outlined" aria-label={t("shipping_title")}>
        <Typography component="h4" variant="subtitle1">{t("shipping_title")}</Typography>
        <DeliverySwitch control={control} name="hasShipping" label={t("shipping_enabled")} disabled={disabled} />
        {hasShipping && (
          <>
            {zones.fields.map((zone, index) => (
              <ZoneFields key={zone.fieldKey} index={index} control={control}
                disabled={disabled} onRemove={() => zones.remove(index)} />
            ))}
            {errors.zones && zones.fields.length === 0 && <Alert severity="error">{t("invalid_zones")}</Alert>}
            <CardActions>
              <Button type="button" variant="outlined" disabled={disabled || zones.fields.length >= 100}
                onClick={() => zones.append(emptyDeliveryZone())}>{t("add_zone")}</Button>
            </CardActions>
          </>
        )}
      </SectionPanel>
    </>
  );
}
