import { Alert, Box, Stack, Typography } from "@mui/material";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { useEcommerceWrite } from "../hooks/useEcommerceWrite";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { isEcommerceAccessError } from "../infrastructure/services";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { StoreWriteFeedback } from "../StoreWriteFeedback";
import type { StoreScope } from "../types";
import type { SettlementReceipt } from "./schemas";
import { listAccounts, prepareSettlement } from "./services";

export function FinanceUploadDialog({ scope, disabled, onClose, onSaved }: {
  scope: StoreScope;
  disabled: boolean;
  onClose: () => void;
  onSaved: (receipt: SettlementReceipt) => void;
}) {
  const { t, i18n } = useTranslation("business");
  const inputId = useId();
  const [select, setSelect] = useState<string | null>(null);
  const [file, setFile] = useState<File>();
  const accounts = useOperationQuery(scope, ["finance", "accounts"], !disabled, signal => listAccounts(scope, signal));
  const choices = isEcommerceAccessError(accounts.error) ? undefined : accounts.data?.items;
  const account = choices?.find(choice => choice.connectionId === select);
  const write = useEcommerceWrite<SettlementReceipt>(scope, "business:ecommerce.finance_import_admitted");
  const invalidSize = !!(file && account && (file.size === 0 || file.size > account.maxBytes));
  const blocked = disabled || write.disabled || write.pending || accounts.isFetching ||
    (!write.uncertain && (!account || accounts.isError));

  const submit = async () => {
    if (blocked) return;
    const result = write.uncertain ? await write.retry()
      : file && account && !invalidSize ? await write.save(prepareSettlement(scope, file, account)) : undefined;
    if (result) onSaved(result);
  };

  return (
    <ConfirmDialog open title={t("business:ecommerce.finance_import_title")} message={t("business:ecommerce.finance_import_explanation")}
      onClose={onClose} onConfirm={() => { void submit(); }} closeOnEscape autoFocusCancel isLoading={write.pending}
      confirmDisabled={blocked || (!write.uncertain && (!file || invalidSize))}
      confirmText={t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.finance_import_submit")}>
      <Stack spacing={2}>
        <StoreReadFeedback error={accounts.error} loading={accounts.isLoading} fetching={accounts.isFetching} retry={accounts.refetch} />
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {choices?.length === 0 && <Alert severity="info">{t("business:ecommerce.finance_no_accounts")}</Alert>}
        {choices && choices.length > 0 && (
          <Stack component="form" spacing={2} onSubmit={event => { event.preventDefault(); void submit(); }}>
            <SelectSingleInput label={t("business:ecommerce.finance_account")} value={select}
              options={choices.map(choice => ({
                value: choice.connectionId,
                label: t("business:ecommerce.finance_account_label", { reference: choice.connectionId }),
              }))}
              onChange={setSelect} required searchable={false} disabled={disabled || accounts.isFetching || write.pending || write.uncertain} />
            {account && (
              <Typography variant="body2" color="text.secondary">
                {t("business:ecommerce.finance_file_help", {
                  format: account.formatVersion,
                  bytes: new Intl.NumberFormat(i18n.language).format(account.maxBytes),
                })}
              </Typography>
            )}
            <Stack spacing={0.75}>
              <Typography component="label" variant="body2" htmlFor={inputId} sx={{ fontWeight: 600 }}>
                {t("business:ecommerce.finance_file")}
              </Typography>
              <Box component="input" type="file" accept=".csv,text/csv" id={inputId}
                disabled={blocked || write.uncertain} aria-invalid={invalidSize}
                onChange={event => setFile(event.currentTarget.files?.[0])}
                sx={{
                  color: "text.primary", font: "inherit", maxWidth: "100%", minHeight: 44,
                  "&::file-selector-button": {
                    font: "inherit", border: 1, borderRadius: 1, borderColor: "divider", backgroundColor: "background.paper",
                    color: "text.primary", minHeight: 44, px: 1.5, mr: 1,
                  },
                }} />
            </Stack>
            {invalidSize && <Alert severity="error">{t("business:ecommerce.finance_invalid_file_size")}</Alert>}
            {file && account && (
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {t("business:ecommerce.finance_upload_target", { file: file.name, reference: account.connectionId })}
              </Typography>
            )}
          </Stack>
        )}
      </Stack>
    </ConfirmDialog>
  );
}
