import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Stack, Typography } from "@mui/material";
import { useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import DateInput from "../../../../../../../components/inputs/DateInput";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { focusEcommerceError } from "../formErrors";
import { EcommerceField } from "../EcommerceField";
import { CardActions, FieldGrid } from "../styles";
import { emptyOrderFilters, orderFilterForm, orderFilters, type OrderFilterForm } from "./orderFilterValues";
import { fulfillmentStates, orderStates, paymentStates } from "./orderSchemas";

const selects = { orderState: orderStates, paymentState: paymentStates, fulfillmentState: fulfillmentStates } as const;
type Mode = keyof typeof selects;
const axes: readonly Mode[] = ["orderState", "paymentState", "fulfillmentState"];

export function OrderFilters({ initial, timeZone, busy, apply, reset }: {
  initial: OrderFilterForm; timeZone: string; busy: boolean;
  apply: (values: OrderFilterForm, filters: ReturnType<typeof orderFilters>) => void;
  reset: () => void;
}) {
  const { t } = useTranslation("business");
  const formId = useId();
  const form = useForm({ resolver: zodResolver(orderFilterForm), defaultValues: initial, mode: "onTouched" });
  return (
    <Stack component="form" id={formId} role="search" aria-label={t("business:ecommerce.orders_filters")} spacing={2} noValidate
      onSubmit={event => {
        void form.handleSubmit(values => {
          if (busy) return;
          let filters: ReturnType<typeof orderFilters>;
          try {
            filters = orderFilters(values, timeZone);
          } catch {
            form.setError("through", { message: "business:ecommerce.operations_invalid_date" });
            focusEcommerceError(formId);
            return;
          }
          apply(values, filters);
        }, () => focusEcommerceError(formId))(event);
      }}>
      <FieldGrid>
        <EcommerceField control={form.control} name="orderNumber" label={t("business:ecommerce.orders_reference")}
          disabled={busy} inputMode="numeric" />
        {axes.map(axis => <Controller key={axis} name={axis} control={form.control} render={({ field }) =>
          <SelectSingleInput label={t("business:ecommerce.orders_column." + axis)} value={field.value || null}
            placeholder={t("business:ecommerce.operations_all")} disabled={busy} searchable={false}
            options={Array.from(selects[axis], value => ({ value, label: t("business:ecommerce.order_status." + value) }))}
            onChange={value => {
              if (value === null || selects[axis].some(option => option === value)) field.onChange(value ?? "");
            }} />} />)}
        {(["from", "through"] as const).map(name => (
          <Controller key={name} name={name} control={form.control} render={({ field, fieldState }) => (
            <DateInput name={field.name} ref={field.ref} value={field.value} disabled={busy}
              onChange={field.onChange} onBlur={field.onBlur} label={t("business:ecommerce.operations_" + name)}
              error={!!fieldState.error} helperText={fieldState.error &&
                t("business:ecommerce.operations_invalid_date")} />
          )} />
        ))}
      </FieldGrid>
      <Typography variant="caption" color="text.secondary">
        {t("business:ecommerce.operations_timezone", { zone: timeZone })}
      </Typography>
      <CardActions>
        <Button type="submit" variant="contained" disabled={busy}>{t("business:ecommerce.orders_apply")}</Button>
        <Button type="button" variant="outlined" disabled={busy} onClick={() => { form.reset(emptyOrderFilters); reset(); }}>
          {t("business:ecommerce.orders_clear")}
        </Button>
      </CardActions>
    </Stack>
  );
}
