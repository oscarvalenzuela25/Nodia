import { GlobalStyles } from "@mui/material";
import { ThemePresetSelector as SharedThemePresetSelector } from "@nodia/ui-preferences/controls";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import useThemeStore from "../../store/configStore";

const feedbackStyles = { title: "nodia-theme-feedback-title" };

export default function ThemePresetSelector() {
  const { t } = useTranslation("layout");
  const themeId = useThemeStore((state) => state.themeId);
  const themeType = useThemeStore((state) => state.themeType);
  const changeTheme = useThemeStore((state) => state.handleChangeThemeId);

  return (
    <>
      <GlobalStyles styles={(theme) => ({
        "[data-sileo-title].nodia-theme-feedback-title": { color: theme.palette.text.inverse },
      })} />
      <SharedThemePresetSelector
        themeId={themeId}
        themeType={themeType}
        translate={(key, options) => t(key, options ?? {})}
        onChangeTheme={changeTheme}
        onThemeSaved={() => sileo.success({ title: t("theme_changed"), styles: feedbackStyles })}
        onThemeSaveError={() => sileo.error({ title: t("theme_save_error"), styles: feedbackStyles })}
      />
    </>
  );
}
