import { useRef, useState } from "react";
import { Alert, useMediaQuery, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import {
  useFinanceBusy,
  useFinanceDelete,
} from "../../infrastructure/useServices";
import type { FinanceResource } from "../../types";
import { financeLocalErrorKey } from "../../infrastructure/financeDemoFeedback";
import { mobileToastSpacing } from "./styles";

export default function FinanceDeleteDialog({
  resource,
  record,
  onClose,
  onDeleted,
}: {
  resource: FinanceResource;
  record: { id: string; name: string; updated_at?: string };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const deletion = useFinanceDelete(resource, record.updated_at, mobile ? "top-center" : undefined);
  const localError = financeLocalErrorKey(deletion.error);
  const rejection = deletion.error && !deletion.isUncertain
    ? (localError ? t(localError) : getHttpErrorMessage(deletion.error))
    : undefined;
  const busy = useFinanceBusy() || deletion.isPending || deletion.isReviewing;
  const [reserveToastSpacing, setReserveToastSpacing] = useState(false);
  const submitting = useRef(false);
  const confirm = async () => {
    if (busy || submitting.current) return;
    submitting.current = true;
    try {
      if (deletion.isUncertain) {
        if (await deletion.reviewResult(record.id)) onDeleted();
      } else {
        await deletion.mutateAsync(record.id);
        onDeleted();
      }
    } catch {
      /* Hook owns feedback; preserve target on failure. */
      setReserveToastSpacing(true);
    } finally {
      submitting.current = false;
    }
  };
  const consequence =
    resource === "obligations"
      ? "finance:delete_obligation_warning"
      : resource === "movements"
        ? "finance:delete_movement_warning"
        : resource === "categories"
          ? "finance:delete_category_warning"
          : "finance:delete_group_warning";
  return (
    <ConfirmDialog
      open
      autoFocusCancel
      closeOnEscape
      sx={mobile && reserveToastSpacing ? mobileToastSpacing : undefined}
      title={t("finance:delete")}
      message={t("finance:confirm_delete", { name: record.name })}
      confirmText={t(
        deletion.isUncertain ? "finance:review_result" : "finance:delete",
      )}
      isLoading={busy}
      onClose={() => {
        if (!busy && !submitting.current) onClose();
      }}
      onConfirm={() => void confirm()}
    >
      {rejection && <Alert severity="error" sx={{ mt: 2 }}>{rejection}</Alert>}
      {deletion.isUncertain && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          {t("finance:uncertain_description")}
        </Alert>
      )}
      <Alert severity="warning" sx={{ mt: 2 }}>
        {t(consequence)}
      </Alert>
    </ConfirmDialog>
  );
}
