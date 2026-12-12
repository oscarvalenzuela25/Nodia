import { Stack } from "@mui/material";
import { LanguageSelector, ThemeModeToggle, ThemePresetSelector } from "@nodia/ui-preferences/controls";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { useLanguage } from "../translate";
import { languageOptions, normalizeLanguage } from "../translate/locales";
import { readModeOverride, useAppearance } from "./appearance";

const feedbackStyles = { title: "nodia-theme-feedback-title" };

export default function AppearanceControls() {
  const { t, i18n } = useTranslation("layout");
  const { themeId, themeType, changeTheme, changeMode } = useAppearance();
  const { language, changeLanguage } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const override = readModeOverride(location.search);
  const effectiveMode = override ?? themeType;
  const options = languageOptions.map((option) => ({
    ...option,
    label: option.usesEnglishFallback
      ? t("language_english_fallback", { language: option.label })
      : option.label,
  }));
  const activeOption = options.find((option) => option.id === language);

  function onToggle() {
    const next = effectiveMode === "dark" ? "light" : "dark";
    try {
      changeMode(next);
      if (override) {
        const parameters = new URLSearchParams(location.search);
        parameters.delete("theme");
        void navigate(
          { pathname: location.pathname, search: parameters.toString(), hash: location.hash },
          { replace: true, preventScrollReset: true },
        );
      }
      sileo.success({ title: t("theme_mode_changed"), styles: feedbackStyles });
    } catch {
      sileo.error({ title: t("theme_save_error"), styles: feedbackStyles });
    }
  }

  async function onLanguageChange(value: string) {
    const code = normalizeLanguage(value);
    if (!code) return false;
    try {
      if (await changeLanguage(code)) {
        sileo.success({ title: i18n.t("layout:language_changed"), styles: feedbackStyles });
      }
      return true;
    } catch {
      sileo.error({ title: t("language_save_error"), styles: feedbackStyles });
      return false;
    }
  }

  return (
    <Stack direction="row" sx={{ alignItems: "center", gap: 0.5, flexShrink: 0 }}>
      <ThemePresetSelector
        themeId={themeId}
        themeType={effectiveMode}
        onChangeTheme={changeTheme}
        translate={(key, options) => t(key, options)}
        onThemeSaved={() => sileo.success({ title: t("theme_changed"), styles: feedbackStyles })}
        onThemeSaveError={() => sileo.error({ title: t("theme_save_error"), styles: feedbackStyles })}
      />
      <ThemeModeToggle themeType={effectiveMode} onToggle={onToggle} label={t("toggle_theme")} />
      <LanguageSelector
        language={language}
        options={options}
        triggerLabel={t("toggle_language_label", { language: activeOption?.label ?? language })}
        menuLabel={t("toggle_language")}
        onChangeLanguage={onLanguageChange}
      />
    </Stack>
  );
}
