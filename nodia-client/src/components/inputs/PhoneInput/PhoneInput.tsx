import { useId, useRef, type Ref } from "react";
import { getCountryCallingCode, type CountryCode } from "libphonenumber-js/max";
import Box from "@mui/material/Box";
import FormHelperText from "@mui/material/FormHelperText";
import InputAdornment from "@mui/material/InputAdornment";
import PhoneCountryInput from "../PhoneCountryInput";
import type { TextInputProps } from "../TextInput/types";
import {
  InputContainer,
  LabelTypography,
  RequiredStar,
  StyledTextField,
} from "../TextInput/styles";
import { IntegratedPhoneField, PhoneFields } from "./styles";

type Props = Omit<
  TextInputProps,
  "type" | "multiline" | "rows" | "minRows" | "maxRows"
> & {
  country: CountryCode;
  onCountryChange: (country: CountryCode) => void;
  language?: string;
  layout?: "separate" | "integrated";
  preferredCountry?: CountryCode;
  ref?: Ref<HTMLInputElement>;
};
export default function PhoneInput({
  country,
  onCountryChange,
  language,
  layout = "separate",
  preferredCountry,
  label,
  labelAdornment,
  value,
  onChange,
  onBlur,
  ref,
  name,
  id,
  required,
  disabled,
  error,
  helperText,
  placeholder,
  autoFocus,
  "data-testid": testId,
  dataTestId,
}: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const integratedField = useRef<HTMLDivElement>(null);
  const integrated = layout === "integrated";
  const sharedLabel = integrated || Boolean(label && labelAdornment);
  const helperId = helperText ? inputId + "-helper" : undefined;
  const phoneLabel = label && (
    <LabelTypography htmlFor={inputId}>
      {label}
      {required && <RequiredStar aria-hidden="true">*</RequiredStar>}
    </LabelTypography>
  );
  const countrySelector = (
    <PhoneCountryInput
      id={inputId + "-country"}
      language={language}
      hideLabel={sharedLabel}
      compactAdornment={integrated}
      preferredCountry={preferredCountry}
      popoverAnchor={integrated ? () => integratedField.current : undefined}
      value={country}
      onChange={onCountryChange}
      disabled={disabled}
    />
  );
  const numberField = (
    <StyledTextField
      id={inputId}
      name={name}
      type="tel"
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      error={error}
      helperText={integrated ? undefined : helperText}
      placeholder={placeholder}
      fullWidth
      autoFocus={autoFocus}
      sx={sharedLabel && !integrated ? { "& .MuiOutlinedInput-root": { minHeight: 44 } } : undefined}
      slotProps={{
        input: integrated ? {
          startAdornment: (
            <InputAdornment position="start" aria-hidden="true" disableTypography>
              +{getCountryCallingCode(country)}
            </InputAdornment>
          ),
        } : undefined,
        htmlInput: {
          ref,
          "aria-required": required,
          ...(integrated ? { "aria-describedby": helperId } : {}),
          autoComplete: "tel-national",
        },
      }}
    />
  );
  if (integrated) {
    return (
      <InputContainer fullWidth sx={{ gridColumn: "1 / -1", minWidth: 0 }} data-testid={testId ?? dataTestId}>
        {(phoneLabel || labelAdornment) && (
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5, minWidth: 0 }}>
            {phoneLabel}
            {labelAdornment}
          </Box>
        )}
        <IntegratedPhoneField ref={integratedField} data-error={error || undefined} data-disabled={disabled || undefined}>
          {countrySelector}
          {numberField}
        </IntegratedPhoneField>
        {helperText && <FormHelperText id={helperId} error={error} disabled={disabled}>{helperText}</FormHelperText>}
      </InputContainer>
    );
  }
  return (
    <PhoneFields data-testid={testId ?? dataTestId} sx={sharedLabel ? { rowGap: 0.75 } : undefined}>
      {sharedLabel && (
        <Box sx={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5, minWidth: 0 }}>
          {phoneLabel}
          {labelAdornment}
        </Box>
      )}
      {countrySelector}
      <InputContainer fullWidth>
        {!sharedLabel && phoneLabel}
        {numberField}
      </InputContainer>
    </PhoneFields>
  );
}
