import { CssBaseline, GlobalStyles } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { observeSharedAppearance } from "@nodia/ui-preferences/appearance";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Toaster } from "sileo";
import { readModeOverride, useAppearance } from "./preferences/appearance";
import { routes } from "./routes";

const router = createBrowserRouter(routes);
const getSearch = () => router.state.location.search;

export default function App() {
  const { i18n } = useTranslation();
  const { themeId, themeType } = useAppearance();
  const search = useSyncExternalStore(router.subscribe, getSearch);
  const mode = readModeOverride(search) ?? themeType;
  const language = i18n.resolvedLanguage ?? "en";
  const theme = useMemo(() => createNodiaTheme(themeId, mode), [themeId, mode]);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.style.colorScheme = mode;
  }, [language, mode]);
  useEffect(() => observeSharedAppearance(useAppearance.setState), []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles styles={{
        "html": { backgroundColor: theme.palette.background.default },
        "[data-sileo-viewport]": { overflowX: "clip" },
        "[data-sileo-viewport][data-position^='bottom']": { bottom: "env(safe-area-inset-bottom, 0px)" },
        "body:has(.nodia-library-dialog) [data-sileo-viewport][data-position^='bottom']": {
          [theme.breakpoints.down("sm")]: { bottom: `calc(env(safe-area-inset-bottom, 0px) + ${theme.spacing(10)})` },
        },
        "[data-sileo-title].nodia-theme-feedback-title": { color: theme.palette.text.inverse },
      }} />
      <Toaster position="bottom-right" theme={mode} />
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
