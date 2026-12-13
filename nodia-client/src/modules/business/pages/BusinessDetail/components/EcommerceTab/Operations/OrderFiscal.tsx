import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { focusEcommerceError } from "../formErrors";
import { EcommerceField } from "../EcommerceField";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { operationCommand, operationRead } from "../infrastructure/operationServices";
import { isEcommerceAccessError, storePath } from "../infrastructure/services";
import { CardActions, SectionPanel } from "../styles";
import type { OrderPanelProps } from "./FulfillmentPanel";
import { OperationDialog } from "./OperationDialog";
import { OrderFacts } from "./OrderFacts";
import { dateTime, money } from "./format";
import { fiscal, fiscalReceipt, type FiscalItem } from "./communicationSchemas";
import { instant } from "./orderSchemas";

const invalid = { error: "business:ecommerce.invalid_input" };
const reference = z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/, invalid);
const issueTime = z.string().trim().regex(/^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/, invalid)
  .refine(value => instant.safeParse(value).success, invalid);

function fiscalForm(dte: boolean) {
  return z.object({
    evidenceReference: reference, issuedAt: issueTime,
    identifier: dte ? z.string().trim().regex(/^[1-9]\d{0,9}$/, invalid) : reference,
  });
}

function RegisterDialog({ scope, order, path, initial, current, version, refresh, busy, permitted, onClose }: {
  scope: OrderPanelProps["scope"]; order: OrderPanelProps["order"]; path: string; version: string;
  initial: FiscalItem; current?: FiscalItem; busy: boolean; permitted: boolean;
  refresh: () => Promise<{ item: FiscalItem; version: string } | undefined>; onClose: () => void;
}) {
  const { t, i18n } = useTranslation("business");
  const [reviewed, setReviewed] = useState({ item: initial, version });
  const item = reviewed.item;
  const dte = item.kind === "receipt" || item.kind === "credit_note";
  const schema = fiscalForm(dte);
  const formId = useId();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { identifier: "", issuedAt: "", evidenceReference: "" },
    mode: "onTouched" });
  const safeToRegister = Boolean(current?.canRegister && current.kind === item.kind && current.issuerTaxId === item.issuerTaxId);
  return (
    <OperationDialog scope={scope} title={t("business:ecommerce.fiscal_record")} disabled={busy || !permitted}
      stale={version !== reviewed.version} allowed={safeToRegister}
      summary={<OrderFacts fields={[
        [t("business:ecommerce.orders_column.order"), t("business:ecommerce.order_number", { number: order.orderNumber })],
        [t("business:ecommerce.fiscal_type"), item.kind && t("business:ecommerce.fiscal_kind." + item.kind)],
        [t("business:ecommerce.fiscal_issuer"), item.issuerTaxId],
        [t("business:ecommerce.orders_column.total"), money(item.totalMinor, item.currency, i18n.language)],
        [t("business:ecommerce.fiscal_refund"), item.refundId],
        [t("business:ecommerce.operations_revision"), reviewed.version],
      ]} />}
      successMessage="business:ecommerce.fiscal_saved" request={async () => {
        if (!await form.trigger()) {
          focusEcommerceError(formId);
          return null;
        }
        const { identifier, evidenceReference, issuedAt } = schema.parse(form.getValues());
        return operationCommand(scope, path, {
          expectedVersion: reviewed.version, kind: item.kind, issuerTaxId: item.issuerTaxId, totalMinor: item.totalMinor,
          evidenceReference, issuedAt, ...(dte ? { folio: identifier } : { externalReference: identifier }),
          ...(item.refundId && { refundId: item.refundId }),
        }, fiscalReceipt, receipt => receipt.obligationId === item.obligationId && receipt.version === reviewed.version);
      }}
      onReview={async () => {
        const latest = await refresh();
        if (!latest?.item.canRegister || latest.item.kind !== item.kind || latest.item.issuerTaxId !== item.issuerTaxId) return false;
        setReviewed(latest);
        return true;
      }}
      onSaved={() => { onClose(); void refresh(); }} onClose={onClose}>
      {({ disabled, submit }) => (
        <Stack component="form" id={formId} spacing={2} noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
          <EcommerceField control={form.control} name="identifier"
            label={t(dte ? "business:ecommerce.fiscal_folio" : "business:ecommerce.fiscal_external")} required disabled={disabled} />
          <EcommerceField control={form.control} name="issuedAt" label={t("business:ecommerce.fiscal_issued")} required
            helperText={t("business:ecommerce.fiscal_issued_format")} disabled={disabled} />
          <EcommerceField control={form.control} name="evidenceReference" label={t("business:ecommerce.orders_evidence")}
            required disabled={disabled} />
        </Stack>
      )}
    </OperationDialog>
  );
}

