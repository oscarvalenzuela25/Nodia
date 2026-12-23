import CloseOutlined from "@mui/icons-material/CloseOutlined";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import ActionIconButton from "../../../../components/ActionIconButton";
import EditorialAlert from "../../../../components/EditorialAlert";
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
    <EditorialAlert
      severity="error"
      action={(
        <ActionIconButton aria-label={t("dismiss_write_error")} onClick={onDismiss} disabled={busy}>
          <CloseOutlined fontSize="small" aria-hidden />
        </ActionIconButton>
      )}
      sx={{
        textAlign: "start",
        "& .MuiAlert-message": { flex: 1, py: 0 },
        "& .MuiAlert-action": { alignSelf: "flex-start", padding: 0, marginInlineEnd: 0 },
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
    </EditorialAlert>
  );
}
