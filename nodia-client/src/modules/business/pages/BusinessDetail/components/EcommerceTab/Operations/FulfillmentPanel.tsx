import { Alert, Button, Stack, Typography } from "@mui/material";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import DateTimeInput from "../../../../../../../components/inputs/DateTimeInput";
import { focusEcommerceError } from "../formErrors";
import { EcommerceField } from "../EcommerceField";
import { operationCommand } from "../infrastructure/operationServices";
import { storePath } from "../infrastructure/services";
import { CardActions, SectionPanel } from "../styles";
import type { StoreScope } from "../types";
import { dateTime } from "./format";
import { OperationDialog } from "./OperationDialog";
import { OrderFacts } from "./OrderFacts";
import { instant, orderReceipt, type FulfillmentAction, type OrderDetail } from "./orderSchemas";

const evidence = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;
const tracking = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const carrier = /^[^\s\p{Cc}\p{Cf}](?:[^\p{Cc}\p{Cf}]*[^\s\p{Cc}\p{Cf}])?$/u;
const fields = z.object({ carrier: z.string(), trackingCode: z.string(), trackingUrl: z.string(),
  occurredAt: z.string(), evidenceReference: z.string() });
type Fields = z.infer<typeof fields>;
function validate(action: FulfillmentAction) {
  return fields.superRefine((data, ctx) => {
    const invalid = (field: keyof Fields) => ctx.addIssue({ code: "custom", path: [field], message: "business:ecommerce.invalid_input" });
    if (action === "dispatch") {
      if (!carrier.test(data.carrier) || data.carrier.length > 80) invalid("carrier");
      if (!tracking.test(data.trackingCode)) invalid("trackingCode");
      if (data.trackingUrl && data.trackingUrl !== "https://tracking.example.test/track/" + data.trackingCode)
        invalid("trackingUrl");
    }
    if (action === "deliver" || action === "collect") {
      if (!instant.safeParse(data.occurredAt).success) invalid("occurredAt");
      if ((action === "collect" || data.evidenceReference) && !evidence.test(data.evidenceReference)) invalid("evidenceReference");
    }
  });
}

function payload(action: FulfillmentAction, fields: Fields, expectedVersion: string) {
  if (action === "dispatch") {
    const { carrier, trackingCode, trackingUrl } = fields;
    return { expectedVersion, carrier, trackingCode, ...(trackingUrl && { trackingUrl }) };
  }
  if (action !== "deliver" && action !== "collect") return { expectedVersion };
  const { occurredAt, evidenceReference } = fields;
  return { expectedVersion, occurredAt, ...(action === "collect"
    ? { verification: { kind: "manual", evidenceReference } } : evidenceReference ? { evidenceReference } : {}) };
}

export type OrderPanelProps = {
  scope: StoreScope;
  order: OrderDetail;
  busy: boolean;
  capabilities: readonly string[];
  onChanged: () => Promise<OrderDetail | null>;
};

