import type { FC, ChangeEvent, FocusEvent } from "react";
import { useState, useEffect, useRef, useCallback, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { InputAdornment, IconButton } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import { INPUT_SEARCH_DEBOUNCE_MS } from "./constants";
import type { InputSearchProps } from "./types";
import { SearchTextField } from "./styles";

const InputSearch: FC<InputSearchProps> = ({
  value,
  onChange,
  placeholder,
  ariaLabel,
  onClear,
  disabled = false,
  fullWidth = true,
  size = "small",
  variant = "standard",
  className,
  debounceMs = INPUT_SEARCH_DEBOUNCE_MS,
  onFocus,
  onBlur,
  autoFocus = false,
  searchIconPosition = "start",
}) => {
  const { t } = useTranslation("core");
  const [prevValue, setPrevValue] = useState<string>(value);
  const [internalValue, setInternalValue] = useState<string>(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPendingSearch = useCallback(() => {
    if (timerRef.current === null) return;
    clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);
  const onChangeRef = useRef(onChange);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const initialFocusRef = useRef<{ origin: Element | null; handled: boolean } | null>(null);
  const isFocusedRef = useRef<boolean>(false);
  const wasFocusedBeforeDisabledRef = useRef<boolean>(false);

  if (value !== prevValue) {
    setPrevValue(value);
    setInternalValue(value);
  }

  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const input = inputRef.current;
    if (!autoFocus || !input || initialFocusRef.current?.handled) return;

    const { activeElement, body } = input.ownerDocument;
    const initialFocus = initialFocusRef.current ??= { origin: activeElement, handled: false };
    if (disabled) return;

    initialFocus.handled = true;
    if (activeElement === initialFocus.origin || activeElement === body) {
      input.focus({ preventScroll: true });
    }
  }, [autoFocus, disabled]);

  // A replacement value supersedes the term awaiting submission.
  useLayoutEffect(() => cancelPendingSearch, [cancelPendingSearch, value]);

  // Restore focus if the input was focused before being disabled
  useEffect(() => {
    if (disabled) {
      if (isFocusedRef.current) {
        wasFocusedBeforeDisabledRef.current = true;
      }
    } else if (wasFocusedBeforeDisabledRef.current) {
      wasFocusedBeforeDisabledRef.current = false;
      const input = inputRef.current;
      if (input && input.ownerDocument.activeElement === input.ownerDocument.body) {
        input.focus({ preventScroll: true });
      }
      isFocusedRef.current = input !== null && input.ownerDocument.activeElement === input;
    }
  }, [disabled]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInternalValue(newValue);
    isFocusedRef.current = true;

    cancelPendingSearch();

    if (debounceMs <= 0) {
      onChangeRef.current(newValue);
      inputRef.current?.focus();
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onChangeRef.current(newValue);
      // Ensure focus remains on input after search execution
      if (isFocusedRef.current) {
        inputRef.current?.focus();
      }
    }, debounceMs);
  };

  const handleClear = () => {
    cancelPendingSearch();
    setInternalValue("");
    onChangeRef.current("");
    onClear?.();
    isFocusedRef.current = true;
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    onFocus?.(e);
  };

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    if (!disabled) {
      isFocusedRef.current = false;
    }
    onBlur?.(e);
  };

  return (
    <SearchTextField
      inputRef={inputRef}
      value={internalValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder ?? t("search", "Buscar...")}
      disabled={disabled}
      fullWidth={fullWidth}
      size={size}
      className={className}
      variant={variant}
      slotProps={{
        htmlInput: { "aria-label": ariaLabel ?? placeholder ?? t("search") },
        input: {
          startAdornment: searchIconPosition === "start" ? (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" sx={{ color: "text.secondary", mr: 0.5 }} />
            </InputAdornment>
          ) : null,
          endAdornment: internalValue || searchIconPosition === "end" ? (
            <InputAdornment position="end">
              {searchIconPosition === "end" && <SearchIcon fontSize="small" sx={{ color: "text.secondary" }} />}
              {internalValue && <IconButton
                size="small"
                aria-label={t("clear_search")}
                disabled={disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleClear}
                edge="end"
                sx={{ p: 0.5 }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>}
            </InputAdornment>
          ) : null,
        },
      }}
    />
  );
};

export default InputSearch;
