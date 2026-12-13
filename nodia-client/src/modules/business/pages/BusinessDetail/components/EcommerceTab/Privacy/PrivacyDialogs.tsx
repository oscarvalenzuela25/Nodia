import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack } from "@mui/material";
import { useEffect, useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "../EcommerceField";
import { StoreWriteFeedback } from "../StoreWriteFeedback";
import { applyEcommerceErrors, focusEcommerceError } from "../formErrors";
import { useEcommerceWrite } from "../hooks/useEcommerceWrite";
import type { StoreScope } from "../types";
import { openPrivacyForm, privacyDecisions, privacyKinds, privacyMethods, reasonsFor, transitionPrivacyForm } from "./schemas";
import type { OpenPrivacyForm, PrivacyAction, PrivacyReceipt, PrivacySummary, TransitionPrivacyForm } from "./schemas";
import { openPrivacyCommand, transitionPrivacyCommand } from "./services";

type DialogProps = {
  scope: StoreScope; disabled: boolean; onClose: () => void; onSaved: (receipt: PrivacyReceipt) => void;
};

export function OpenPrivacyDialog({ scope, disabled, onClose, onSaved }: DialogProps) {
  const { t } = useTranslation(["business", "core"]);
  const id = useId();
  const form = useForm<OpenPrivacyForm>({
    resolver: zodResolver(openPrivacyForm),
    defaultValues: { kind: undefined, subjectReference: "", dueAt: "" },
    mode: "onTouched",
  });
  const write = useEcommerceWrite<PrivacyReceipt>(scope, "business:ecommerce.privacy_created");
  const blocked = disabled || write.pending || write.disabled;
  const locked = write.pending || write.uncertain;
  const fields = write.error.fields;
  useEffect(() => applyEcommerceErrors(form, fields, id), [form, fields, id]);

  const close = () => { if (!write.pending) onClose(); };
  return (
    <BaseModal
      open title={t("business:ecommerce.privacy_new")} subtitle={t("business:ecommerce.privacy_lab_references")}
      onClose={close} showCloseButton={!write.pending} disableEscapeKeyDown={write.pending}
      actions={<>
        <Button variant="outlined" disabled={write.pending} onClick={close}>{t("core:cancel")}</Button>
        <Button variant="contained" type="submit" form={id} disabled={blocked} loading={write.pending}>
          {t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.privacy_register")}
        </Button>
      </>}
    >
      <Stack component="form" id={id} spacing={2} noValidate onSubmit={event => {
        event.preventDefault();
        if (blocked) return;
        if (write.uncertain) {
          void write.retry().then(receipt => { if (receipt) onSaved(receipt); });
          return;
        }
        void form.handleSubmit(async input => {
          const receipt = await write.save(openPrivacyCommand(scope, input));
          if (receipt) onSaved(receipt);
        }, () => focusEcommerceError(id))();
      }}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        <Controller control={form.control} name="kind" render={({ field, fieldState }) => (
          <SelectSingleInput label={t("business:ecommerce.privacy_kind")} required searchable={false} clearable={false}
            value={field.value ?? null} onChange={value => { if (value) field.onChange(value); }}
            options={privacyKinds.map(value => ({ value, label: t(`business:ecommerce.privacy_kind_${value}`) }))}
            error={Boolean(fieldState.error)} helperText={fieldState.error && t(fieldState.error.message ?? "business:ecommerce.invalid_input")}
            disabled={blocked || locked} />
        )} />
        <EcommerceField control={form.control} name="subjectReference" label={t("business:ecommerce.privacy_subject_reference")}
          required disabled={blocked || locked} />
        <EcommerceField control={form.control} name="dueAt" type="datetime-local" label={t("business:ecommerce.privacy_local_due_at")}
          required disabled={blocked || locked} />
      </Stack>
    </BaseModal>
  );
}

export function PrivacyTransitionDialog({ scope, disabled, onClose, onSaved, action, request, review }: DialogProps & {
  action: PrivacyAction;
  request: PrivacySummary;
  review: () => Promise<PrivacySummary | undefined>;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const form = useForm<TransitionPrivacyForm>({
    resolver: zodResolver(transitionPrivacyForm(action)),
    defaultValues: { evidenceReference: "", method: "", decision: "" },
    mode: "onTouched",
  });
  const decision = useWatch({ control: form.control, name: "decision" });
  const [reviewed, setReviewed] = useState<PrivacySummary>();
  const write = useEcommerceWrite<PrivacyReceipt>(scope, "business:ecommerce.privacy_saved");
  const blocked = disabled || write.pending || write.disabled;
  const fields = write.error.fields;
  const conflict = write.error.code === "VERSION_CONFLICT" || write.error.code === "PRIVACY_TRANSITION_BLOCKED";
  useEffect(() => applyEcommerceErrors(form, fields, id), [form, fields, id]);
  const reasons = reasonsFor(action, decision);

  const confirm = () => {
    if (blocked) return;
    if (conflict) {
      // Keep the exact revision and entered evidence until the operator reviews and closes explicitly.
      void review().then(setReviewed);
      return;
    }
    if (write.uncertain) {
      void write.retry().then(receipt => { if (receipt) onSaved(receipt); });
      return;
    }
    void form.handleSubmit(async input => {
      const receipt = await write.save(transitionPrivacyCommand(scope, request, action, input));
      if (receipt) onSaved(receipt);
    }, () => focusEcommerceError(id))();
  };
  const actionName = t(`business:ecommerce.privacy_action_${action}`);
  const editable = !blocked && !write.uncertain && !conflict;
  return (
    <ConfirmDialog open title={actionName}
      message={t("business:ecommerce.privacy_confirm_target", {
        id: request.requestId, kind: t(`business:ecommerce.privacy_kind_${request.kind}`),
      })}
      confirmText={write.uncertain ? t("business:ecommerce.recover_save")
        : conflict ? t("business:ecommerce.review_current") : actionName}
      isLoading={write.pending} confirmDisabled={blocked} autoFocusCancel closeOnEscape onClose={onClose} onConfirm={confirm}
    >
      <Stack component="form" id={id} spacing={2} sx={{ mt: 2 }} noValidate
        onSubmit={event => { event.preventDefault(); confirm(); }}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {conflict && <Alert severity="warning">{t("business:ecommerce.privacy_review_revision")}</Alert>}
        {reviewed && <Alert severity="info">{t("business:ecommerce.privacy_revision_status", {
          version: reviewed.version, state: t(`business:ecommerce.privacy_state_${reviewed.state}`),
        })}</Alert>}
        {action === "verify" && <Controller control={form.control} name="method" render={({ field, fieldState }) => (
          <SelectSingleInput label={t("business:ecommerce.privacy_method")} required searchable={false} clearable={false}
            value={field.value || null} onChange={field.onChange} disabled={!editable}
            options={privacyMethods.map(value => ({ value, label: t(`business:ecommerce.privacy_method_${value}`) }))}
            error={Boolean(fieldState.error)} helperText={fieldState.error && t(fieldState.error.message ?? "business:ecommerce.invalid_input")} />
        )} />}
        {action === "decide" && <>
          <Controller control={form.control} name="decision" render={({ field, fieldState }) => (
            <SelectSingleInput label={t("business:ecommerce.privacy_decision")} required searchable={false} clearable={false}
              value={field.value || null} onChange={value => {
                field.onChange(value);
                form.resetField("reason");
              }} disabled={!editable}
              options={privacyDecisions.map(value => ({ value, label: t(`business:ecommerce.privacy_decision_${value}`) }))}
              error={Boolean(fieldState.error)} helperText={fieldState.error && t(fieldState.error.message ?? "business:ecommerce.invalid_input")} />
          )} />
          {decision === "proceed" && <Alert severity="info">{t("business:ecommerce.privacy_pending_effect")}</Alert>}
        </>}
        <Controller control={form.control} name="reason" render={({ field, fieldState }) => (
          <SelectSingleInput label={t("business:ecommerce.privacy_reason")} required searchable={false} clearable={false}
            value={field.value ?? null} onChange={field.onChange} disabled={!editable || reasons.length === 0}
            options={reasons.map(value => ({ value, label: t(`business:ecommerce.privacy_reason_${value}`) }))}
            error={Boolean(fieldState.error)} helperText={fieldState.error && t(fieldState.error.message ?? "business:ecommerce.invalid_input")} />
        )} />
        <EcommerceField control={form.control} name="evidenceReference" label={t("business:ecommerce.privacy_evidence_reference")}
          helperText={t("business:ecommerce.privacy_lab_references")} required disabled={!editable} />
      </Stack>
    </ConfirmDialog>
  );
}
