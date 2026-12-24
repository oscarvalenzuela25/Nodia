import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "./editorialFonts.css";
import "@fontsource/inter/latin-300.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/dm-sans/latin-300.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "sileo/styles.css";
import "@nodia/ui-preferences/product-brand.css";
import App from "./App";
import { readModeOverride, useAppearance } from "./preferences/appearance";
import { dbTranslations, initializeTranslations } from "./translate";

const mountPoint = document.getElementById("root");
if (!mountPoint) throw new Error("Missing Nodia DB root.");

document.documentElement.style.colorScheme =
  readModeOverride(window.location.search) ?? useAppearance.getState().themeType;
await initializeTranslations();

createRoot(mountPoint).render(
  <StrictMode>
    <I18nextProvider i18n={dbTranslations}>
      <App />
    </I18nextProvider>
  </StrictMode>,
);
