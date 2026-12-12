import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import rtlPlugin from "@mui/stylis-plugin-rtl";
import { CssBaseline, GlobalStyles } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Toaster } from "sileo";
import { prefixer } from "stylis";
import { readModeOverride, useAppearance } from "./preferences/appearance";
import { routes } from "./routes";

const router = createBrowserRouter(routes);
const getSearch = () => router.state.location.search;
const ltrCache = createCache({ key: "nodia-db" });
const rtlCache = createCache({ key: "nodia-db-rtl", stylisPlugins: [prefixer, rtlPlugin] });

export default function App() {
  const { i18n } = useTranslation();
  const { themeId, themeType } = useAppearance();
  const search = useSyncExternalStore(router.subscribe, getSearch);
  const mode = readModeOverride(search) ?? themeType;
  const language = i18n.resolvedLanguage ?? "en";
  const direction = i18n.dir(language);
  const theme = useMemo(() => createNodiaTheme(themeId, mode, direction), [themeId, mode, direction]);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.documentElement.style.colorScheme = mode;
  }, [language, direction, mode]);

  return (
    <CacheProvider value={direction === "rtl" ? rtlCache : ltrCache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <GlobalStyles styles={{
          "html": { backgroundColor: theme.palette.background.default },
          "[data-sileo-viewport]": { overflowX: "clip", "--nodia-toast-bidi": direction },
          "[data-sileo-viewport][data-position^='bottom']": { bottom: "env(safe-area-inset-bottom, 0px)" },
          "body:has(.nodia-library-dialog) [data-sileo-viewport][data-position^='bottom']": {
            [theme.breakpoints.down("sm")]: { bottom: `calc(env(safe-area-inset-bottom, 0px) + ${theme.spacing(10)})` },
          },
          "[data-sileo-header-inner]": { direction: "var(--nodia-toast-bidi)" },
          "[data-sileo-title].nodia-theme-feedback-title": { color: theme.palette.text.inverse },
        }} />
        {/* Sileo anchors its fixed-width SVG using physical coordinates. */}
        <div dir="ltr">
          <Toaster position="bottom-right" theme={mode} />
        </div>
        <RouterProvider router={router} />
      </ThemeProvider>
    </CacheProvider>
  );
}
