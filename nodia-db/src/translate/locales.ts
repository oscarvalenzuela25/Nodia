export const languageCodes = [
  "es", "en", "ar", "as", "bg", "bn", "cs", "da", "de", "el", "fa", "fi", "fil",
  "fr", "gu", "he", "hi", "hu", "hy", "id", "it", "ja", "kn", "ko", "ml", "mn",
  "mr", "ms", "ne", "nl", "no", "or", "pa", "pa-PK", "pl", "pt-BR", "ro", "ru",
  "sd", "sv", "sw", "ta", "te", "th", "tr", "ug", "uk", "ur", "vi", "zh", "zh-TW",
] as const;

export type LanguageCode = (typeof languageCodes)[number];
export type InterfaceLanguage = "es" | "en" | "ar";

const defaultLanguage = "es";
export const languageStorageKey = "app_language";

// Earlier versions used these codes for Czech, Japanese, Kannada, Odia and Tamil.
const legacyAliases: Readonly<Partial<Record<string, LanguageCode>>> = {
  cz: "cs", jp: "ja", ka: "kn", nb: "no", od: "or", pt: "pt-BR", tl: "fil", tm: "ta",
};

export function normalizeLanguage(value: string | null | undefined): LanguageCode | undefined {
  if (!value) return undefined;
  const code = value.trim().toLowerCase().replaceAll("_", "-");
  const exact = languageCodes.find((entry) => entry.toLowerCase() === code);
  if (exact) return exact;
  if (code.startsWith("zh-hant") || code === "zh-hk") return "zh-TW";
  if (code.startsWith("pa-arab")) return "pa-PK";
  const base = code.split("-")[0];
  if (Object.hasOwn(legacyAliases, base)) return legacyAliases[base];
  return languageCodes.find((entry) => entry === base);
}

export function resolveInterfaceLanguage(code: LanguageCode): InterfaceLanguage {
  return code === "es" || code === "ar" ? code : "en";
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

export const languageOptions = languageCodes.map((id) => ({
  id,
  label: typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames([id], { type: "language" }).of(id) ?? id
    : id,
  shortLabel: id.split("-")[0].toUpperCase(),
  usesEnglishFallback: resolveInterfaceLanguage(id) !== id,
}));
