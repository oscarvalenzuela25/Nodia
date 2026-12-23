import { Button } from "@mui/material";
import { getContrastRatio, styled } from "@mui/material/styles";
import { useRef, type ReactNode } from "react";
import DialogError from "./DialogError";
import WorkspaceDialog from "./WorkspaceDialog";

function actionInk(background: string, preferred: string) {
  if (getContrastRatio(background, preferred) >= 4.5) return preferred;
  return getContrastRatio(background, "#000") >= getContrastRatio(background, "#fff") ? "#000" : "#fff";
}

const ConfirmAction = styled(Button)(({ theme }) => ({
  "&.MuiButton-colorError:not(.Mui-disabled)": {
    color: actionInk(theme.palette.error.main, theme.palette.error.contrastText),
    "@media (hover: hover)": {
      "&:hover": { color: actionInk(theme.palette.error.dark, theme.palette.error.contrastText) },
    },
  },
}));

interface ConfirmDialogProps {
  title: string;
  description: string;
  icon?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  onCancel(): void;
  onConfirm(): void;
  destructive?: boolean;
  busy?: boolean;
  disabled?: boolean;
  error?: string;
}

export default function ConfirmDialog({
  title, description, icon, cancelLabel, confirmLabel, onCancel, onConfirm,
  destructive = true, busy = false, disabled = false, error,
}: ConfirmDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null);

  return (
    <WorkspaceDialog open title={title} description={description} descriptionPlacement="body" icon={icon}
      width={destructive ? "small" : "medium"} busy={busy} onClose={onCancel} initialFocusRef={cancel}
      feedback={error && <DialogError message={error} />}
      actions={<>
        <Button type="button" ref={cancel} autoFocus onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
        <ConfirmAction type="button" variant="contained" color={destructive ? "error" : "primary"}
          loading={busy} disabled={disabled} onClick={onConfirm}>
          {confirmLabel}
        </ConfirmAction>
      </>} />
  );
}
