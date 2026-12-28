import type { ReactNode } from "react";

export type BaseModalSize = "xs" | "sm" | "md" | "lg" | "xl";

export type BaseModalProps = {
  className?: string;
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  titleAction?: ReactNode;
  subtitle?: ReactNode;
  size?: BaseModalSize;
  children: ReactNode;
  actions?: ReactNode;
  showCloseButton?: boolean;
  closeDisabled?: boolean;
  disableEscapeKeyDown?: boolean;
  onExited?: () => void;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
};
