import { LanguageSelector as SharedLanguageSelector } from "@nodia/ui-preferences/controls";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from "../../translate";

export default function LanguageSelector() {
  const { t, i18n } = useTranslation(["layout", "translate"]);
  const language = i18n.language || DEFAULT_LANGUAGE;

  return (
    <SharedLanguageSelector
      language={language}
      options={SUPPORTED_LANGUAGES.map((id) => ({ id, label: t(`translate:${id}`) }))}
      triggerLabel={t("layout:toggle_language_label", { language: language.slice(0, 2).toUpperCase() })}
      menuLabel={t("layout:toggle_language")}
      onChangeLanguage={(id) => { void i18n.changeLanguage(id); }}
    />
  );
}
