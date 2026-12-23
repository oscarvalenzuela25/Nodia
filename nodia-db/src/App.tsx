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
  const theme = useMemo(() => createNodiaTheme(themeId, mode, "ltr", { editorial: true }), [themeId, mode]);
  const toastGutter = theme.spacing(1.5);
  const toastTop = `max(${toastGutter}, env(safe-area-inset-top, 0px))`;
  const toastBottom = `max(${toastGutter}, env(safe-area-inset-bottom, 0px))`;
  const toastLeft = `max(${toastGutter}, env(safe-area-inset-left, 0px))`;
  const toastRight = `max(${toastGutter}, env(safe-area-inset-right, 0px))`;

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
        "[data-sileo-viewport]": {
          maxInlineSize: `min(24rem, calc(100% - ${toastLeft} - ${toastRight}))`,
          padding: 0,
        },
        "[data-sileo-viewport][data-position^='bottom']": {
          bottom: `calc(${toastBottom} + var(--nodia-canvas-dock-inset, 0px))`,
        },
        "[data-sileo-viewport][data-position$='right']": { right: toastRight },
        "body:has(.nodia-library-dialog) [data-sileo-viewport][data-position^='bottom']": {
          [theme.breakpoints.down("sm")]: { bottom: `calc(${toastBottom} + ${theme.spacing(10)})` },
        },
        "body:has(.nodia-library-dialog .MuiDialogActions-root > .MuiButton-contained) [data-sileo-viewport][data-position^='bottom']": {
          [theme.breakpoints.down("sm")]: { bottom: `calc(${toastBottom} + ${theme.spacing(16)})` },
        },
        "body:has(.nodia-library-dialog.MuiDrawer-root:not([aria-hidden='true'])) [data-sileo-viewport][data-position^='bottom']": {
          bottom: `calc(${toastBottom} + max(var(--nodia-library-footer-size, 0px), var(--nodia-canvas-dock-inset, 0px)))`,
        },
        "body:has(.MuiDialog-root:not([aria-hidden='true']) [data-workspace-details-actions]) [data-sileo-viewport][data-position^='bottom']": {
          top: toastTop,
          bottom: "auto",
          flexDirection: "column-reverse",
          // A bottom-positioned toast uses a negative leading margin while entering.
          "& [data-sileo-toast]": { marginBlockStart: 0 },
        },
        // The fixed-size SVG cannot widen or grow around wrapped text.
        "[data-sileo-viewport] [data-sileo-canvas]": { display: "none" },
        "[data-sileo-viewport] [data-sileo-toast]": {
          inlineSize: "fit-content",
          maxInlineSize: "100%",
          blockSize: "auto",
          minBlockSize: "var(--sileo-height)",
          backgroundColor: theme.palette.text.primary,
          color: theme.palette.text.inverse,
          borderRadius: theme.spacing(2.5),
          boxShadow: theme.shadows[3],
          textAlign: "start",
          zoom: 1,
          "@media (prefers-reduced-motion: reduce)": { transitionDuration: "0s !important" },
          "&:focus-visible": { outline: "2px solid", outlineColor: theme.palette.primary.main, outlineOffset: 2 },
        },
        "[data-sileo-viewport] [data-sileo-header]": {
          position: "relative",
          inset: "auto",
          transform: "none",
          maxWidth: "none",
          blockSize: "auto",
          minBlockSize: "var(--sileo-height)",
          overflow: "visible",
        },
        "[data-sileo-viewport] [data-sileo-header-stack]": { minInlineSize: 0, blockSize: "auto" },
        "[data-sileo-viewport] [data-sileo-header-inner]": { minInlineSize: 0, whiteSpace: "normal" },
        "[data-sileo-viewport] [data-sileo-title]": { minInlineSize: 0, overflowWrap: "anywhere", textTransform: "none" },
        "[data-sileo-viewport] [data-sileo-content]": {
          position: "static",
          display: "none",
          "&[data-visible='true']": { display: "block" },
        },
        "[data-sileo-viewport][data-theme] [data-sileo-description]": {
          color: theme.palette.text.inverse,
          overflowWrap: "anywhere",
        },
        "[data-sileo-title].nodia-theme-feedback-title": { color: theme.palette.text.inverse },
      }} />
      <Toaster position="bottom-right" theme={mode} />
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
