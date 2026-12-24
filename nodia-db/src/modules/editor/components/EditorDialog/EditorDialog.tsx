import { Button, Stack } from "@mui/material";
import { type FormEventHandler, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { DialogError, WorkspaceDialog } from "../../../../components/WorkspaceDialog";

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
  wide?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

export default function EditorDialog({
  title, description, icon, onClose, onSubmit, children, submitLabel, submitDisabled, error, wide, initialFocusRef,
}: EditorDialogProps) {
  const { t } = useTranslation("editor");
  return (
    <WorkspaceDialog open title={title} description={description} icon={icon} onClose={onClose} onSubmit={onSubmit}
      initialFocusRef={initialFocusRef}
      width={wide ? "large" : "medium"}
      feedback={error && <DialogError message={error} />}
      actions={<>
        <Button type="button" onClick={onClose}>{t(onSubmit ? "cancel" : "close")}</Button>
        {onSubmit && (
          <Button type="submit" variant="contained" disabled={submitDisabled}>
            {submitLabel ?? t("apply")}
          </Button>
        )}
      </>}>
      <Stack spacing={2}>
        {children}
      </Stack>
    </WorkspaceDialog>
  );
}
