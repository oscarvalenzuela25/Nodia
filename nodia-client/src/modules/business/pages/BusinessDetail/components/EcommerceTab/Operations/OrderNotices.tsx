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
import { CursorControls } from "./CursorControls";
import { dateTime } from "./format";
import { notices, resendReceipt, type Notice } from "./communicationSchemas";

const reasonSchema = z.object({
  reason: z.string().trim().max(500).regex(/^(?!.*\p{Cc})(?=.*\S).+$/u,
    { error: "business:ecommerce.invalid_input" }),
});

function ResendDialog({ scope, order, selected, current, refresh, busy, canWrite, onClose }: {
  scope: OrderPanelProps["scope"]; order: OrderPanelProps["order"]; selected: Notice; current?: Notice;
  refresh: () => Promise<Notice | undefined>; busy: boolean; canWrite: boolean; onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const [snapshot, setSnapshot] = useState(selected);
  const formId = useId();
  const form = useForm({ resolver: zodResolver(reasonSchema), defaultValues: { reason: "" }, mode: "onTouched" });
  const path = storePath(scope) + "/orders/" + order.orderId + "/notifications/" + selected.notificationId + "/resend";
  return (
    <OperationDialog scope={scope} title={t("business:ecommerce.notices_resend")} disabled={busy || !canWrite}
      allowed={current?.canResend === true} stale={current?.version !== snapshot.version}
      summary={<OrderFacts fields={[
        [t("business:ecommerce.orders_column.order"), t("business:ecommerce.order_number", { number: order.orderNumber })],
        [t("business:ecommerce.notices_kind"), t("business:ecommerce.notice_kind." + snapshot.kind)],
        [t("business:ecommerce.notices_recipient"), snapshot.recipient],
        [t("business:ecommerce.operations_revision"), snapshot.version],
      ]} />}
      successMessage="business:ecommerce.notices_queued"
      request={async () => {
        if (!await form.trigger()) {
          focusEcommerceError(formId);
          return null;
        }
        return operationCommand(scope, path, { expectedVersion: snapshot.version, reason: form.getValues("reason").trim() },
          resendReceipt, result => result.notificationId === selected.notificationId && BigInt(result.version) > BigInt(snapshot.version));
      }}
      onReview={async () => {
        const latest = await refresh();
        if (!latest?.canResend) return false;
        setSnapshot(latest);
        return true;
      }}
      onSaved={() => { onClose(); void refresh(); }} onClose={onClose}>
      {({ disabled, submit }) => (
        <Stack component="form" id={formId} noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
          <EcommerceField control={form.control} name="reason" label={t("business:ecommerce.reason")} disabled={disabled} required />
        </Stack>
      )}
    </OperationDialog>
  );
}

export function OrderNotices({ scope, order, busy, capabilities }: OrderPanelProps) {
  const { t, i18n } = useTranslation("business");
  const [pages, setPages] = useState<string[]>([]);
  const [selected, select] = useState<Notice | null>(null);
  const cursor = pages.at(-1);
  const path = storePath(scope) + "/orders/" + order.orderId + "/notifications";
  const query = useOperationQuery(scope, ["notifications", order.orderId, cursor], capabilities.includes("notifications:read"),
    signal => operationRead(scope, path, { cursor, limit: 10 }, signal, notices), page => page.items.some(
      item => ["queued", "sending", "submitted", "uncertain"].includes(item.status) && item.reason !== "REVIEW_REQUIRED"));
  const page = isEcommerceAccessError(query.error) ? undefined : query.data;
  const readOnly = capabilities.includes("notifications:resend") === false;
  const disabled = busy || query.isFetching || query.isError;
  const when = (value: string) => dateTime(value, i18n.language, order.delivery.promise.timeZone);
  return (
    <Stack spacing={2}>
      <StoreReadFeedback error={query.error} fetching={query.isFetching} loading={query.isLoading} retry={query.refetch} />
      {page?.items.length === 0 && <Alert severity="info">{t("business:ecommerce.notices_empty")}</Alert>}
      {page?.items.map(notice => (
        <SectionPanel variant="outlined" key={notice.notificationId}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography component="h4" variant="subtitle1">{t("business:ecommerce.notice_kind." + notice.kind)}</Typography>
            <Chip size="small" variant="outlined" label={t("business:ecommerce.notice_status." + notice.status)}
              color={notice.status === "delivered" ? "success" : notice.status === "bounced" || notice.status === "failed" ? "warning" : "default"} />
          </Stack>
          <OrderFacts fields={[
            [t("business:ecommerce.notices_recipient"), notice.recipient],
            [t("business:ecommerce.orders_created"), when(notice.occurredAt)],
            [t("business:ecommerce.notices_delivered"), notice.deliveredAt && when(notice.deliveredAt)],
            [t("business:ecommerce.notices_source"), notice.sourceEventId],
            [t("business:ecommerce.notices_attempts"), notice.attempts],
            [t("business:ecommerce.operations_next_action"), notice.nextAction &&
              t("business:ecommerce.notice_next." + notice.nextAction, { defaultValue: notice.nextAction })],
            [t("business:ecommerce.reason"), notice.reason &&
              t("business:ecommerce.notice_reason." + notice.reason, { defaultValue: notice.reason })],
          ]} />
          {!readOnly && notice.canResend && <CardActions>
            <Button variant="outlined" disabled={disabled} onClick={() => select(notice)}>{t("business:ecommerce.notices_resend")}</Button>
          </CardActions>}
        </SectionPanel>
      ))}
      <CursorControls page={1 + pages.length} next={Boolean(page?.nextCursor)} busy={disabled}
        onPrevious={() => setPages(value => value.slice(0, -1))}
        onNext={() => { if (page?.nextCursor) setPages([...pages, page.nextCursor]); }} />
      {selected && <ResendDialog scope={scope} order={order} selected={selected} busy={disabled} canWrite={!readOnly}
        current={page?.items.find(row => row.notificationId === selected.notificationId)}
        refresh={async () => {
          const updated = await query.refetch();
          return updated.isError ? undefined : updated.data?.items.find(row => row.notificationId === selected.notificationId);
        }}
        onClose={() => select(null)} />}
    </Stack>
  );
}
