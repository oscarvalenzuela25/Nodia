import { Alert, Stack } from "@mui/material";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import { StoreWriteFeedback } from "../StoreWriteFeedback";
import { useEcommerceWrite } from "../hooks/useEcommerceWrite";
import type { EcommerceCommand, StoreScope } from "../types";

type Props<Result> = {
  scope: StoreScope;
  title: string;
  summary: ReactNode;
  disabled: boolean;
  successMessage: string;
  confirmText?: string;
  request: () => EcommerceCommand<Result> | null | Promise<EcommerceCommand<Result> | null>;
  onSaved: (result: Result) => void;
  onClose: () => void;
  stale?: boolean;
  allowed?: boolean;
  onReview?: () => Promise<boolean>;
  children?: (state: { disabled: boolean; submit: () => void }) => ReactNode;
};

export function OperationDialog<Result>({ scope, title, summary, disabled, successMessage, confirmText, request,
  onSaved, onClose, stale, allowed = true, onReview, children }: Props<Result>) {
  const { t } = useTranslation("business");
  const write = useEcommerceWrite<Result>(scope, successMessage);
  const [reviewing, setReviewing] = useState(false);
  const loading = write.pending || reviewing;
  const blocked = disabled || write.disabled || loading;
  const needsReview = Boolean(stale || write.error.code === "VERSION_CONFLICT") && !write.uncertain;
  const confirm = async () => {
    if (blocked || (!allowed && !write.uncertain)) return;
    if (needsReview) {
      if (!onReview) return;
      setReviewing(true);
      try {
        if (await onReview()) write.clearError();
      } finally {
        setReviewing(false);
      }
      return;
    }
    if (write.uncertain) {
      const result = await write.retry();
      if (result !== undefined) onSaved(result);
      return;
    }
    const command = await request();
    if (!command) return;
    const result = await write.save(command);
    if (result !== undefined) onSaved(result);
  };
  const submit = () => { void confirm(); };
  return (
    <ConfirmDialog open title={title} onClose={onClose} onConfirm={submit}
      isLoading={loading} confirmDisabled={blocked || (!allowed && !write.uncertain) || (needsReview && !onReview)}
      confirmText={write.uncertain ? t("business:ecommerce.recover_save") :
        needsReview ? t("business:ecommerce.review_current") : confirmText ?? t("core:confirm")}
      autoFocusCancel closeOnEscape>
      <Stack spacing={2}>
        {summary}
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {!allowed && !write.uncertain && <Alert severity="warning">{t("business:ecommerce.operations_unavailable")}</Alert>}
        {needsReview && allowed && <Alert severity="warning">{t("business:ecommerce.operations_changed")}</Alert>}
        {children?.({ disabled: blocked || write.uncertain || needsReview, submit })}
      </Stack>
    </ConfirmDialog>
  );
}
