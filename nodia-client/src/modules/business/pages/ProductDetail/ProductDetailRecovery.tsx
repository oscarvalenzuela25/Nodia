import { type Ref, useLayoutEffect, useState } from "react";
import { Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { EditorNotice } from "./editorStyles";
import type { useProductDetailSave } from "./infrastructure/detailSave";

export function ProductDetailRecovery({ save, busy, onCommitted, onFailure, checkRef }: {
  save: ReturnType<typeof useProductDetailSave>;
  busy: boolean;
  onCommitted?: () => void;
  onFailure?: (trigger: HTMLButtonElement) => void;
  checkRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation("product");
  const [focusAfterFailure, setFocusAfterFailure] = useState<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (busy || !focusAfterFailure?.isConnected || focusAfterFailure.disabled) return;
    const { activeElement, body } = focusAfterFailure.ownerDocument;
    const dialog = focusAfterFailure.closest('[role="dialog"]');
    if (activeElement === body || activeElement === dialog || activeElement === dialog?.parentElement) {
      focusAfterFailure.focus({ preventScroll: true });
    }
  }, [busy, focusAfterFailure]);

  const recover = async (action: () => Promise<void>, trigger: HTMLButtonElement) => {
    setFocusAfterFailure(null);
    try {
      await action();
      onCommitted?.();
    } catch {
      // The save hook keeps the original intent and reports the outcome.
      setFocusAfterFailure(trigger);
      onFailure?.(trigger);
    }
  };

  return <EditorNotice severity="warning" role="status">
    <Typography variant="body2">{t("detail.save_unconfirmed")}</Typography>
    <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1} sx={{ mt: 1, flexWrap: "wrap" }}>
      <Button ref={checkRef} variant="outlined" disabled={busy}
        onClick={event => void recover(save.recover, event.currentTarget)}>
        {t("detail.save_check")}
      </Button>
      <Button variant="outlined" disabled={busy} onClick={event => void recover(save.retryPendingCommit, event.currentTarget)}>
        {t("detail.save_repeat")}
      </Button>
    </Stack>
  </EditorNotice>;
}
