import { Alert, Button, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { useProductDetailSave } from "./infrastructure/detailSave";

export function ProductDetailRecovery({ save, busy, onCommitted }: {
  save: ReturnType<typeof useProductDetailSave>;
  busy: boolean;
  onCommitted?: () => void;
}) {
  const { t } = useTranslation("product");
  const recover = async (action: () => Promise<void>) => {
    try {
      await action();
      onCommitted?.();
    } catch {
      // The save hook keeps the original intent and reports the outcome.
    }
  };

  return <Alert severity="warning">
    {t("detail.save_unconfirmed")}
    <Stack direction="row" useFlexGap spacing={1} sx={{ mt: 1, flexWrap: "wrap" }}>
      <Button variant="outlined" size="small" disabled={busy} onClick={() => void recover(save.recover)}>
        {t("detail.save_check")}
      </Button>
      <Button variant="outlined" size="small" disabled={busy} onClick={() => void recover(save.retryPendingCommit)}>
        {t("detail.save_repeat")}
      </Button>
    </Stack>
  </Alert>;
}
