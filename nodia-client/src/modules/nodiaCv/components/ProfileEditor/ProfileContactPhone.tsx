import type { ReactNode } from "react";
import { Checkbox, FormControlLabel, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Controller, useController, type Control } from "react-hook-form";
import PhoneInput from "../../../../components/inputs/PhoneInput";
import { DEFAULT_PHONE_COUNTRY, phoneContactParts } from "../../../../utils/phoneNumbers";
import type { CvContentLanguage, ProfileForm, ProfileInput } from "../../infrastructure/profileSchema";

export default function ProfileContactPhone({ id, label, labelAdornment, control, prefix, disabled, language }: {
  id: string;
  label: string;
  labelAdornment: ReactNode;
  control: Control<ProfileForm, unknown, ProfileInput>;
  prefix: "" | `translations.${CvContentLanguage}.`;
  disabled: boolean;
  language?: CvContentLanguage;
}) {
  const { t } = useTranslation("nodiaCv", { lng: language });
  const { field: countryField } = useController({ control, name: `${prefix}contact.phone_country` });
  const { field: whatsapp } = useController({ control, name: `${prefix}contact.whatsapp_enabled` });
  const whatsappLabel = (
    <FormControlLabel
      label={t("profile_show_whatsapp")}
      disabled={disabled}
      sx={{ minHeight: 44, ml: 0, mr: 0, "& .MuiFormControlLabel-label": { typography: "body2" } }}
      control={
        <Checkbox
          name={whatsapp.name}
          checked={whatsapp.value ?? false}
          onBlur={whatsapp.onBlur}
          onChange={(_, checked) => whatsapp.onChange(checked)}
        />
      }
    />
  );

  return (
    <Stack sx={{ gridColumn: "1 / -1", minWidth: 0, alignItems: "flex-start" }}>
      <Controller control={control} name={`${prefix}contact.phone`} render={({ field: phone, fieldState }) => {
        const draft = phone.value ?? "";
        const current = countryField.value ? { country: countryField.value, number: draft } : phoneContactParts(draft);

        return <PhoneInput
          id={id}
          ref={phone.ref}
          name={phone.name}
          language={language}
          layout="integrated"
          preferredCountry={DEFAULT_PHONE_COUNTRY}
          label={label}
          labelAdornment={labelAdornment}
          country={current.country}
          value={current.number}
          onCountryChange={country => {
            countryField.onChange(country);
            phone.onChange(current.number);
          }}
          onChange={event => {
            const value = event.target.value;
            const parts = phoneContactParts(value);
            const country = parts.number === value ? current.country : parts.country;
            if (countryField.value !== country) countryField.onChange(country);
            phone.onChange(parts.number);
          }}
          onBlur={phone.onBlur}
          disabled={disabled}
          error={Boolean(fieldState.error)}
          helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
        />;
      }} />
      {whatsappLabel}
    </Stack>
  );
}
