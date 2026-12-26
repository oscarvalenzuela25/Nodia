import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, GlobalStyles, Stack } from "@mui/material";
import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import { StoreWriteFeedback } from "../StoreWriteFeedback";
import { focusEcommerceError } from "../formErrors";
import { useEcommerceWrite } from "../hooks/useEcommerceWrite";
import type { EcommerceCommand, StoreScope } from "../types";
import type { OrderDetail } from "../Operations/orderSchemas";
import { AftercareFields } from "./AftercareFields";
import { AftercareReview } from "./AftercareReview";
import { aftercareCommand, confirmRefundCommand } from "./aftercareCommands";
import type { AftercareReceipt, RefundQuote } from "./aftercareCommands";
import {
  actionAvailable, aftercareForm, aftercarePreview, currentVersion, emptyAftercareFields, hasActionGrant,
} from "./aftercarePolicy";
import type { AftercareAction, AftercareContext, AftercareFields as Fields, AftercarePreview } from "./aftercarePolicy";
import { aftercareNotificationStyles } from "./styles";

export type AftercareDialogProps = {
  scope: StoreScope;
  context: AftercareContext;
  action: AftercareAction;
  busy: boolean;
  onReviewCurrent: () => Promise<OrderDetail | null>;
  onSaved: (result: AftercareReceipt) => void;
  onClose: () => void;
};

export function AftercareDialog({ scope, context, action, busy, onReviewCurrent, onSaved, onClose }: AftercareDialogProps) {
  const { t } = useTranslation("business");
  const { order } = context;
  const formId = useId();
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const quoteDraft = useRef<AftercarePreview | null>(null);
  const committing = useRef(false);
  const [version, setVersion] = useState(() => currentVersion(order, action));
  const [review, setReview] = useState<AftercarePreview | null>(null);
  const [quote, setQuote] = useState<RefundQuote | null>(null);
  const [expired, setExpired] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const form = useForm<Fields>({
    resolver: zodResolver(aftercareForm(context, action)), defaultValues: emptyAftercareFields, mode: "onTouched",
  });
  const successMessage = action.kind === "quote" ? (quote ? "refund_admitted" : "quote_ready")
    : action.kind === "observe" ? "observation_admitted" : action.kind === "cancel" ? "cancellation_saved" : "saved";
  const write = useEcommerceWrite<AftercareReceipt>(scope, "business:ecommerce.aftercare_" + successMessage);
  const granted = hasActionGrant(context, action) &&
    (!review?.lines.some(line => line.disposition === "restock") || context.capabilities.includes("inventory:restock"));
  const eligible = actionAvailable(context, action);
  const stale = version !== currentVersion(order, action) || write.error.code === "VERSION_CONFLICT"
    || write.error.code === "REFUND_QUOTE_CHANGED" || Boolean(quote && expired === quote.refundQuoteId);
  const blocked = busy || refreshing || write.pending || write.disabled || !granted;

  useEffect(() => {
    if (review) reviewHeading.current?.focus();
  }, [review]);

  useEffect(() => {
    if (!quote) return;
    const timer = window.setTimeout(() => setExpired(quote.refundQuoteId),
      Math.max(0, Date.parse(quote.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [quote]);

  async function refresh() {
    setRefreshing(true);
    setRefreshFailed(false);
    const fresh = await onReviewCurrent().catch(() => null);
    if (fresh?.orderId === order.orderId) {
      setVersion(currentVersion(fresh, action));
      setReview(null);
      setQuote(null);
      write.clearError();
    } else {
      setRefreshFailed(true);
    }
    setRefreshing(false);
  }

  async function commit(command?: EcommerceCommand<AftercareReceipt>, draft?: AftercarePreview) {
    if (committing.current) return;
    committing.current = true;
    try {
      if (draft) quoteDraft.current = draft;
      const result = command ? await write.save(command) : await write.retry();
      if (!result) return;
      if ("refundQuoteId" in result) {
        setReview(quoteDraft.current);
        setQuote(result);
        return;
      }
      onSaved(result);
    } finally {
      committing.current = false;
    }
  }

  function submit() {
    if (blocked) return;
    if (write.uncertain) { void commit(); return; }
    if (stale || (quote && Date.parse(quote.expiresAt) <= Date.now())) { void refresh(); return; }
    if (!eligible || !version) return;
    if (quote) { void commit(confirmRefundCommand(scope, order.orderId, quote)); return; }
    if (review) { void commit(aftercareCommand(scope, order, action, review, version)); return; }
    void form.handleSubmit(fields => {
      const preview = aftercarePreview(order, action, fields, version);
      if (action.kind === "quote") {
        void commit(aftercareCommand(scope, order, action, preview, version), preview);
      } else {
        setReview(preview);
      }
    }, () => {
      focusEcommerceError(formId);
      requestAnimationFrame(() => {
        const panel = document.getElementById(formId);
        if (!panel?.querySelector("[aria-invalid='true']")) panel?.querySelector<HTMLElement>("[role='alert']")?.focus();
      });
    })();
  }

  const confirmText = write.uncertain ? t("business:ecommerce.recover_save")
    : stale ? t("business:ecommerce.review_current")
      : quote ? t("business:ecommerce.aftercare_confirm_refund")
        : review ? t("core:confirm")
          : t("business:ecommerce.aftercare_review");
  const edit = review && !stale && !write.uncertain
    ? <Button type="button" variant="outlined" disabled={blocked}
        onClick={() => { setReview(null); setQuote(null); write.clearError(); }}>
        {t("business:ecommerce.aftercare_edit_selection")}
      </Button>
    : undefined;
  return (
    <ConfirmDialog open title={t("business:ecommerce.aftercare_" + action.kind)} confirmText={confirmText}
      onConfirm={submit} onClose={onClose} isLoading={write.pending || refreshing}
      confirmDisabled={blocked || (!write.uncertain && !stale && !eligible)}
      cancelDisabled={write.uncertain && granted && !write.disabled}
      autoFocusCancel closeOnEscape additionalActions={edit}>
      {(action.kind === "receive" || quote) && <GlobalStyles styles={aftercareNotificationStyles} />}
      <Stack spacing={2}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {refreshFailed && <Alert severity="error">{t("business:ecommerce.current_unavailable")}</Alert>}
        {!granted && <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>}
        {stale && !write.uncertain && <Alert severity="warning">{t("business:ecommerce.aftercare_review_current")}</Alert>}
        {granted && !eligible && !stale && !write.uncertain && (
          <Alert severity="warning">{t("business:ecommerce.aftercare_action_unavailable")}</Alert>
        )}
        {review && granted
          ? <AftercareReview order={order} action={action} preview={review} quote={quote} headingRef={reviewHeading} />
          : granted && <Stack component="form" id={formId} noValidate onSubmit={event => { event.preventDefault(); submit(); }} spacing={2}>
              <AftercareFields context={context} action={action} form={form} disabled={blocked || write.uncertain || stale || !eligible} />
            </Stack>}
      </Stack>
    </ConfirmDialog>
  );
}
