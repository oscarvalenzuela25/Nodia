import type { FC, KeyboardEvent, MouseEvent } from "react";
import { useState, useMemo, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  LinearProgress,
  IconButton,
  InputAdornment,
  ListItemText,
  Typography,
  Box,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { visuallyHidden } from "@mui/utils";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import CheckIcon from "@mui/icons-material/Check";
import type { SelectSingleInputProps, SelectSingleOption } from "./types";
import {
  SelectContainer,
  LabelTypography,
  RequiredStar,
  SelectTrigger,
  ValueContainer,
  ClearSelectionSlot,
  SelectedText,
  PlaceholderText,
  StyledPopover,
  SearchContainer,
  SearchField,
  OptionsList,
  StyledMenuItem,
  HelperTypography,
} from "./styles";

const SelectSingleInput: FC<SelectSingleInputProps> = ({
  label,
  hideLabel = false,
  language,
  labelAdornment,
  controlAdornment,
  options,
  value = null,
  onChange,
  placeholder,
  searchable = true,
  searchPlaceholder,
  compactAdornment = false,
  popoverAnchor,
  popoverContainer,
  autoFocusSearch = true,
  disabled = false,
  onSearchChange, onLoadMore, hasMore = false, loadingOptions = false,
  searchWhileLoading = false,
  emptyOptionsContent,
  required = false,
  error = false,
  helperText,
  id,
  fullWidth = true,
  clearable = true,
  fullSizeClear = false,
  "data-testid": dataTestIdProp,
  dataTestId,
}) => {
  const { t } = useTranslation("core", { lng: language });
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const optionsId = `${inputId}-options`;
  const selectedValueId = `${inputId}-value`;
  const testId = dataTestIdProp ?? dataTestId;

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLUListElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLabel, setSelectedLabel] = useState<SelectSingleOption | null>(null);

  const isOpen = Boolean(anchorEl);

  const normalizedOptions: SelectSingleOption[] = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === "string") {
        return { value: opt, label: opt };
      }
      return opt;
    });
  }, [options]);

  const filteredOptions = useMemo(() => {
    if (!searchable || onSearchChange || !searchTerm.trim()) return normalizedOptions;
    const term = searchTerm.toLowerCase().trim();
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(term) ||
        opt.value.toLowerCase().includes(term)
    );
  }, [normalizedOptions, searchable, searchTerm, onSearchChange]);

  const selectedOption = useMemo(() => {
    if (!value) return null;
    return normalizedOptions.find((opt) => opt.value === value) ?? (selectedLabel?.value === value ? selectedLabel : { value, label: value });
  }, [normalizedOptions, value, selectedLabel]);

  const handleOpen = (e: MouseEvent<HTMLDivElement>) => {
    if (disabled || loadingOptions) return;
    setAnchorEl(popoverAnchor?.() ?? e.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setSearchTerm("");
    onSearchChange?.("");
  };

  const handleSelectOption = (optionValue: string) => {
    if (disabled || loadingOptions) return;
    setSelectedLabel(normalizedOptions.find((option) => option.value === optionValue) ?? null);
    onChange(optionValue);
    handleClose();
  };

  const handleClear = (e: MouseEvent<unknown>) => {
    e.stopPropagation();
    triggerRef.current?.focus();
    onChange(null);
  };

  const handleClearSearch = (e: MouseEvent<unknown>) => {
    e.stopPropagation();
    setSearchTerm("");
    onSearchChange?.("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || loadingOptions || e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " " || (compactAdornment && e.key === "ArrowDown")) {
      e.preventDefault();
      if (!isOpen) {
        setAnchorEl(popoverAnchor?.() ?? e.currentTarget);
      }
    } else if (e.key === "Escape" && isOpen) {
      handleClose();
    }
  };

  const focusFirstOption = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" || event.nativeEvent.isComposing || loadingOptions) return;
    const firstOption = optionsRef.current?.querySelector<HTMLElement>(
      '[role="option"]:not([aria-disabled="true"])',
    );
    if (!firstOption) return;
    event.preventDefault();
    firstOption.focus();
  };

  const searchLabel = searchPlaceholder ?? t("search", "Buscar...");

  const trigger = (
    <SelectTrigger
      id={inputId}
      ref={triggerRef}
      role="button"
      aria-label={label}
      aria-controls={isOpen ? optionsId : undefined}
      tabIndex={disabled || loadingOptions ? -1 : 0}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-disabled={disabled || loadingOptions}
      aria-invalid={error || undefined}
      aria-describedby={[
        selectedOption ? selectedValueId : "",
        helperText ? `${inputId}-helper` : "",
      ].filter(Boolean).join(" ") || undefined}
      onClick={handleOpen}
      onKeyDown={handleKeyDown}
      isOpen={isOpen}
      isError={error}
      isDisabled={disabled || loadingOptions}
      compactAdornment={compactAdornment}
    >
      <ValueContainer>
        {selectedOption ? (
          <>
            {compactAdornment && selectedOption.startAdornment}
            <SelectedText id={selectedValueId} sx={compactAdornment && selectedOption.startAdornment ? visuallyHidden : undefined}>
              {selectedOption.label}
            </SelectedText>
          </>
        ) : (
          <PlaceholderText>
            {placeholder ?? t("select_placeholder", "Seleccionar...")}
          </PlaceholderText>
        )}
      </ValueContainer>

      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexShrink: 0 }}>
        {clearable && selectedOption && !disabled && (
          <ClearSelectionSlot fullSize={fullSizeClear}>
            <IconButton
              size="small"
              aria-label={t("clear_selection")}
              onClick={handleClear}
              disabled={fullSizeClear && loadingOptions}
            >
              <CloseIcon fontSize="small" sx={{ fontSize: "1rem" }} />
            </IconButton>
          </ClearSelectionSlot>
        )}
        <KeyboardArrowDownIcon
          fontSize="small"
          sx={(theme) => ({
            color: error
              ? theme.palette.error.main
              : isOpen
              ? theme.palette.primary.main
              : theme.palette.text.secondary,
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: theme.transitions.create("transform", {
              duration: theme.transitions.duration.shorter,
            }),
          })}
        />
      </Box>
    </SelectTrigger>
  );

  return (
    <SelectContainer fullWidth={fullWidth} data-testid={testId}>
      {label && !hideLabel && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
          <LabelTypography htmlFor={inputId} required={required}>
            {label}
            {required && <RequiredStar>*</RequiredStar>}
          </LabelTypography>
          {labelAdornment}
        </Box>
      )}

      {controlAdornment ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "start", gap: 1 }}>
          {trigger}
          {controlAdornment}
        </Box>
      ) : trigger}

      <StyledPopover
        open={isOpen}
        anchorEl={anchorEl}
        container={popoverContainer}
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
          paper: {
            sx: {
              width: anchorEl ? anchorEl.clientWidth : "auto",
              minWidth: popoverAnchor ? 0 : 260,
            },
          },
        }}
      >
        {searchable && <SearchContainer onClick={(e) => e.stopPropagation()}>
          <SearchField
            autoFocus={autoFocusSearch}
            fullWidth
            size="small"
            value={searchTerm}
            disabled={searchWhileLoading ? disabled : loadingOptions}
            onChange={(e) => { setSearchTerm(e.target.value); onSearchChange?.(e.target.value); }}
            placeholder={searchLabel}
            onKeyDown={focusFirstOption}
            slotProps={{
              htmlInput: { "aria-label": searchLabel },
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
                      aria-label={t("clear_search")}
                      onClick={handleClearSearch}
                      edge="end"
                      sx={{ p: 0.5 }}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
        </SearchContainer>}

        {loadingOptions && <LinearProgress sx={{ height: 2 }} />}
        <OptionsList ref={optionsRef} id={optionsId} role="listbox"
          aria-label={label ?? placeholder ?? t("select_placeholder")}
          aria-multiselectable="false" autoFocusItem={isOpen && (!searchable || !autoFocusSearch)}>
          {filteredOptions.length === 0 ? (
            emptyOptionsContent == null && <Box sx={{ py: 2, px: 2, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary">
                {t("no_options_found", "No se encontraron resultados")}
              </Typography>
            </Box>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = value === opt.value;
              return (
                <StyledMenuItem
                  disabled={disabled || loadingOptions}
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  selected={isSelected}
                  onClick={() => handleSelectOption(opt.value)}
                >
                  {opt.startAdornment}
                  <ListItemText
                    primary={opt.label}
                    slotProps={{
                      primary: {
                        variant: "body2",
                        sx: { fontWeight: isSelected ? 600 : 400 },
                      },
                    }}
                  />
                  {isSelected && (
                    <CheckIcon
                      fontSize="small"
                      sx={{ color: "primary.main", fontSize: "1.1rem" }}
                    />
                  )}
                </StyledMenuItem>
              );
            })
          )}
        </OptionsList>
        {filteredOptions.length === 0 && emptyOptionsContent}
        {hasMore && <Button fullWidth disabled={loadingOptions || disabled} onClick={onLoadMore}>{t("load_more")}</Button>}
      </StyledPopover>

      {helperText && (
        <HelperTypography id={inputId + "-helper"} isError={error}>{helperText}</HelperTypography>
      )}
    </SelectContainer>
  );
};

export default SelectSingleInput;
