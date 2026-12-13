import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack } from "@mui/material";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "../EcommerceField";
import { focusEcommerceError } from "../formErrors";
import { useEcommerceWrite } from "../hooks/useEcommerceWrite";
import { StoreWriteFeedback } from "../StoreWriteFeedback";
import type { StoreScope } from "../types";
import { FinanceFacts, FinanceAmount } from "./FinanceLedger";
import { decisions, resolutionFields } from "./schemas";
import type { ReconciliationCase, ResolutionFields } from "./schemas";
import { resolveCase } from "./services";

export function FinanceCaseDialog({ scope, item, disabled, openedVersion, refresh, onClose, onSaved }: {
  scope: StoreScope;
  item: ReconciliationCase;
  disabled: boolean;
  openedVersion: string;
  refresh: () => Promise<ReconciliationCase | undefined>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation("business");
  const formId = useId();
  const form = useForm<ResolutionFields>({
    resolver: zodResolver(resolutionFields),
    defaultValues: { decision: "reobserve", reason: "", evidenceReference: "" },
  });
  const [confirmedVersion, setConfirmedVersion] = useState(openedVersion);
  const decision = useWatch({ name: "decision", control: form.control });
  const write = useEcommerceWrite(scope, "business:ecommerce.finance_case_recorded");
  const conflict = !write.uncertain && (confirmedVersion !== item.version || write.error.code === "VERSION_CONFLICT");
  const blocked = disabled || write.disabled || write.pending || (!write.uncertain && item.status !== "open");
  const recover = async () => {
    if (await write.retry() !== undefined) onSaved();
  };
  const submit = () => {
    if (blocked || conflict) return;
    if (write.uncertain) { void recover(); return; }
    void form.handleSubmit(async fields => {
      const result = await write.save(resolveCase(scope, item, fields));
      if (result !== undefined) onSaved();
    }, () => focusEcommerceError(formId))();
  };
  const reviewLatest = async () => {
    if (disabled || write.pending || write.disabled) return;
    const latest = await refresh();
    if (latest && latest.caseId === item.caseId) {
      setConfirmedVersion(latest.version);
      write.clearError();
    }
  };
  return (
    <ConfirmDialog open title={t("business:ecommerce.finance_review_case")}
      message={t("business:ecommerce.finance_case_confirm", {
        reference: item.entryKey ?? item.caseId,
      })}
      onClose={onClose} onConfirm={submit} closeOnEscape autoFocusCancel isLoading={write.pending}
      confirmDisabled={blocked || conflict} confirmText={t(write.uncertain
        ? "business:ecommerce.recover_save" : "business:ecommerce.finance_confirm_decision")}>
      <Stack spacing={2}>
        <FinanceFacts items={[
          { label: t("business:ecommerce.finance_case_kind"), value: t("business:ecommerce.finance_match_" + item.caseKind) },
          { label: t("business:ecommerce.finance_expected"), value: <FinanceAmount value={item.expectedAmount} currency={item.expectedCurrency} /> },
          { label: t("business:ecommerce.finance_observed"), value: <FinanceAmount value={item.observedAmount} currency={item.observedCurrency} /> },
        ]} />
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {conflict && (
          <Button variant="outlined" disabled={disabled || write.disabled || write.pending} onClick={() => { void reviewLatest(); }}>
            {t("business:ecommerce.review_current")}
          </Button>
        )}
        {item.status === "resolved" && <Alert severity="info">{t("business:ecommerce.finance_case_already_closed")}</Alert>}
        {item.version !== openedVersion && (
          <Alert severity="warning">{t("business:ecommerce.finance_case_revised", { version: item.version })}</Alert>
        )}
        <Stack component="form" id={formId} spacing={2} noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
          <Controller control={form.control} name="decision" render={({ field }) => (
            <SelectSingleInput label={t("business:ecommerce.finance_decision")}
              value={field.value} options={decisions.map(value => ({ value, label: t("business:ecommerce.finance_decision_" + value) }))}
              onChange={value => { if (value && decisions.some(option => option === value)) field.onChange(value); }}
              searchable={false} clearable={false} disabled={blocked || write.uncertain} required />
          )} />
          <EcommerceField label={t("business:ecommerce.reason")} control={form.control} name="reason"
            required multiline disabled={blocked || write.uncertain} />
          <EcommerceField label={t("business:ecommerce.finance_evidence")} control={form.control} name="evidenceReference"
            required={decision !== "reobserve"} disabled={blocked || write.uncertain} />
        </Stack>
      </Stack>
    </ConfirmDialog>
  );
}
