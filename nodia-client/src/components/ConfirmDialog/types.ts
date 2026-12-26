import type { ReactNode } from "react";
import type { SxProps, Theme } from "@mui/material/styles";

export type ConfirmDialogSize = "xs" | "sm" | "md" | "lg";

export type ConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
  onExited?: () => void;
  title: ReactNode;
  message?: ReactNode;
  children?: ReactNode;
  confirmText?: ReactNode;
  cancelText?: ReactNode;
  additionalActions?: ReactNode;
  isLoading?: boolean;
  cancelDisabled?: boolean;
  confirmDisabled?: boolean;
  autoFocusCancel?: boolean;
  size?: ConfirmDialogSize;
  showCloseButton?: boolean;
  disableEscapeKeyDown?: boolean;
  closeOnEscape?: boolean;
  sx?: SxProps<Theme>;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
};
