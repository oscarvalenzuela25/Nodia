import { zodResolver } from "@hookform/resolvers/zod";
import { Stack } from "@mui/material";
import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import { EcommerceField } from "./EcommerceField";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { reasonForm, requiredReasonForm } from "./adminSchemas";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import type { EcommerceCommand, StoreScope } from "./types";

export function StoreActionDialog<Result>({
  scope, title, message, confirmText, successMessage, requireReason = false, disabled,
  command, onSaved, onClose, onReviewCurrent,
}: {
  scope: StoreScope;
  title: string;
  message: string;
  confirmText: string;
  successMessage: string;
  requireReason?: boolean;
  disabled: boolean;
  command: (reason: string) => EcommerceCommand<Result>;
  onSaved: (result: Result) => void;
  onClose: () => void;
  onReviewCurrent?: () => void;
}) {
  const { t } = useTranslation("business");
  const formId = useId();
  const form = useForm<{ reason: string }>({
    resolver: zodResolver(requireReason ? requiredReasonForm : reasonForm),
    defaultValues: { reason: "" },
    mode: "onTouched",
  });
  const write = useEcommerceWrite<Result>(scope, successMessage);
  const conflict = write.error.code === "VERSION_CONFLICT";
  const blocked = disabled || write.disabled || write.pending;

  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, formId);
  }, [form, write.error.fields, formId]);

  const commit = async (reason?: string) => {
    if (blocked || conflict) return;
    const result = write.uncertain ? await write.retry() : await write.save(command(reason ?? ""));
    if (result !== undefined) onSaved(result);
  };

  const submit = () => {
    if (conflict && !write.uncertain && onReviewCurrent) {
      if (!blocked) {
        onClose();
        onReviewCurrent();
      }
      return;
    }
    if (write.uncertain) {
      void commit();
      return;
    }
    void form.handleSubmit(({ reason }) => commit(reason), () => focusEcommerceError(formId))();
  };

  return (
    <ConfirmDialog open title={title} message={message} onClose={onClose} onConfirm={submit}
      confirmText={write.uncertain ? t("business:ecommerce.recover_save")
        : conflict && onReviewCurrent ? t("business:ecommerce.review_current") : confirmText}
      isLoading={write.pending} confirmDisabled={blocked || (conflict && !onReviewCurrent)} autoFocusCancel closeOnEscape>
      <Stack spacing={2}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {requireReason && (
          <Stack component="form" id={formId} noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
            <EcommerceField control={form.control} name="reason" label={t("business:ecommerce.reason")}
              disabled={blocked || write.uncertain} required />
          </Stack>
        )}
      </Stack>
    </ConfirmDialog>
  );
}
