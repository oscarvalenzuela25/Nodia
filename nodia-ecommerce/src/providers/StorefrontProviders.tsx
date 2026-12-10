import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { createInstance } from "i18next";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import type { StorefrontSnapshot } from "../storefront/contract";
import { createStorefrontTheme } from "../theme";
import en from "../translate/en/ecommerce.json";
import es from "../translate/es/ecommerce.json";

const resources = { es: { ecommerce: es }, en: { ecommerce: en } };

interface StorefrontProvidersProps {
  locale: string;
  colors?: StorefrontSnapshot["theme"];
  children: ReactNode;
}

export function StorefrontProviders({ locale, colors, children }: StorefrontProvidersProps) {
  const i18n = useMemo(() => {
    const instance = createInstance();
    void instance.init({
      lng: locale,
      fallbackLng: "es",
      supportedLngs: ["es", "en"],
      load: "languageOnly",
      defaultNS: "ecommerce",
      ns: ["ecommerce"],
      resources,
      initAsync: false,
      interpolation: { escapeValue: false },
    });
    return instance;
  }, [locale]);
  const theme = useMemo(() => createStorefrontTheme(colors), [colors]);

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </I18nextProvider>
  );
}
