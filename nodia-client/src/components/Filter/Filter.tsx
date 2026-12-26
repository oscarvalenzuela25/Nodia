import type { FC, ReactNode } from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import BaseModal from "../BaseModal";
import {
  FilterTrigger,
  FilterBadge,
  FilterActionsContainer,
  FilterRightActions,
} from "./styles";

type Props = {
  onFilter: () => void;
  onClear: () => void;
  children?: ReactNode;
  activeCount?: number;
  title?: string;
  subtitle?: string;
  triggerLabel?: string;
  disabled?: boolean;
  applyDisabled?: boolean;
  onOpen?: () => void;
};

const Filter: FC<Props> = ({
  onFilter,
  onClear,
  children,
  activeCount = 0,
  title,
  subtitle,
  triggerLabel,
  disabled = false,
  applyDisabled = false,
  onOpen,
}) => {
  const { t } = useTranslation("core");
  const { editorial } = useTheme();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const restoreAfterQuery = useRef(false);
  const dialogExited = useRef(true);
  const badgeId = useId();

  // MUI cannot restore focus to the trigger while the filter query disables it.
  const restoreTriggerFocus = useCallback(() => {
    const trigger = triggerRef.current;
    if (!restoreAfterQuery.current || !dialogExited.current || !trigger || trigger.disabled) return;
    restoreAfterQuery.current = false;
    if (trigger.ownerDocument.activeElement === trigger.ownerDocument.body) trigger.focus();
  }, []);

  useEffect(() => {
    if (!disabled && !isOpen) restoreTriggerFocus();
  }, [disabled, isOpen, restoreTriggerFocus]);

  const handleOpen = () => {
    if (!disabled) {
      dialogExited.current = false;
      restoreAfterQuery.current = false;
      onOpen?.();
      setIsOpen(true);
    }
  };
  const handleClose = () => setIsOpen(false);

  const handleApply = () => {
    if (disabled || applyDisabled) return;
    restoreAfterQuery.current = true;
    onFilter();
    handleClose();
  };

  const handleClear = () => {
    if (disabled) return;
    restoreAfterQuery.current = true;
    onClear();
    handleClose();
  };

  const hasActiveFilters = activeCount > 0;

  const modalActions = (
    <FilterActionsContainer>
      <Button
        variant={editorial ? "text" : "outlined"}
        color={editorial ? "inherit" : "error"}
        onClick={handleClear}
        disabled={disabled}
        sx={editorial ? undefined : { borderRadius: 2 }}
      >
        {t("clear_filters", "Limpiar filtros")}
      </Button>
      <FilterRightActions>
        <Button
          variant={editorial ? "outlined" : "contained"}
          color={editorial ? "inherit" : "error"}
          onClick={handleClose}
          sx={editorial ? undefined : (theme) => ({
            color: theme.palette.error.contrastText,
            borderRadius: 2,
          })}
        >
          {t("cancel", "Cancelar")}
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={handleApply}
          disabled={disabled || applyDisabled}
          sx={editorial ? undefined : (theme) => ({
            color: theme.palette.primary.contrastText,
            borderRadius: 2,
          })}
        >
          {t("filter_action", "Filtrar")}
        </Button>
      </FilterRightActions>
    </FilterActionsContainer>
  );

  return (
    <>
      <FilterTrigger
        ref={triggerRef}
        onClick={handleOpen}
        disabled={disabled}
        hasActiveFilters={hasActiveFilters}
        aria-label={triggerLabel ?? t("open_filters")}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-describedby={hasActiveFilters ? badgeId : undefined}
      >
        <TuneOutlinedIcon fontSize="small" />
        <span>{triggerLabel ?? t("filter", "Filtro")}</span>
        {hasActiveFilters && <FilterBadge id={badgeId}>{activeCount}</FilterBadge>}
      </FilterTrigger>

      <BaseModal
        open={isOpen}
        onClose={handleClose}
        onExited={() => {
          dialogExited.current = true;
          if (restoreAfterQuery.current) requestAnimationFrame(restoreTriggerFocus);
        }}
        title={title ?? t("filtering_by", "Filtrando por")}
        subtitle={subtitle}
        size="sm"
        actions={modalActions}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, py: 1 }}>
          {children}
        </Box>
      </BaseModal>
    </>
  );
};

export default Filter;
