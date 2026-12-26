import type { FC } from "react";
import { useId } from "react";
import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { TextInputProps } from "./types";
import {
  InputContainer,
  LabelTypography,
  RequiredStar,
  StyledTextField,
} from "./styles";

const TextInput: FC<TextInputProps> = ({
  label,
  labelAdornment,
  value,
  onChange,
  onBlur,
  onFocus,
  onKeyDown,
  type = "text",
  inputMode,
  placeholder,
  required = false,
  disabled = false,
  error = false,
  helperText,
  endAdornment,
  "aria-describedby": ariaDescribedBy,
  id,
  name,
  inputElementRef,
  fullWidth = true,
  autoFocus = false,
  autoComplete,
  multiline = false,
  rows,
  minRows,
  maxRows,
  "data-testid": dataTestIdProp,
  dataTestId,
}) => {
  const generatedId = useId();
  const theme = useTheme();
  const inputId = id ?? generatedId;
  const testId = dataTestIdProp ?? dataTestId;

  return (
    <InputContainer fullWidth={fullWidth} data-testid={testId}>
      {label && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
          <LabelTypography htmlFor={inputId}>
            {label}
            {required && <RequiredStar aria-hidden>*</RequiredStar>}
          </LabelTypography>
          {labelAdornment}
        </Box>
      )}
      <StyledTextField
        id={inputId}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        error={error}
        helperText={helperText}
        slotProps={{
          input: { endAdornment },
          htmlInput: {
            ref: inputElementRef, onFocus, onKeyDown, inputMode,
            "aria-required": required || undefined,
            required: theme.editorial && required,
            ...(ariaDescribedBy ? { "aria-describedby": ariaDescribedBy } : {}),
          },
        }}
        fullWidth
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        variant="outlined"
        multiline={multiline}
        rows={rows}
        minRows={minRows}
        maxRows={maxRows}
      />
    </InputContainer>
  );
};

export default TextInput;
