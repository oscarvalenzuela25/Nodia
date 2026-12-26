import type { FC } from "react";
import { useCallback, useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import type { ConfirmDialogProps } from "./types";
import {
  StyledDialog,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogActionsContainer,
  CancelButton,
  ConfirmButton,
} from "./styles";

export const ConfirmDialog: FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  onCancel,
  onExited,
  title,
  message,
  children,
  confirmText,
  cancelText,
  additionalActions,
  isLoading = false,
  cancelDisabled = false,
  confirmDisabled = false,
  autoFocusCancel = false,
  size = "sm",
  showCloseButton = true,
  disableEscapeKeyDown = false,
  closeOnEscape = false,
  sx,
  ariaLabelledBy,
  ariaDescribedBy,
}) => {
  const { t } = useTranslation();
  const generatedTitleId = useId();
  const generatedDescId = useId();

  const titleId = ariaLabelledBy ?? (title ? generatedTitleId : undefined);
  const descId = ariaDescribedBy ?? (message ? generatedDescId : undefined);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const focusSafeAction = useCallback(() => {
    const button = cancelRef.current;
    if (!autoFocusCancel || !button || button.disabled) return;
    const dialog = button.closest('[role="dialog"]');
    const focused = button.ownerDocument.activeElement;
    if (dialog && (focused === dialog || !focused?.closest('[role="dialog"]'))) {
      button.focus({ preventScroll: true });
    }
  }, [autoFocusCancel]);

  useEffect(() => {
    if (!autoFocusCancel || !open || isLoading || cancelDisabled) return;
    const view = cancelRef.current?.ownerDocument.defaultView;
    if (!view) return;
    const frame = view.requestAnimationFrame(focusSafeAction);
    return () => view.cancelAnimationFrame(frame);
  }, [autoFocusCancel, cancelDisabled, focusSafeAction, isLoading, open]);

  const handleDialogClose = (
    _event: object,
    reason: "backdropClick" | "escapeKeyDown",
  ) => {
    if (isLoading || cancelDisabled) return;
    if (reason === "backdropClick" || (reason === "escapeKeyDown" && (!closeOnEscape || disableEscapeKeyDown))) {
      return;
    }
    onClose();
  };

  const handleCancel = () => {
    if (isLoading || cancelDisabled) return;
    if (onCancel) {
      onCancel();
    } else {
      onClose();
    }
  };

  const handleConfirm = () => {
    if (isLoading || confirmDisabled) return;
    onConfirm();
  };

  return (
    <StyledDialog
      open={open}
      onClose={handleDialogClose}
      modalSize={size}
      sx={sx}
      aria-labelledby={titleId}
      aria-describedby={descId}
      slotProps={{
        paper: {
          elevation: 0,
        },
        transition: {
          onExited,
          onEntered: focusSafeAction,
        },
      }}
    >
      <DialogHeader>
        <DialogTitle id={titleId}>{title}</DialogTitle>
        {showCloseButton && (
          <IconButton
            aria-label={t("core:close")}
            onClick={onClose}
            disabled={isLoading || cancelDisabled}
            size="small"
            sx={(theme) => ({
              color: theme.palette.text.secondary,
              ...(additionalActions ? { width: 44, height: 44, flexShrink: 0 } : {}),
              [theme.breakpoints.down("sm")]: { width: 44, height: 44, flexShrink: 0 },
              transition: theme.transitions.create(
                ["color", "background-color"],
                {
                  duration: theme.transitions.duration.shorter,
                },
              ),
              "&:hover": {
                color: theme.palette.text.primary,
                backgroundColor:
                  theme.palette.mode === "dark"
                    ? "rgba(255, 255, 255, 0.08)"
                    : "rgba(0, 0, 0, 0.06)",
              },
            })}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </DialogHeader>

      {(message || children) && (
        <DialogBody id={descId}>
          {message}
          {children}
        </DialogBody>
      )}

      <DialogActionsContainer sx={additionalActions ? { "& button": { minHeight: 44 } } : undefined}>
        <CancelButton
          ref={cancelRef}
          variant="contained"
          onClick={handleCancel}
          disabled={isLoading || cancelDisabled}
          autoFocus={autoFocusCancel}
        >
          {cancelText ?? t("core:cancel")}
        </CancelButton>
        <ConfirmButton
          variant="contained"
          onClick={handleConfirm}
          disabled={isLoading || confirmDisabled}
        >
          {confirmText ?? t("core:confirm")}
        </ConfirmButton>
        {additionalActions}
      </DialogActionsContainer>
    </StyledDialog>
  );
};

export default ConfirmDialog;
