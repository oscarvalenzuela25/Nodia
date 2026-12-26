import type { FC, KeyboardEvent, MouseEvent, SyntheticEvent } from "react";
import { useState, useMemo, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Checkbox,
  Chip,
  Button,
  LinearProgress,
  IconButton,
  InputAdornment,
  ListItemText,
  Typography,
  Box,
  Tooltip,
} from "@mui/material";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";
import CheckBoxIcon from "@mui/icons-material/CheckBox";
import CheckBoxOutlineBlankIcon from "@mui/icons-material/CheckBoxOutlineBlank";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import type { SelectMultipleInputProps, SelectMultipleOption } from "./types";
import {
  SelectContainer,
  LabelTypography,
  RequiredStar,
  SelectFrame,
  SelectTrigger,
  SelectedChipsContainer,
  PlaceholderText,
  StyledPopover,
  SearchContainer,
  SearchField,
  OptionsList,
  StyledMenuItem,
  HelperTypography,
} from "./styles";

const SelectMultipleInput: FC<SelectMultipleInputProps> = ({
  label,
  options,
  selectedOptions,
  value = [],
  onChange,
  placeholder,
  searchPlaceholder,
  disabled = false,
  onSearchChange, onLoadMore, hasMore = false, loadingOptions = false,
  searchWhileLoading = false,
  emptyOptionsContent,
  required = false,
  error = false,
  helperText,
  id,
  fullWidth = true,
}) => {
  const { t } = useTranslation("core");
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const optionsId = `${inputId}-options`;
  const helperId = `${inputId}-helper`;

  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLUListElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLabelCache, setSelectedLabelCache] = useState<Record<string, string>>({});

  const isOpen = Boolean(anchorEl);
  const isDisabled = disabled || loadingOptions;
  const triggerLabel = label ?? placeholder ?? t("select_placeholder");
  const searchLabel = searchPlaceholder ?? t("search");
  const selectionIds = value.map((_, index) => `${inputId}-selection-${index}`);

  const normalizedOptions: SelectMultipleOption[] = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === "string") {
        return { value: opt, label: opt };
      }
      return opt;
    });
  }, [options]);

  const filteredOptions = useMemo(() => {
    if (onSearchChange || !searchTerm.trim()) return normalizedOptions;
    const term = searchTerm.toLowerCase().trim();
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(term) ||
        opt.value.toLowerCase().includes(term)
    );
  }, [normalizedOptions, searchTerm, onSearchChange]);

  const handleOpen = () => {
    if (!isDisabled) setAnchorEl(triggerRef.current);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setSearchTerm("");
    onSearchChange?.("");
  };

  const handleToggleOption = (optionValue: string) => {
    if (disabled || loadingOptions) return;
    const option = normalizedOptions.find((item) => item.value === optionValue);
    if (option) setSelectedLabelCache((labels) => ({ ...labels, [option.value]: option.label }));
    const isSelected = value.includes(optionValue);
    if (isSelected) {
      onChange(value.filter((v) => v !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  const isAllSelected = useMemo(() => {
    if (filteredOptions.length === 0) return false;
    return filteredOptions.every((opt) => value.includes(opt.value));
  }, [filteredOptions, value]);

  const isSomeSelected = useMemo(() => {
    return filteredOptions.some((opt) => value.includes(opt.value));
  }, [filteredOptions, value]);

  const handleToggleSelectAll = () => {
    if (disabled || loadingOptions || filteredOptions.length === 0) return;
    setSelectedLabelCache((labels) => ({ ...labels, ...Object.fromEntries(filteredOptions.map((option) => [option.value, option.label])) }));
    const visibleValues = new Set(filteredOptions.map((option) => option.value));
    onChange(isAllSelected ? value.filter((selected) => !visibleValues.has(selected))
      : Array.from(new Set([...value, ...visibleValues])));
  };

  const handleDeleteChip = (e: SyntheticEvent, optionValue: string) => {
    e.stopPropagation();
    if (isDisabled) return;
    triggerRef.current?.focus();
    onChange(value.filter((v) => v !== optionValue));
  };

  const handleClearSearch = (e: MouseEvent<unknown>) => {
    e.stopPropagation();
    setSearchTerm("");
    onSearchChange?.("");
    searchRef.current?.focus();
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

  const selectedLabelsMap = useMemo(() => {
    const map = new Map<string, string>(Object.entries(selectedLabelCache));
    selectedOptions?.forEach((opt) => map.set(opt.value, opt.label));
    normalizedOptions.forEach((opt) => map.set(opt.value, opt.label));
    return map;
  }, [normalizedOptions, selectedLabelCache, selectedOptions]);

  return (
    <SelectContainer fullWidth={fullWidth}>
      {label && (
        <LabelTypography htmlFor={inputId} required={required}>
          {label}
          {required && <RequiredStar>*</RequiredStar>}
        </LabelTypography>
      )}

      <SelectFrame
        isOpen={isOpen}
        isError={error}
        isDisabled={isDisabled}
      >
        <SelectTrigger
          id={inputId}
          ref={triggerRef}
          aria-label={triggerLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? optionsId : undefined}
          aria-invalid={error || undefined}
          aria-describedby={[...selectionIds, ...(helperText ? [helperId] : [])].join(" ") || undefined}
          disableRipple
          disabled={disabled || (loadingOptions && !searchWhileLoading)}
          aria-disabled={loadingOptions || undefined}
          tabIndex={loadingOptions && searchWhileLoading ? -1 : undefined}
          onClick={handleOpen}
        />
        <SelectedChipsContainer>
          {value.length === 0 ? (
            <PlaceholderText>
              {placeholder ?? t("select_placeholder", "Seleccionar...")}
            </PlaceholderText>
          ) : (
            value.map((val, index) => {
              const displayLabel = selectedLabelsMap.get(val) ?? val;
              return (
                <Chip
                  key={val}
                  label={displayLabel}
                  slotProps={{ label: { id: selectionIds[index] } }}
                  title={displayLabel}
                  size="small"
                  color="primary"
                  variant="outlined"
                  aria-label={isDisabled ? undefined : t("remove_selection_option", { label: displayLabel })}
                  onDelete={isDisabled ? undefined : (e) => handleDeleteChip(e, val)}
                  onKeyDown={isDisabled ? undefined : (event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    handleDeleteChip(event, val);
                  }}
                  sx={(theme) => ({
                    borderRadius: theme.editorial ? editorialBorderRadius : "6px",
                    fontWeight: 500,
                    height: theme.editorial ? "auto" : "26px",
                    minHeight: "26px",
                    maxWidth: "100%",
                    ...(theme.editorial && {
                      "& .MuiChip-label": { py: 0.25, whiteSpace: "normal", overflowWrap: "anywhere" },
                      "& .MuiChip-deleteIcon": { flexShrink: 0 },
                    }),
                  })}
                />
              );
            })
          )}
        </SelectedChipsContainer>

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
            flexShrink: 0,
            ml: 1,
            pointerEvents: "none",
          })}
        />
      </SelectFrame>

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
          paper: {
            sx: {
              width: anchorEl ? anchorEl.clientWidth : "auto",
              minWidth: 260,
            },
          },
        }}
      >
        <SearchContainer onClick={(e) => e.stopPropagation()}>
          <SearchField
            autoFocus
            inputRef={searchRef}
            fullWidth
            size="small"
            value={searchTerm}
            disabled={disabled || (loadingOptions && !searchWhileLoading)}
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
                      disabled={disabled}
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
          {normalizedOptions.length >= 2 && (
            <Tooltip
              title={
                isAllSelected
                  ? t(onSearchChange ? "deselect_loaded" : "deselect_all")
                  : t(onSearchChange ? "select_loaded" : "select_all")
              }
              arrow
              placement="top"
            >
              <Box sx={{ display: "inline-flex", alignItems: "center" }}>
                <Checkbox
                  size="small"
                  checked={isAllSelected}
                  indeterminate={isSomeSelected && !isAllSelected}
                  onChange={handleToggleSelectAll}
                  disabled={disabled || loadingOptions || filteredOptions.length === 0}
                  color="primary"
                  slotProps={{
                    input: {
                      "aria-label": isAllSelected
                        ? t(onSearchChange ? "deselect_loaded" : "deselect_all")
                        : t(onSearchChange ? "select_loaded" : "select_all"),
                      "aria-checked": isSomeSelected && !isAllSelected ? "mixed" : isAllSelected,
                    },
                  }}
                  sx={{
                    p: 0.5,
                    flexShrink: 0,
                  }}
                />
              </Box>
            </Tooltip>
          )}
        </SearchContainer>

        {loadingOptions && <LinearProgress sx={{ height: 2 }} />}
        <OptionsList
          ref={optionsRef}
          id={optionsId}
          role="listbox"
          aria-label={triggerLabel}
          aria-multiselectable="true"
          aria-busy={loadingOptions || undefined}
        >
          {filteredOptions.map((opt) => {
            const isChecked = value.includes(opt.value);
            const CheckedIcon = isChecked ? CheckBoxIcon : CheckBoxOutlineBlankIcon;
            return (
              <StyledMenuItem
                disabled={isDisabled}
                key={opt.value}
                role="option"
                aria-selected={isChecked}
                selected={isChecked}
                onClick={() => handleToggleOption(opt.value)}
              >
                <CheckedIcon fontSize="small" sx={{ m: 0.5, color: isChecked ? "primary.main" : "text.secondary" }} />
                <ListItemText
                  primary={opt.label}
                  slotProps={{
                    primary: {
                      variant: "body2",
                      sx: { fontWeight: isChecked ? 600 : 400 },
                    },
                  }}
                />
              </StyledMenuItem>
            );
          })}
        </OptionsList>
        {!loadingOptions && filteredOptions.length === 0 && (emptyOptionsContent ?? (
          <Typography role="status" variant="body2" color="text.secondary" sx={{ p: 2, textAlign: "center" }}>
            {t("no_options_found")}
          </Typography>
        ))}
        {hasMore && <Button fullWidth disabled={loadingOptions || disabled} onClick={onLoadMore}>{t("load_more")}</Button>}
      </StyledPopover>

      {helperText && (
        <HelperTypography id={helperId} isError={error}>{helperText}</HelperTypography>
      )}
    </SelectContainer>
  );
};

export default SelectMultipleInput;
