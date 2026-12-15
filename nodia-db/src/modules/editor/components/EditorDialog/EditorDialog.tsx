import { Alert, Button, Stack } from "@mui/material";
import { useRef, type FormEventHandler, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { WorkspaceDialog } from "../../../../components/WorkspaceDialog";

interface EditorDialogProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  onClose(): void;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  submitLabel?: string;
  submitDisabled?: boolean;
  error?: string;
  destructive?: boolean;
  wide?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

export default function EditorDialog({
  title, description, icon, onClose, onSubmit, children, submitLabel, submitDisabled, error, destructive, wide, initialFocusRef,
}: EditorDialogProps) {
  const { t } = useTranslation("editor");
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <WorkspaceDialog open title={title} description={description} icon={icon} onClose={onClose} onSubmit={onSubmit}
      initialFocusRef={destructive ? cancelRef : initialFocusRef}
      width={wide ? "large" : destructive ? "small" : "medium"}
      actions={<>
        <Button type="button" ref={cancelRef} onClick={onClose} autoFocus={destructive}>{t(onSubmit ? "cancel" : "close")}</Button>
        {onSubmit && (
          <Button type="submit" variant="contained" disabled={submitDisabled} color={destructive ? "error" : "primary"}>
            {submitLabel ?? t("apply")}
          </Button>
        )}
      </>}>
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        {children}
      </Stack>
    </WorkspaceDialog>
  );
}
