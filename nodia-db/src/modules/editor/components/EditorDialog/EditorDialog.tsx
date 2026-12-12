import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useId, type FormEventHandler, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface EditorDialogProps {
  title: string;
  onClose(): void;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  submitLabel?: string;
  submitDisabled?: boolean;
  error?: string;
  destructive?: boolean;
  wide?: boolean;
}

export default function EditorDialog({
  title, onClose, onSubmit, children, submitLabel, submitDisabled, error, destructive, wide,
}: EditorDialogProps) {
  const { t } = useTranslation("editor");
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const titleId = useId();
  return (
    <Dialog open className="nodia-library-dialog" onClose={onClose} aria-labelledby={titleId}
      fullWidth fullScreen={narrow && !destructive} maxWidth={wide ? "md" : "sm"}
      transitionDuration={reduceMotion ? 0 : undefined}>
      <DialogTitle id={titleId} component="h2" sx={{ overflowWrap: "anywhere" }}>{title}</DialogTitle>
      <Stack component="form" noValidate onSubmit={onSubmit ?? ((event) => event.preventDefault())} sx={{ minHeight: 0 }}>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {children}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", p: 2, gap: 1, "& .MuiButton-root": { minHeight: 44 } }}>
          <Button onClick={onClose} autoFocus={destructive}>{t(onSubmit ? "cancel" : "close")}</Button>
          {onSubmit && <Button type="submit" variant="contained" disabled={submitDisabled} color={destructive ? "error" : "primary"}>
            {submitLabel ?? t("apply")}
          </Button>}
        </DialogActions>
      </Stack>
    </Dialog>
  );
}
