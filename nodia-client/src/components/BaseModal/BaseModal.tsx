import type { FC } from "react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Box, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ConnectionNotice from "../../pwa/ConnectionNotice";
import type { BaseModalProps } from "./types";
import {
  StyledDialog,
  ModalHeader,
  HeaderContent,
  ModalTitle,
  ModalSubtitle,
  ModalContent,
  ModalActions,
} from "./styles";

const BaseModal: FC<BaseModalProps> = ({
  className,
  open,
  onClose,
  title,
  titleAction,
  subtitle,
  size = "sm",
  children,
  actions,
  showCloseButton = true,
  closeDisabled = false,
  disableEscapeKeyDown = false,
  onExited,
  ariaLabelledBy,
  ariaDescribedBy,
}) => {
  const { t } = useTranslation("core");
  const generatedTitleId = useId();
  const generatedDescId = useId();

  const titleId = ariaLabelledBy ?? (title ? generatedTitleId : undefined);
  const descId = ariaDescribedBy ?? (subtitle ? generatedDescId : undefined);

  const handleDialogClose = (
    _event: object,
    reason: "backdropClick" | "escapeKeyDown"
  ) => {
    if (closeDisabled || reason === "backdropClick" || (reason === "escapeKeyDown" && disableEscapeKeyDown)) {
      return;
    }
    onClose();
  };

  return (
    <StyledDialog
      className={className}
      open={open}
      onClose={handleDialogClose}
      modalSize={size}
      aria-labelledby={titleId}
      aria-describedby={descId}
      slotProps={{
        paper: {
          elevation: 0,
        },
        transition: { onExited },
      }}
    >
      <ModalHeader>
        <HeaderContent>
          {titleAction ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
              <ModalTitle id={titleId}>{title}</ModalTitle>
              {titleAction}
            </Box>
          ) : <ModalTitle id={titleId}>{title}</ModalTitle>}
          {subtitle && <ModalSubtitle id={descId}>{subtitle}</ModalSubtitle>}
        </HeaderContent>
        {showCloseButton && (
          <IconButton
            aria-label={t("core:close")}
            onClick={onClose}
            disabled={closeDisabled}
            size="small"
            sx={(theme) => ({
              color: theme.palette.text.secondary,
              [theme.breakpoints.down("sm")]: {
                width: 44,
                height: 44,
                flexShrink: 0,
              },
              transition: theme.transitions.create(["color", "background-color"], {
                duration: theme.transitions.duration.shorter,
              }),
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
      </ModalHeader>

      <ModalContent>
        {open && <ConnectionNotice inDialog />}
        {children}
      </ModalContent>

      {actions && <ModalActions>{actions}</ModalActions>}
    </StyledDialog>
  );
};

export default BaseModal;
