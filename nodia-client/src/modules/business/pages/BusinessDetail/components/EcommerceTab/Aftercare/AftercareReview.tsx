import { Divider, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Ref } from "react";
import { dateTime, money } from "../Operations/format";
import type { OrderDetail } from "../Operations/orderSchemas";
import type { RefundQuote } from "./aftercareCommands";
import { findRefund, findReturn } from "./aftercarePolicy";
import type { AftercareAction, AftercarePreview } from "./aftercarePolicy";
import { AftercareRows } from "./styles";

const reviewHeading = { scrollMarginTop: 8, overflowWrap: "anywhere" } as const;

export function AftercareReview({ order, action, preview, quote, headingRef }: {
  order: OrderDetail;
  action: AftercareAction;
  preview: AftercarePreview;
  quote: RefundQuote | null;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const { t, i18n } = useTranslation("business");
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const fmt = (amount: string) => money(amount, order.currency, locale);
  const when = (instant: string) => dateTime(instant, locale, order.delivery.promise.timeZone);
  const refund = action.kind === "observe" ? findRefund(order, action.refundId) : undefined;
  const closing = action.kind === "close_return" ? findReturn(order, action.returnId) : undefined;
  const products = new Map(order.lines.map(line => [line.orderLineId, line.title]));
  const reviewed = quote?.breakdown.lines.map(line => ({
    id: line.orderLineId, title: products.get(line.orderLineId) ?? line.orderLineId, quantity: line.quantity,
    amount: line.totalMinor,
  })) ?? preview.lines.map(line => ({
    id: line.id, title: line.title, quantity: line.quantity, amount: line.originalMinor,
  }));
  const lines = action.kind === "cancel"
    ? order.lines.map(line => ({ id: line.orderLineId, title: line.title, quantity: line.quantity, amount: line.totalMinor }))
    : reviewed;
  const effect = action.kind === "cancel" && ["paid", "partially_refunded", "refunded"].includes(order.paymentState)
    ? "cancel_paid" : action.kind;

  return (
    <Stack spacing={1.25} sx={{ overflowWrap: "anywhere" }}>
      <Typography ref={headingRef} tabIndex={-1} component="h3" variant="subtitle1" sx={{ ...reviewHeading, fontWeight: 600 }}>
        {t("business:ecommerce.aftercare_order_number", { number: order.orderNumber })}
      </Typography>
      <Typography variant="body2">{t("business:ecommerce.aftercare_effect_" + effect)}</Typography>
      {lines.length > 0 && (
        <AftercareRows>
          {lines.map(line => {
            const disposition = preview.lines.find(item => item.id === line.id)?.disposition;
            return (
              <li key={line.id}>
                <Typography variant="body2">
                  {t("business:ecommerce.aftercare_line_summary", {
                    quantity: line.quantity, title: line.title, amount: fmt(line.amount),
                  })}
                </Typography>
                {disposition && <Typography variant="caption" color="text.secondary">
                  {t("business:ecommerce.aftercare_" + (action.kind === "reject_remaining" ? "reject_without_stock" : disposition))}
                </Typography>}
              </li>
            );
          })}
        </AftercareRows>
      )}
      {closing && <AftercareRows>
        {closing.lines.map(line => <Typography key={line.returnLineId} component="li" variant="body2">
          {t("business:ecommerce.aftercare_counts", {
            title: products.get(line.orderLineId) ?? line.orderLineId, ...line,
          })}
        </Typography>)}
      </AftercareRows>}
      {quote && <>
        <Divider />
        <Typography variant="body2">
          {t("business:ecommerce.aftercare_quote_shipping", { amount: fmt(quote.breakdown.shippingMinor) })}
        </Typography>
        <Typography variant="body2">
          {t("business:ecommerce.aftercare_quote_tax", { amount: fmt(quote.breakdown.taxMinor) })}
        </Typography>
        <Typography variant="body2">
          {t("business:ecommerce.aftercare_quote_discount", { amount: fmt(quote.breakdown.discountMinor) })}
        </Typography>
        <Typography variant="body2">
          {t("business:ecommerce.aftercare_quote_net", { amount: fmt(quote.breakdown.netMinor) })}
        </Typography>
        <Typography sx={{ fontWeight: 700 }}>
          {t("business:ecommerce.aftercare_refund_total", { amount: fmt(quote.amount) })}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {t("business:ecommerce.aftercare_quote_expires", { instant: when(quote.expiresAt) })}
        </Typography>
      </>}
      {refund && <Typography sx={{ fontWeight: 700 }}>
        {t("business:ecommerce.aftercare_refund_total", { amount: fmt(refund.amount) })}
      </Typography>}
      {!quote && !refund && (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {t("business:ecommerce.aftercare_order_total", { amount: fmt(order.totalMinor) })}
        </Typography>
      )}
      {action.kind === "receive" && "occurredAt" in preview.body && typeof preview.body.occurredAt === "string" && (
        <Typography variant="body2">
          {t("business:ecommerce.aftercare_time_preview", { instant: when(preview.body.occurredAt) })}
        </Typography>
      )}
      {preview.reason && (
        <Typography variant="body2">
          {t("business:ecommerce.aftercare_reason_preview", { reason: preview.reason })}
        </Typography>
      )}
    </Stack>
  );
}
