import { ThemeModeToggle } from "@nodia/ui-preferences/controls";
import { useTranslation } from "react-i18next";
import useThemeStore from "../../store/configStore";

export default function ThemeSelector() {
  const { themeType, handleToggleThemeType } = useThemeStore();
  const { t } = useTranslation("layout");

  return (
    <ThemeModeToggle
      themeType={themeType}
      label={t("toggle_theme")}
      onToggle={handleToggleThemeType}
    />
  );
}