function FulfillmentDialog({ scope, order, busy, capabilities, onChanged, action, onClose }: OrderPanelProps & {
  action: FulfillmentAction; onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const [version, setVersion] = useState(order.version);
  const supported = order.actions.includes(action);
  const formId = useId();
  const form = useForm<Fields>({
    resolver: zodResolver(validate(action)),
    defaultValues: { carrier: "", trackingCode: "", trackingUrl: "", occurredAt: "", evidenceReference: "" },
    mode: "onTouched",
  });
  const observed = action === "deliver" || action === "collect";
  const title = t("business:ecommerce.fulfillment_action." + action);
  const path = storePath(scope) + "/orders/" + order.orderId + "/fulfillment/" + action.replaceAll("_", "-");
  return (
    <OperationDialog scope={scope} title={title} disabled={busy || !capabilities.includes("orders:fulfill")}
      stale={version !== order.version} allowed={supported} successMessage="business:ecommerce.orders_fulfillment_saved"
      summary={<OrderFacts fields={[
        [t("business:ecommerce.orders_column.order"), t("business:ecommerce.order_number", { number: order.orderNumber })],
        [t("business:ecommerce.orders_column.fulfillmentState"), t("business:ecommerce.order_status." + order.fulfillmentState)],
        [t("business:ecommerce.operations_revision"), version],
      ]} />}
      request={async () => {
        if (!await form.trigger()) {
          focusEcommerceError(formId);
          return null;
        }
        return operationCommand(scope, path, payload(action, form.getValues(), version), orderReceipt,
          result => result.orderId === order.orderId && BigInt(result.version) > BigInt(version));
      }}
      onReview={async () => {
        const current = await onChanged();
        if (!current?.actions.includes(action)) return false;
        setVersion(current.version);
        return true;
      }}
      onSaved={() => { onClose(); void onChanged(); }} onClose={onClose}>
      {({ disabled, submit }) => (observed || action === "dispatch") && (
        <Stack component="form" id={formId} spacing={2} noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
          {action === "dispatch" && <>
            <EcommerceField control={form.control} name="carrier" label={t("business:ecommerce.orders_carrier")} required disabled={disabled} />
            <EcommerceField control={form.control} name="trackingCode" label={t("business:ecommerce.orders_tracking")} required disabled={disabled} />
            <EcommerceField control={form.control} name="trackingUrl" label={t("business:ecommerce.orders_tracking_url")}
              helperText={t("business:ecommerce.orders_tracking_help")} disabled={disabled} />
          </>}
          {observed && <>
            <Controller name="occurredAt" control={form.control} render={({ field, fieldState }) => (
              <DateTimeInput name={field.name} ref={field.ref} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
                disabled={disabled} label={t("business:ecommerce.orders_occurred")} timezone={order.delivery.promise.timeZone} required
                error={Boolean(fieldState.error)} helperText={fieldState.error && t("business:ecommerce.operations_invalid_date")} />
            )} />
            <CardActions>
              <Button variant="outlined" disabled={disabled} onClick={() => {
                form.setValue("occurredAt", new Date().toISOString(), { shouldValidate: true, shouldDirty: true });
              }}>{t("business:ecommerce.operations_use_now")}</Button>
            </CardActions>
            <EcommerceField control={form.control} name="evidenceReference" label={t("business:ecommerce.orders_evidence")}
              disabled={disabled} required={action === "collect"} />
          </>}
        </Stack>
      )}
    </OperationDialog>
  );
}

export function FulfillmentPanel(props: OrderPanelProps) {
  const { order, busy, capabilities } = props;
  const { t, i18n } = useTranslation("business");
  const [intent, setIntent] = useState<FulfillmentAction | null>(null);
  const { kind, promise, carrier, trackingCode, trackingUrl } = order.delivery;
  const window = t("business:ecommerce.orders_window_value", {
    from: dateTime(promise.startsAt, i18n.language, promise.timeZone),
    to: dateTime(promise.endsAt, i18n.language, promise.timeZone), zone: promise.timeZone,
  });
  const action = capabilities.includes("orders:fulfill") && order.actions.find(value => value !== "cancel");
  return (
    <SectionPanel variant="outlined">
      <Typography component="h4" variant="subtitle1">{t("business:ecommerce.orders_delivery")}</Typography>
      <OrderFacts fields={[
        [t("business:ecommerce.orders_method"), t("business:ecommerce.orders_delivery_kind." + kind)],
        [t("business:ecommerce.orders_column.fulfillmentState"), t("business:ecommerce.order_status." + order.fulfillmentState)],
        [t("business:ecommerce.orders_window"), window],
        [t("business:ecommerce.orders_carrier"), carrier],
        [t("business:ecommerce.orders_tracking"), trackingCode],
        [t("business:ecommerce.orders_tracking_url"), trackingUrl],
      ]} />
      {capabilities.includes("orders:fulfill") && !action && order.orderState === "attention_required" &&
        <Alert severity="warning">{t("business:ecommerce.orders_fulfillment_review")}</Alert>}
      {action && <CardActions>
        <Button variant="contained" disabled={busy} onClick={() => setIntent(action)}>
          {t("business:ecommerce.fulfillment_action." + action)}
        </Button>
      </CardActions>}
      {intent && <FulfillmentDialog {...props} action={intent} onClose={() => setIntent(null)} />}
    </SectionPanel>
  );
}
