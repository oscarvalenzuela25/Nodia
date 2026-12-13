import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { money } from "../Operations/format";
import type { OrderDetail } from "../Operations/orderSchemas";
import type { StoreScope } from "../types";
import { AftercareDialog } from "./AftercareDialog";
import { actionAvailable } from "./aftercarePolicy";
import type { AftercareAction } from "./aftercarePolicy";
import type { AftercareReceipt } from "./aftercareCommands";
import { ActionRow, AftercareCard, AftercareRows } from "./styles";

type Props = {
  scope: StoreScope;
  order: OrderDetail;
  busy: boolean;
  capabilities: readonly string[];
  onChanged: () => Promise<OrderDetail | null>;
};

export function OrderAftercare({ scope, order, busy, capabilities, onChanged }: Props) {
  const { t, i18n } = useTranslation("business");
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const heading = useRef<HTMLHeadingElement>(null);
  const [action, setAction] = useState<AftercareAction>();
  const [updating, setUpdating] = useState(false);
  const [observation, setObservation] = useState<{ refundId: string; version: string }>();
  const context = { order, capabilities };
  const returns = capabilities.includes("returns:manage") ? order.returns : undefined;
  const refunds = capabilities.some(capability => capability === "refunds:manage" || capability === "refunds:reconcile")
    ? order.refunds : undefined;
  const disabled = busy || updating;
  const titleById = new Map(order.lines.map(line => [line.orderLineId, line.title]));

  const button = (intent: AftercareAction) => actionAvailable(context, intent) ? (
    <Button key={intent.kind} variant="outlined" disabled={disabled}
      color={intent.kind === "cancel" ? "error" : "primary"} onClick={() => setAction(intent)}>
      {t("business:ecommerce.aftercare_" + intent.kind)}
    </Button>
  ) : null;
  const quickActions = [
    button({ kind: "cancel" }), button({ kind: "open_return" }), button({ kind: "quote" }),
  ].filter(action => action !== null);

  const saved = async (receipt: AftercareReceipt) => {
    if ("observationId" in receipt) setObservation({ refundId: receipt.refundId, version: receipt.version });
    setAction(undefined);
    setUpdating(true);
    try {
      await onChanged().catch(() => null);
    } finally {
      setUpdating(false);
      heading.current?.focus();
    }
  };

  return (
    <Stack spacing={2} aria-busy={disabled} sx={{ minWidth: 0 }}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }} ref={heading} tabIndex={-1}>
        {t("business:ecommerce.aftercare_title")}
      </Typography>
      {order.orderState === "cancellation_pending" && (
        <Alert severity="warning">
          {t("business:ecommerce.aftercare_cancellation_pending")}
        </Alert>
      )}
      {quickActions.length > 0 && <ActionRow>{quickActions}</ActionRow>}
      {returns && (
        <Stack component="section" spacing={1}>
          <Typography component="h4" variant="subtitle2">{t("business:ecommerce.aftercare_returns")}</Typography>
          {!returns.length && <Typography variant="body2" color="text.secondary">
            {t("business:ecommerce.aftercare_no_returns")}
          </Typography>}
          <AftercareRows>
            {returns.map(item => <AftercareCard key={item.returnId}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap
                sx={{ alignItems: { xs: "flex-start", sm: "center" } }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("business:ecommerce.aftercare_return_choice", {
                  id: item.returnId,
                })}</Typography>
                <Chip size="small" variant="outlined" label={t("business:ecommerce.aftercare_return_" + item.state)} />
              </Stack>
              <AftercareRows>
                {item.lines.map(line => <Typography key={line.returnLineId} component="li" variant="body2">
                  {t("business:ecommerce.aftercare_counts", {
                    title: titleById.get(line.orderLineId) ?? line.orderLineId, ...line,
                  })}
                </Typography>)}
              </AftercareRows>
              <ActionRow>
                {button({ kind: "receive", returnId: item.returnId })}
                {button({ kind: "resolve_inspection", returnId: item.returnId })}
                {button({ kind: "reject_remaining", returnId: item.returnId })}
                {button({ kind: "close_return", returnId: item.returnId })}
              </ActionRow>
            </AftercareCard>)}
          </AftercareRows>
        </Stack>
      )}
      {refunds && (
        <Stack component="section" spacing={1}>
          <Typography component="h4" variant="subtitle2">{t("business:ecommerce.aftercare_refunds")}</Typography>
          {!refunds.length && <Typography variant="body2" color="text.secondary">
            {t("business:ecommerce.aftercare_no_refunds")}
          </Typography>}
          <AftercareRows>
            {refunds.map(refund => {
              const scheduled = observation?.refundId === refund.refundId && BigInt(refund.version) <= BigInt(observation.version);
              return (
                <AftercareCard key={refund.refundId}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap
                    sx={{ alignItems: { xs: "flex-start", sm: "center" } }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{money(refund.amount, refund.currency, locale)}</Typography>
                    <Chip size="small" variant="outlined"
                      label={t("business:ecommerce.aftercare_refund_" + refund.status)} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">{refund.refundId}</Typography>
                  {scheduled
                    ? <Typography role="status" variant="body2" color="text.secondary">
                        {t("business:ecommerce.aftercare_observation_admitted")}
                      </Typography>
                    : <ActionRow>{button({ kind: "observe", refundId: refund.refundId })}</ActionRow>}
                </AftercareCard>
              );
            })}
          </AftercareRows>
        </Stack>
      )}
      {!returns && !refunds && !quickActions.length &&
        order.orderState !== "cancellation_pending" && (
          <Typography variant="body2" color="text.secondary">{t("business:ecommerce.aftercare_no_actions")}</Typography>
        )}
      {action && <AftercareDialog scope={scope} action={action} context={context} busy={disabled}
        onReviewCurrent={onChanged} onSaved={receipt => { void saved(receipt); }} onClose={() => setAction(undefined)} />}
    </Stack>
  );
}
