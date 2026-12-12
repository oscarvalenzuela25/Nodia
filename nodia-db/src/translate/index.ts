import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { create } from "zustand";
import canvasEn from "../modules/editor/components/DiagramCanvas/locales/en.json";
import canvasEs from "../modules/editor/components/DiagramCanvas/locales/es.json";
import dbmlEn from "../modules/editor/dbml/locales/en.json";
import dbmlEs from "../modules/editor/dbml/locales/es.json";
import editorEn from "./en/editor.json";
import editorEs from "./es/editor.json";
import libraryEn from "./en/library.json";
import layoutEn from "./en/layout.json";
import workspaceEn from "./en/workspace.json";
import libraryEs from "./es/library.json";
import layoutEs from "./es/layout.json";
import workspaceEs from "./es/workspace.json";
import { languageStorageKey, readLanguage, resolveInterfaceLanguage, type LanguageCode, type InterfaceLanguage } from "./locales";

export const dbTranslations = createInstance();

const resources = {
  es: { layout: layoutEs, workspace: workspaceEs, library: libraryEs, editor: editorEs, canvas: canvasEs, dbml: dbmlEs },
  en: { layout: layoutEn, workspace: workspaceEn, library: libraryEn, editor: editorEn, canvas: canvasEn, dbml: dbmlEn },
};

async function loadLanguage(language: InterfaceLanguage) {
  if (language === "ar" && !dbTranslations.hasResourceBundle("ar", "workspace")) {
    const { arabic } = await import("./ar");
    for (const [namespace, messages] of Object.entries(arabic)) dbTranslations.addResourceBundle("ar", namespace, messages);
  }
}

interface LanguagePreferences {
  language: LanguageCode;
  changeLanguage: (code: LanguageCode) => Promise<boolean>;
}

export const useLanguage = create<LanguagePreferences>((set, get) => ({
  language: readLanguage(),
  async changeLanguage(language) {
    if (language === get().language) return false;
    const uiLanguage = resolveInterfaceLanguage(language);
    await loadLanguage(uiLanguage);
    window.localStorage.setItem(languageStorageKey, language);
    await dbTranslations.changeLanguage(uiLanguage);
    set({ language });
    return true;
  },
}));

export async function initializeTranslations() {
  const preferred = resolveInterfaceLanguage(useLanguage.getState().language);
  await dbTranslations.use(initReactI18next).init({
    lng: preferred === "ar" ? "en" : preferred,
    fallbackLng: "en",
    supportedLngs: ["es", "en", "ar"],
    ns: ["workspace", "layout", "library", "editor", "canvas", "dbml"],
    defaultNS: "workspace",
    interpolation: { escapeValue: false },
    resources,
  });
  if (preferred === "ar") {
    try {
      await loadLanguage("ar");
      await dbTranslations.changeLanguage("ar");
    } catch {
      // Keep the stored preference for the next load and expose English for this session.
      useLanguage.setState({ language: "en" });
    }
  }
}
