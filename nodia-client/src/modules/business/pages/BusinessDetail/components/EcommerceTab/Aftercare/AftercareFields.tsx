import { Alert, Button, Checkbox, FormControlLabel, FormHelperText, Stack, Typography } from "@mui/material";
import { useId } from "react";
import { Controller, useWatch } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import DateTimeInput from "../../../../../../../components/inputs/DateTimeInput";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "../EcommerceField";
import {
  candidateLines, isShippingAdjustment, returnReasons, stockOptions,
} from "./aftercarePolicy";
import type { AftercareAction, AftercareContext, AftercareFields as Fields } from "./aftercarePolicy";
import { AftercareCard, AftercareRows } from "./styles";

export function AftercareFields({ context, action, form, disabled }: {
  context: AftercareContext;
  action: AftercareAction;
  form: UseFormReturn<Fields>;
  disabled: boolean;
}) {
  const { t } = useTranslation("business");
  const { order, capabilities } = context;
  const [returnId, quantities = {}, includeShipping] = useWatch({ control: form.control, name: ["returnId", "quantities", "includeShipping"] });
  const choices = candidateLines(order, action, returnId);
  const shippingIssueId = useId();
  const shippingAvailable = order.refundAvailability?.shipping === true;
  const shippingIssue = includeShipping && !shippingAvailable;
  const shippingOnly = action.kind === "quote" && isShippingAdjustment({ quantities, includeShipping });
  const dispositions = stockOptions(action, capabilities)
    .map(value => ({ value, label: t("business:ecommerce.aftercare_" + value) }));
  const lineIssue = form.formState.errors.root?.lines?.message;
  const visibleLines = new Set(choices.map(line => line.id));
  const missingLines = Object.keys(quantities).filter(id => quantities[id]?.trim() && !visibleLines.has(id));

  return (
    <Stack spacing={2}>
      {action.kind === "open_return" && (order.orderState === "cancellation_pending"
        ? <Typography>{t("business:ecommerce.aftercare_reason_cancellation")}</Typography>
        : <Controller name="reasonKind" control={form.control} render={({ field, fieldState }) => (
          <SelectSingleInput label={t("business:ecommerce.aftercare_reason_kind")} required fullWidth disabled={disabled}
            options={returnReasons.filter(value => value !== "cancellation").map(value => ({
              value, label: t("business:ecommerce.aftercare_reason_" + value),
            }))}
            value={field.value || null} onChange={value => field.onChange(value ?? "")}
            error={!!fieldState.error} helperText={fieldState.error?.message && t(fieldState.error.message)} />
        )} />)}
      {action.kind === "quote" && order.returns && order.returns.length > 0 && (
        <Controller name="returnId" control={form.control} render={({ field, fieldState }) => (
          <SelectSingleInput label={t("business:ecommerce.aftercare_link_return")} clearable fullWidth disabled={disabled}
            options={order.returns?.map(item => ({
              value: item.returnId,
              label: t("business:ecommerce.aftercare_return_choice", { id: item.returnId }),
            })) ?? []}
            value={field.value || null}
            onChange={value => {
              field.onChange(value ?? "");
              const valid = new Set(candidateLines(order, action, value ?? "").map(line => line.id));
              for (const id of Object.keys(quantities)) {
                if (!valid.has(id)) form.setValue(("quantities." + id) as `quantities.${string}`, "");
              }
              form.clearErrors("quantities");
            }}
            error={!!fieldState.error} helperText={fieldState.error?.message && t(fieldState.error.message)} />
        )} />
      )}
      {action.kind === "receive" && <Controller name="occurredAt" control={form.control} render={({ field, fieldState }) => (
        <Stack spacing={1}>
          <DateTimeInput name={field.name} label={t("business:ecommerce.aftercare_received_at")}
            value={field.value} onChange={field.onChange} onBlur={field.onBlur} timezone={order.delivery.promise.timeZone}
            required disabled={disabled} error={!!fieldState.error}
            helperText={fieldState.error?.message && t(fieldState.error.message)} />
          <Button type="button" variant="outlined" disabled={disabled}
            sx={{ alignSelf: { sm: "flex-start" }, minHeight: 44 }}
            onClick={() => form.setValue("occurredAt", new Date().toISOString(), { shouldValidate: true })}>
            {t("business:ecommerce.aftercare_use_current_time")}
          </Button>
        </Stack>
      )} />}
      {choices.length > 0 && (
        <Stack spacing={1}>
          <Typography variant="body2" color="text.secondary">{t("business:ecommerce.aftercare_quantity_prompt")}</Typography>
          <AftercareRows>
            {choices.map(line => (
              <AftercareCard key={line.id}>
                <Stack spacing={0.5}>
                  <Typography component="span" sx={{ fontWeight: 600 }}>{line.title}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t("business:ecommerce.aftercare_line_limit", { max: line.max })}
                  </Typography>
                </Stack>
                <EcommerceField name={("quantities." + line.id) as `quantities.${string}`} control={form.control} inputMode="numeric"
                  label={t("business:ecommerce.aftercare_line_quantity", { title: line.title })} disabled={disabled} />
                {dispositions.length > 0 && <Controller name={("dispositions." + line.id) as `dispositions.${string}`} control={form.control}
                  render={({ field, fieldState }) => (
                    <SelectSingleInput options={dispositions} value={field.value || null} disabled={disabled}
                      label={t("business:ecommerce.aftercare_line_disposition", { title: line.title })}
                      onChange={value => field.onChange(value ?? "")} fullWidth
                      error={!!fieldState.error} helperText={fieldState.error?.message && t(fieldState.error.message)} />
                  )} />}
              </AftercareCard>
            ))}
          </AftercareRows>
        </Stack>
      )}
      {(lineIssue || missingLines.length > 0) && <Alert severity="error" tabIndex={-1}>
        {t(lineIssue ?? "business:ecommerce.aftercare_review_lines")}
        {missingLines.length > 0 && (
          <Button type="button" color="inherit" variant="outlined" disabled={disabled} sx={{ display: "block", mt: 1 }}
            onClick={() => {
              for (const id of missingLines) form.setValue(("quantities." + id) as `quantities.${string}`, "");
              form.clearErrors("quantities");
              form.clearErrors("root");
            }}>
            {t("business:ecommerce.aftercare_clear_missing_lines")}
          </Button>
        )}
      </Alert>}
      {action.kind === "quote" && (shippingAvailable || includeShipping) && (
        <Controller name="includeShipping" control={form.control} render={({ field }) => (
          <Stack>
            <FormControlLabel
              control={<Checkbox disabled={disabled} checked={field.value} name={field.name}
                onChange={(_, checked) => field.onChange(checked)}
                slotProps={{ input: { ref: field.ref, "aria-invalid": shippingIssue || undefined,
                  "aria-describedby": shippingIssue ? shippingIssueId : undefined } }} />}
              label={t("business:ecommerce.aftercare_include_shipping")} />
            {shippingIssue && <FormHelperText error id={shippingIssueId}>
              {t("business:ecommerce.aftercare_shipping_ineligible")}
            </FormHelperText>}
          </Stack>
        )} />
      )}
      {shippingOnly && shippingAvailable && <Alert severity="info">{t("business:ecommerce.aftercare_shipping_adjustment")}</Alert>}
      {action.kind !== "receive" && !shippingOnly && (
        <EcommerceField name="reason" control={form.control} required fullWidth disabled={disabled}
          label={t("business:ecommerce.reason")} />
      )}
    </Stack>
  );
}
