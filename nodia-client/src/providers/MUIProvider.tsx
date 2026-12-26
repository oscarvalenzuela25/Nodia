import { useEffect, useMemo, type FC, type PropsWithChildren } from "react";
import { CssBaseline } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import { observeSharedAppearance } from "@nodia/ui-preferences/appearance";
import { Toaster } from "sileo";
import useThemeType from "../hooks/useThemeType";
import useThemeStore, { restoreSharedAppearance } from "../store/configStore";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { esES, enUS } from "@mui/x-date-pickers/locales";
import { useTranslation } from "react-i18next";
import { cacheReaderAppearance } from "../theme/cacheReaderAppearance";
import "dayjs/locale/es";
import "dayjs/locale/en";

type Props = PropsWithChildren;

const MUIProvider: FC<Props> = ({ children }) => {
  const { i18n } = useTranslation();
  const { themeType } = useThemeType();
  const themeId = useThemeStore((state) => state.themeId);
  const theme = useMemo(
    () => createNodiaTheme(themeId, themeType, "ltr", { compactTables: true }),
    [themeId, themeType],
  );
  useEffect(() => observeSharedAppearance(restoreSharedAppearance), []);
  useEffect(() => { cacheReaderAppearance(theme.palette); }, [theme.palette]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Toaster position="bottom-right" theme={themeType} />
      <LocalizationProvider
        dateAdapter={AdapterDayjs}
        adapterLocale={i18n.language.startsWith("es") ? "es" : "en"}
        localeText={
          (i18n.language.startsWith("es") ? esES : enUS).components
            .MuiLocalizationProvider.defaultProps.localeText
        }
      >
        {children}
      </LocalizationProvider>
    </ThemeProvider>
  );
};

export default MUIProvider;
