import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { create } from "zustand";
import canvasEn from "../modules/editor/components/DiagramCanvas/locales/en.json";
import canvasEs from "../modules/editor/components/DiagramCanvas/locales/es.json";
import dbmlEn from "../modules/editor/dbml/locales/en.json";
import dbmlEs from "../modules/editor/dbml/locales/es.json";
import editorEn from "./en/editor.json";
import editorEs from "./es/editor.json";
import formatsEn from "./en/formats.json";
import formatsEs from "./es/formats.json";
import libraryEn from "./en/library.json";
import layoutEn from "./en/layout.json";
import workspaceEn from "./en/workspace.json";
import libraryEs from "./es/library.json";
import layoutEs from "./es/layout.json";
import workspaceEs from "./es/workspace.json";
import { defaultLanguage, languageCodes, languageStorageKey, readLanguage, type LanguageCode } from "./locales";

export const dbTranslations = createInstance();

const resources = {
  es: { layout: layoutEs, workspace: workspaceEs, library: libraryEs, editor: editorEs, canvas: canvasEs, dbml: dbmlEs, formats: formatsEs },
  en: { layout: layoutEn, workspace: workspaceEn, library: libraryEn, editor: editorEn, canvas: canvasEn, dbml: dbmlEn, formats: formatsEn },
};

interface LanguagePreferences {
  language: LanguageCode;
  changeLanguage: (code: LanguageCode) => Promise<boolean>;
}

export const useLanguage = create<LanguagePreferences>((set, get) => ({
  language: readLanguage(),
  async changeLanguage(language) {
    if (language === get().language) return false;
    window.localStorage.setItem(languageStorageKey, language);
    await dbTranslations.changeLanguage(language);
    set({ language });
    return true;
  },
}));

export async function initializeTranslations() {
  await dbTranslations.use(initReactI18next).init({
    lng: useLanguage.getState().language,
    fallbackLng: defaultLanguage,
    supportedLngs: [...languageCodes],
    ns: ["workspace", "layout", "library", "editor", "canvas", "dbml", "formats"],
    defaultNS: "workspace",
    interpolation: { escapeValue: false },
    resources,
  });
}
