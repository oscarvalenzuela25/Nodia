import Close from "@mui/icons-material/Close";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import type { StorageErrorCode } from "../../../library/domain/storage";

interface WorkspaceWriteAlertProps {
  error?: StorageErrorCode;
  folder: boolean;
  busy: boolean;
  onDismiss: () => void;
  onSave: () => void;
  onDownload: () => void;
  onReload: () => void;
}

export default function WorkspaceWriteAlert({
  error, folder, busy, onDismiss, onSave, onDownload, onReload,
}: WorkspaceWriteAlertProps) {
  const { t } = useTranslation("library");
  if (!error) return null;

  const needsPermission = folder && error === "permission";
  const conflict = error === "conflict";
  const message = needsPermission ? t("file_write_permission") : t(`errors.${error}`);

  return (
    <Alert
      severity="error"
      action={(
        <IconButton aria-label={t("dismiss_write_error")} color="inherit" onClick={onDismiss}
          sx={{ width: 44, height: 44 }}>
          <Close fontSize="small" />
        </IconButton>
      )}
      sx={{
        "& .MuiAlert-message": { flex: 1, minWidth: 0, py: 0 },
        "& .MuiAlert-action": { alignSelf: "flex-start", pt: 0, ml: 0.5 },
      }}
    >
      <Stack direction={{ xs: "column", md: "row" }} spacing={0.5} useFlexGap
        sx={{ alignItems: { xs: "flex-start", md: "center" }, flexWrap: "wrap", justifyContent: "space-between" }}>
        <Typography variant="body2" sx={{ py: 0.75, overflowWrap: "anywhere" }}>
          {message} {t("write_draft_retained")}
        </Typography>
        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap" }}>
          <Button color="inherit" size="small" onClick={conflict ? onReload : onSave} disabled={busy} sx={{ minHeight: 44 }}>
            {t(conflict ? "discard_reload" : needsPermission ? "authorize_save" : "retry_save")}
          </Button>
          <Button color="inherit" size="small" onClick={onDownload} disabled={busy} sx={{ minHeight: 44 }}>
            {t("download_draft")}
          </Button>
        </Stack>
      </Stack>
    </Alert>
  );
}
