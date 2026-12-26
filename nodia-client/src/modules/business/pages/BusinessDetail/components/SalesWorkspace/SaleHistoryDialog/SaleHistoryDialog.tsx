import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Box, Button, LinearProgress, Typography } from "@mui/material";
import PrintOutlined from "@mui/icons-material/PrintOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../components/BaseModal";
import QueryErrorAlert from "../../../../../../../components/QueryErrorAlert";
import useAuth from "../../../../../../../hooks/useAuth";
import { getSale } from "../../../../../infrastructure/salesServices";
import { demoSaleQueryOptions, notifySaleError, useDemoSalePort } from "../../../../../infrastructure/demoSalePort";
import { buildSaleRecordTicket, type SaleTicketModel } from "../../../../../infrastructure/saleTicket";
import { formatClp } from "../../../../../infrastructure/salesPolicies";
import type { Sale } from "../../../../../infrastructure/salesTypes";
import SaleTicket from "../SaleTicket";
import { DetailActions, DetailGrid, Facts } from "./styles";

interface Props {
  businessId: string;
  businessName?: string;
  record: Sale;
  open: boolean;
  titleId: string;
  cancelId: string;
  busy: boolean;
  cancelBlocked: boolean;
  pendingCancellation: boolean;
  onClose: () => void;
  onExited: () => void;
  onPrint: (sale: Sale, details: boolean) => void;
  onCancel: (sale: Sale) => void;
}

export default function SaleHistoryDialog({
  businessId, businessName, record, open, titleId, cancelId, busy, cancelBlocked,
  pendingCancellation, onClose, onExited, onPrint, onCancel,
}: Props) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const demo = useDemoSalePort();
  const { isSessionActive, user, sessionVersion } = useAuth();
  const title = useRef<HTMLSpanElement>(null);
  const enabled = open && (demo ? demo.isCurrent() : isSessionActive && Boolean(user?.id));
  const query = useQuery({
    queryKey: [...(demo ? ["demo"] : []), "business-sales", businessId, "detail", user?.id ?? "", sessionVersion, record.id],
    queryFn: async ({ signal }) => {
      const sale = await (demo ? demo.getSale(businessId, record.id, signal) : getSale(businessId, record.id, signal));
      if (sale.id !== record.id || sale.business_id !== businessId) throw new Error("sale_scope");
      return sale;
    },
    refetchOnMount: "always",
    enabled,
    ...(demo && demoSaleQueryOptions),
  });
  useEffect(() => { if (demo && query.error) notifySaleError(demo, query.error); }, [demo, query.error]);

  // Retain the last view during the exit animation, but never act on failed or stale reads.
  const sale = query.isError || (!enabled && open) ? undefined : query.data;
  const disabled = busy || !enabled || query.isFetching;
  const completed = sale?.status === "completed";
  const recordPayment = record.record_payment;
  const rowPayment = recordPayment && sale?.payments?.find(
    (payment) => payment.payment_method === recordPayment.payment_method && payment.amount === recordPayment.amount,
  );
  let ticket: SaleTicketModel | undefined;
  if (sale) {
    try { ticket = buildSaleRecordTicket({ sale, businessName, language: i18n.language }); }
    catch { /* A malformed snapshot cannot become a receipt. */ }
  }
  const date = sale?.completed_at ?? sale?.created_at;
  const dateLabel = date && new Date(date).toLocaleString(i18n.language, { timeZone: "America/Santiago" });

  const retry = async () => {
    if (!enabled) return;
    const origin = title.current?.ownerDocument.activeElement;
    const result = await query.refetch();
    const target = title.current;
    const focused = target?.ownerDocument.activeElement;
    if (result.isSuccess && target && (focused === origin || focused === target.ownerDocument.body ||
      focused === target.closest('[role="dialog"]'))) target.focus();
  };

  return <BaseModal open={open} size="lg" onClose={onClose} onExited={onExited} closeDisabled={busy}
    title={<span ref={title} id={titleId} tabIndex={-1}>{t("business:pos.sale_detail_title")}</span>}
    actions={sale && (completed || pendingCancellation) && <DetailActions>
      {completed && ticket && <>
        <Button variant="outlined" disabled={disabled || pendingCancellation} startIcon={<PrintOutlined />} onClick={() => onPrint(sale, false)}>
          {t("business:ticket.print_summary")}
        </Button>
        <Button variant="contained" disabled={disabled || pendingCancellation} startIcon={<PrintOutlined />} onClick={() => onPrint(sale, true)}>
          {t("business:ticket.print")}
        </Button>
      </>}
      <Button id={cancelId} variant="outlined" color={pendingCancellation ? "inherit" : "error"}
        disabled={disabled || cancelBlocked} onClick={() => onCancel(sale)}>
        {t(pendingCancellation ? "business:pos.review_cancellation" : sale.payment_method === "mixed"
          ? "business:pos.split_payment_cancel_transaction" : "business:pos.cancel_sale")}
      </Button>
    </DetailActions>}>
    <QueryErrorAlert isError={query.isError} isFetching={query.isFetching} onRetry={retry} retryVariant="outlined" />
    {query.isFetching && !query.isLoading && <LinearProgress sx={{ mb: 2, height: 2 }} />}
    <Skeleton loading={query.isLoading}>
      {sale ? <DetailGrid>
        <Box sx={{ display: "grid", gap: 2, minWidth: 0 }}>
          <Facts>
            <div><dt>{t("business:pos.sale_status")}</dt><dd>{t(`business:pos.status_${sale.status}`)}</dd></div>
            {dateLabel && <div><dt>{t("business:pos.date")}</dt><dd>{dateLabel} · America/Santiago</dd></div>}
            {rowPayment && <div><dt>{t("business:pos.split_payment_record")}</dt>
              <dd>{t(`business:pos.payment_${rowPayment.payment_method}`)} · {formatClp(rowPayment.amount, i18n.language)}</dd></div>}
            {sale.cancellation_reason && <div>
              <dt>{t("business:pos.cancellation_reason")}</dt><dd>{sale.cancellation_reason}</dd>
            </div>}
          </Facts>
          {pendingCancellation && <Alert severity="warning">{t("business:pos.pending")}</Alert>}
        </Box>
        {ticket ? <SaleTicket ticket={ticket} /> : <Alert severity="error">{t("business:ticket.preview_invalid")}</Alert>}
      </DetailGrid> : query.isLoading ? <Box sx={{ minHeight: 180 }}>
        <Typography aria-live="polite" variant="body2">{t("business:pos.sale_detail_loading")}</Typography>
      </Box> : null}
    </Skeleton>
  </BaseModal>;
}
