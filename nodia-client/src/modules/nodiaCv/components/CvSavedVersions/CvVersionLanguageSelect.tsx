import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import type { CvVersionLanguage } from "../../infrastructure/pdfVersions";

type Props = {
  languages: readonly CvVersionLanguage[];
  value: CvVersionLanguage;
  disabled?: boolean;
  onChange: (language: CvVersionLanguage) => void;
};

export default function CvVersionLanguageSelect({ languages, value, disabled, onChange }: Props) {
  const { t } = useTranslation("nodiaCv");
  if (languages.length < 2) return null;
  return (
    <SelectSingleInput label={t("generation_language")} value={value} clearable={false} disabled={disabled}
      options={languages.map(language => ({ value: language, label: t(`document_language.${language}`) }))}
      onChange={next => { if (next === "es" || next === "en") onChange(next); }} />
  );
}
