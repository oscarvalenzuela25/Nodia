import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  type CountryCode,
} from "libphonenumber-js/max";
import SelectSingleInput from "../SelectSingleInput";
import type { SelectSingleInputProps } from "../SelectSingleInput/types";
import { CountryFlag, CountryFlagFallback, Wrapper } from "./styles";

const flagAssets = import.meta.glob<string>("../../../../node_modules/country-flag-icons/3x2/??.svg", {
  eager: true,
  import: "default",
  query: "?url&no-inline",
});
const flagsByCountry = new Map(Object.entries(flagAssets).map(([path, url]) => [path.slice(-6, -4), url]));

type Props = Omit<
  SelectSingleInputProps,
  "options" | "onChange" | "value" | "clearable"
> & {
  value: CountryCode;
  onChange: (country: CountryCode) => void;
  preferredCountry?: CountryCode;
};
export default function PhoneCountryInput({
  value,
  onChange,
  label,
  language,
  preferredCountry,
  compactAdornment = false,
  ...props
}: Props) {
  const { t, i18n } = useTranslation("core", { lng: language });
  const locale = language ?? i18n.language;
  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "region" });
    return getCountries()
      .map((country) => ({ country, name: names.of(country) ?? country }))
      .sort((a, b) => {
        const priority = Number(b.country === preferredCountry) - Number(a.country === preferredCountry);
        return priority || a.name.localeCompare(b.name, locale);
      })
      .map(({ country, name }) => {
        const callingCode = getCountryCallingCode(country);
        const flag = flagsByCountry.get(country);
        return {
          value: country,
          label: compactAdornment ? `+${callingCode} ${name}` : `${name} (+${callingCode})`,
          startAdornment: compactAdornment
            ? flag
              ? <CountryFlag src={flag} alt="" loading="lazy" />
              : <CountryFlagFallback aria-hidden="true">{country}</CountryFlagFallback>
            : undefined,
        };
      });
  }, [locale, compactAdornment, preferredCountry]);
  return (
    <Wrapper>
      <SelectSingleInput
        {...props}
        label={label ?? t("phone_country")}
        language={language}
        compactAdornment={compactAdornment}
        value={value}
        onChange={(country) => {
          if (country && isSupportedCountry(country))
            onChange(country as CountryCode);
        }}
        options={countries}
        clearable={false}
      />
    </Wrapper>
  );
}
