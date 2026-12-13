export const languageCodes = ["es", "en"] as const;
export type LanguageCode = (typeof languageCodes)[number];

export const defaultLanguage: LanguageCode = "es";
export const languageStorageKey = "app_language";

export function normalizeLanguage(value: string | null | undefined): LanguageCode | undefined {
  const code = value?.trim().toLowerCase().split(/[-_]/)[0];
  return languageCodes.find((language) => language === code);
}

export function readLanguage(): LanguageCode {
  try {
    const storage = window.localStorage;
    const saved = storage.getItem(languageStorageKey) || storage.getItem("i18nextLng");
    return normalizeLanguage(saved) ?? normalizeLanguage(window.navigator.language) ?? defaultLanguage;
  } catch {
    return defaultLanguage;
  }
}