export function OrderFiscal({ scope, order, busy, capabilities }: OrderPanelProps) {
  const { t, i18n } = useTranslation("business");
  const [selected, select] = useState<{ item: FiscalItem; version: string } | null>(null);
  const path = storePath(scope) + "/orders/" + order.orderId + "/fiscal-documents";
  const query = useOperationQuery(scope, ["fiscal", order.orderId], capabilities.includes("fiscal:read"), async signal => {
    const page = await operationRead(scope, path, {}, signal, fiscal);
    if (page.orderId !== order.orderId) throw new Error("Fiscal projection belongs to another order");
    return page;
  });
  const page = isEcommerceAccessError(query.error) ? undefined : query.data;
  const canWrite = capabilities.includes("fiscal:register");
  const disabled = busy || query.isFetching || query.isError;
  const when = (value: string | null) => value && dateTime(value, i18n.language, order.delivery.promise.timeZone);
  const amount = (value: string | null, item: FiscalItem) => value === null ? null : money(value, item.currency, i18n.language);

  return (
    <Stack spacing={2}>
      <StoreReadFeedback error={query.error} fetching={query.isFetching} loading={query.isLoading} retry={query.refetch} />
      {page?.items.length === 0 && <Alert severity="info">{t("business:ecommerce.fiscal_empty")}</Alert>}
      {page?.items.map(item => (
        <SectionPanel variant="outlined" key={item.obligationId}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography component="h4" variant="subtitle1">
              {item.kind ? t("business:ecommerce.fiscal_kind." + item.kind) : t("business:ecommerce.fiscal_unknown")}
            </Typography>
            <Chip size="small" variant="outlined" label={t("business:ecommerce.fiscal_status." + item.status)}
              color={item.status === "documented" ? "success" : item.status === "in_review" ? "warning" : "default"} />
          </Stack>
          <OrderFacts fields={[
            [t("business:ecommerce.orders_column.total"), amount(item.totalMinor, item)],
            [t("business:ecommerce.orders_amounts.netMinor"), amount(item.netMinor, item)],
            [t("business:ecommerce.orders_amounts.taxMinor"), amount(item.taxMinor, item)],
            [t("business:ecommerce.fiscal_issuer"), item.issuerTaxId],
            [t("business:ecommerce.fiscal_folio"), item.folio],
            [t("business:ecommerce.fiscal_external"), item.externalReference],
            [t("business:ecommerce.orders_evidence"), item.evidenceReference],
            [t("business:ecommerce.fiscal_refund"), item.refundId],
            [t("business:ecommerce.fiscal_original"), item.baseDocumentId],
            [t("business:ecommerce.fiscal_due"), when(item.dueAt)],
            [t("business:ecommerce.fiscal_issued"), when(item.issuedAt)],
            [t("business:ecommerce.notices_delivered"), when(item.deliveredAt)],
            [t("business:ecommerce.notices_source"), item.sourceEventId],
            [t("business:ecommerce.fiscal_quality"), item.quality &&
              t("business:ecommerce.fiscal_label." + item.quality, { defaultValue: item.quality })],
            [t("business:ecommerce.fiscal_record_origin"), item.source &&
              t("business:ecommerce.fiscal_label." + item.source, { defaultValue: item.source })],
            [t("business:ecommerce.operations_next_action"), item.nextAction &&
              t("business:ecommerce.fiscal_next." + item.nextAction, { defaultValue: item.nextAction })],
          ]} />
          {canWrite && item.canRegister && <CardActions>
            <Button variant="outlined" disabled={disabled} onClick={() => select({ item, version: page.version })}>
              {t("business:ecommerce.fiscal_record")}
            </Button>
          </CardActions>}
        </SectionPanel>
      ))}
      {selected && <RegisterDialog scope={scope} order={order} path={path} initial={selected.item}
        version={page?.version ?? selected.version} current={page?.items.find(item => item.obligationId === selected.item.obligationId)}
        busy={disabled} permitted={canWrite} onClose={() => select(null)}
        refresh={async () => {
          const updated = await query.refetch();
          const item = updated.data?.items.find(row => row.obligationId === selected.item.obligationId);
          return !updated.isError && updated.data && item ? { item, version: updated.data.version } : undefined;
        }} />}
    </Stack>
  );
}
