import { Stack } from "@mui/material";
import { LanguageSelector, ThemeModeToggle, ThemePresetSelector } from "@nodia/ui-preferences/controls";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { useLanguage } from "../translate";
import { languageCodes, normalizeLanguage } from "../translate/locales";
import { readModeOverride, useAppearance } from "./appearance";

const feedbackStyles = { title: "nodia-theme-feedback-title" };

export default function AppearanceControls({ children }: { children?: ReactNode }) {
  const { t, i18n } = useTranslation("layout");
  const { themeId, themeType, changeTheme, changeMode } = useAppearance();
  const { language, changeLanguage } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const override = readModeOverride(location.search);
  const effectiveMode = override ?? themeType;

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
    <Stack direction="row" spacing={{ xs: 0.5, sm: 2 }} sx={{ alignItems: "center", flexShrink: 0 }}>
      <LanguageSelector
        language={language}
        options={languageCodes.map((id) => ({ id, label: t(`language_${id}`) }))}
        triggerLabel={t("toggle_language_label", { language: language.toUpperCase() })}
        menuLabel={t("toggle_language")}
        onChangeLanguage={onLanguageChange}
      />
      <ThemePresetSelector
        themeId={themeId}
        themeType={effectiveMode}
        onChangeTheme={changeTheme}
        translate={(key, options) => t(key, options ?? {})}
        onThemeSaved={() => sileo.success({ title: t("theme_changed"), styles: feedbackStyles })}
        onThemeSaveError={() => sileo.error({ title: t("theme_save_error"), styles: feedbackStyles })}
      />
      <ThemeModeToggle themeType={effectiveMode} onToggle={onToggle} label={t("toggle_theme")} />
      {children}
    </Stack>
  );
}
