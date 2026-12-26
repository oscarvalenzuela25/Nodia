import type { FC, KeyboardEvent, MouseEvent } from "react";
import { useState, useMemo, useId, useRef } from "react";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import {
  IconButton,
  InputAdornment,
  Typography,
  Box,
  Button,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";

import {
  DEFAULT_MODULE_ICON_KEY,
  ICON_REGISTRY,
} from "../../../store/generalSettings/moduleIcons";
import { AVAILABLE_ICONS } from "../../../store/generalSettings/iconCatalog";
import type { IconSelectProps } from "./types";
import {
  SelectContainer,
  LabelTypography,
  RequiredStar,
  SelectTrigger,
  ValueContainer,
  SelectedText,
  PlaceholderText,
  StyledPopover,
  SearchContainer,
  SearchField,
  OptionsContainer,
  IconOptionButton,
  IconLabel,
  HelperTypography,
} from "./styles";

const IconSelect: FC<IconSelectProps> = ({
  label,
  value = null,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  error = false,
  helperText,
  id,
  fullWidth = true,
  clearable = true,
  defaultIconKey = DEFAULT_MODULE_ICON_KEY,
  "data-testid": dataTestIdProp,
  dataTestId,
}) => {
  const { t } = useTranslation(["modules", "core"]);
  const editorial = useTheme().editorial;
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const testId = dataTestIdProp ?? dataTestId ?? "icon-select";
  const popoverId = inputId + "-picker";
  const helperId = inputId + "-helper";
  const valueId = inputId + "-value";
  const searchInput = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLDivElement>(null);

  const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  const isOpen = Boolean(anchorEl);

  const icons = useMemo(
    () => AVAILABLE_ICONS.map((item) =>
      item.labelKey ? { ...item, label: t(item.labelKey, item.label) } : item
    ),
    [t]
  );

  const selectedDef = useMemo(() => {
    if (!value) return null;
    return icons.find((item) => item.key === value) ?? null;
  }, [icons, value]);

  const defaultDef = useMemo(() => {
    return (
      icons.find((item) => item.key === defaultIconKey) ?? icons[0]
    );
  }, [defaultIconKey, icons]);

  const SelectedIconComponent = selectedDef
    ? selectedDef.Component
    : value && Object.hasOwn(ICON_REGISTRY, value)
    ? ICON_REGISTRY[value]
    : null;

  const DefaultIconComponent = defaultDef?.Component ?? null;

  const filteredIcons = useMemo(() => {
    if (!searchTerm.trim()) return icons;
    const term = searchTerm.toLowerCase().trim();
    return icons.filter(
      (item) =>
        item.key.toLowerCase().includes(term) ||
        item.label.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.keywords?.some((k) => k.toLowerCase().includes(term))
    );
  }, [icons, searchTerm]);

  const focusableOptions = () => Array.from(options.current?.querySelectorAll<HTMLElement>("[role=option]") ?? []);

  const enterOptions = (event: KeyboardEvent) => {
    if (!editorial || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const choices = focusableOptions();
    if (!choices.length) return;
    event.preventDefault();
    (event.key === "ArrowUp" ? choices.at(-1) : choices.find(choice => choice.tabIndex === 0))?.focus();
  };

  const moveWithinOptions = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!editorial || !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const choices = focusableOptions();
    const index = choices.findIndex(choice => choice === event.target);
    if (index < 0) return;
    event.preventDefault();
    const last = choices.length - 1;
    const direction = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
    const next = event.key === "Home" ? 0
      : event.key === "End" ? last
      : Math.min(last, Math.max(0, index + direction));
    choices[next]?.focus();
  };

  const handleOpen = (e: MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    setAnchorEl(e.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setSearchTerm("");
    setFocusedKey(null);
  };

  const handleSelectIcon = (iconKey: string | null) => {
    if (disabled) return;
    onChange(iconKey);
    handleClose();
  };

  const handleClear = (e: MouseEvent<unknown>) => {
    e.stopPropagation();
    if (editorial) trigger.current?.focus();
    onChange(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || (editorial && e.target !== e.currentTarget)) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isOpen) {
        setAnchorEl(e.currentTarget);
      }
    } else if (e.key === "Escape" && isOpen) {
      handleClose();
    }
  };

  const resolvedPlaceholder =
    placeholder ?? t("modules:form.icon_placeholder", "Por defecto (automático)");

  const historical = Boolean(editorial && value && !SelectedIconComponent);
  const displayedHelp = historical ? t("modules:form.icon_historical") : helperText;
  const canClear = clearable && Boolean(value) && !disabled;
  const preferred = filteredIcons.find(item => item.key === focusedKey)
    ?? filteredIcons.find(item => item.key === value) ?? filteredIcons[0];

  const clearControl = canClear && (
    <IconButton
      type="button"
      size="small"
      onClick={handleClear}
      aria-label={t("core:clear")}
      data-testid={testId + "-clear"}
      sx={editorial ? {
        position: "absolute",
        insetInlineEnd: 30,
        insetBlockStart: "50%",
        transform: "translateY(-50%)",
        width: 44,
        height: 44,
      } : { p: 0.5 }}
    >
      <CloseIcon fontSize="small" />
    </IconButton>
  );

  return (
    <SelectContainer fullWidth={fullWidth} data-testid={testId + "-container"}>
      {label && (
        <LabelTypography htmlFor={inputId} required={required}>
          {label}
          {required && <RequiredStar aria-hidden={editorial || undefined}>*</RequiredStar>}
        </LabelTypography>
      )}

      <Box sx={editorial ? { position: "relative", minWidth: 0 } : { display: "contents" }}>
        <SelectTrigger
          id={inputId}
          ref={trigger}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-haspopup={editorial ? "dialog" : "listbox"}
          aria-expanded={isOpen}
          aria-label={label ?? t("modules:form.icon_picker")}
          aria-controls={editorial && isOpen ? popoverId : undefined}
          aria-disabled={editorial ? disabled : undefined}
          aria-invalid={editorial && error ? true : undefined}
          aria-describedby={editorial ? valueId + (displayedHelp ? " " + helperId : "") : undefined}
          isOpen={isOpen}
          isError={error}
          isDisabled={disabled}
          onClick={handleOpen}
          onKeyDown={handleKeyDown}
          data-testid={testId + "-trigger"}
        >
          <ValueContainer id={valueId} sx={editorial && canClear ? { marginInlineEnd: 5.5 } : undefined}>
            {SelectedIconComponent ? (
              <>
                <SelectedIconComponent fontSize="small" color="primary" sx={{ flexShrink: 0 }} />
                <SelectedText title={editorial ? value ?? undefined : undefined}>
                  {selectedDef ? selectedDef.label : value}{!editorial || selectedDef ? " (" + value + ")" : ""}
                </SelectedText>
              </>
            ) : (
              <>
                {DefaultIconComponent && (
                  <DefaultIconComponent fontSize="small" sx={{ color: editorial ? "text.secondary" : "text.disabled", flexShrink: 0 }} />
                )}
                {historical ? <SelectedText title={value ?? undefined}>{value}</SelectedText> : <PlaceholderText>{resolvedPlaceholder}</PlaceholderText>}
              </>
            )}
          </ValueContainer>

          <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
            {!editorial && clearControl}
            <KeyboardArrowDownIcon
              fontSize="small"
              sx={{
                color: "text.secondary",
                transition: "transform 0.2s ease",
                transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                ...(editorial && { "@media (prefers-reduced-motion: reduce)": { transition: "none" } }),
              }}
            />
          </Box>
        </SelectTrigger>
        {editorial && clearControl}
      </Box>

      {displayedHelp && <HelperTypography id={helperId} isError={error}>{displayedHelp}</HelperTypography>}

      <StyledPopover
        open={isOpen}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "left",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "left",
        }}
        slotProps={{
          transition: editorial ? {
            onEntered: () => {
              const search = searchInput.current;
              const active = search?.ownerDocument.activeElement;
              if (active === search?.closest("[role=dialog]") || active === trigger.current) search?.focus();
            },
          } : undefined,
          paper: {
            id: editorial ? popoverId : undefined,
            role: editorial ? "dialog" : undefined,
            "aria-label": editorial ? t("modules:form.icon_picker") : undefined,
            "aria-modal": editorial || undefined,
            sx: {
              width: anchorEl ? `${Math.max(anchorEl.clientWidth, 480)}px` : 480,
              maxWidth: "min(640px, calc(100vw - 32px))",
              overflow: "hidden",
            },
          },
        }}
      >
        <SearchContainer>
          <SearchField
            size="small"
            fullWidth
            autoFocus
            inputRef={searchInput}
            value={searchTerm}
            onKeyDown={enterOptions}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setFocusedKey(null);
            }}
            placeholder={t("modules:form.search_icon", "Buscar ícono...")}
            data-testid={`${testId}-search`}
            slotProps={{
              htmlInput: editorial ? { "aria-label": t("modules:form.search_icon") } : undefined,
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: "text.secondary" }} />
                  </InputAdornment>
                ),
                endAdornment: searchTerm ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label={editorial ? t("core:clear_search") : undefined}
                      onClick={() => {
                        if (editorial) searchInput.current?.focus();
                        setSearchTerm("");
                        setFocusedKey(null);
                      }}
                      sx={editorial ? { width: 44, height: 44 } : undefined}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
          <Box sx={{ mt: 1, display: "flex", justifyContent: "flex-end" }}>
            <Button
              size="small"
              variant="text"
              color="inherit"
              startIcon={<BlockOutlinedIcon fontSize="small" />}
              onClick={() => handleSelectIcon(null)}
              data-testid={`${testId}-default-option`}
              sx={{
                textTransform: "none",
                fontSize: "0.75rem",
                color: !value ? "primary.main" : "text.secondary",
                fontWeight: !value ? 600 : 400,
                ...(editorial && { minHeight: 44 }),
              }}
            >
              {t("modules:form.default_icon", "Usar ícono por defecto")}
            </Button>
          </Box>
        </SearchContainer>

        <OptionsContainer
          ref={options}
          role="listbox"
          onKeyDown={moveWithinOptions}
          aria-label={editorial ? t("modules:form.icon_results") : undefined}
          data-testid={`${testId}-options`}>
          {filteredIcons.length === 0 ? (
            <Box
              sx={{
                gridColumn: "1 / -1",
                py: 4,
                textAlign: "center",
                color: "text.secondary",
              }}
            >
              <Typography variant="body2" role={editorial ? "status" : undefined}>
                {t("modules:form.no_icons_found", "No se encontraron íconos")}
              </Typography>
            </Box>
          ) : (
            filteredIcons.map((item) => {
              const isSelected = value === item.key;
              const IconComp = item.Component;

              return (
                <IconOptionButton
                  key={item.key}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={editorial ? (preferred?.key === item.key ? 0 : -1) : undefined}
                  onFocus={editorial ? () => setFocusedKey(item.key) : undefined}
                  onKeyDown={editorial ? event => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleSelectIcon(item.key);
                    }
                  } : undefined}
                  isSelected={isSelected}
                  onClick={() => handleSelectIcon(item.key)}
                  data-testid={`${testId}-option-${item.key}`}
                  title={`${item.label} (${item.key})`}
                >
                  <IconComp fontSize="medium" />
                  <IconLabel>{item.label}</IconLabel>
                </IconOptionButton>
              );
            })
          )}
        </OptionsContainer>
      </StyledPopover>
    </SelectContainer>
  );
};

export default IconSelect;
