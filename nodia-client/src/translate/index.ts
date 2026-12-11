import i18n from "i18next";
import { initReactI18next } from "react-i18next";

// es
import authEs from "./es/auth.json";
import coreEs from "./es/core.json";
import homeEs from "./es/home.json";
import translateEs from "./es/translate.json";
import layoutEs from "./es/layout.json";
import usersEs from "./es/users.json";
import rolesEs from "./es/roles.json";
import actionsEs from "./es/actions.json";
import modulesEs from "./es/modules.json";
import businessEs from "./es/business.json";
import productEs from "./es/product.json";
import aiProvidersEs from "./es/ai_providers.json";
import financeEs from "./es/finance.json";
import rentalEs from "./es/rental.json";
import providerContactsEs from "./es/provider_contacts.json";
import nodiaAiEs from "./es/nodiaAi.json";
import nodiaAiErrorsEs from "./es/nodia_ai.json";
import teacherEs from "./es/teacher.json";
import nodiaCvEs from "./es/nodiaCv.json";
import publicCvEs from "./es/publicCv.json";
import teacherStudyCalendarImportEs from "./es/teacher_study_calendar_import.json";
import newsEs from "./es/news.json";
import notificationsEs from "./es/notifications.json";

// en
import authEn from "./en/auth.json";
import coreEn from "./en/core.json";
import homeEn from "./en/home.json";
import translateEn from "./en/translate.json";
import layoutEn from "./en/layout.json";
import usersEn from "./en/users.json";
import rolesEn from "./en/roles.json";
import actionsEn from "./en/actions.json";
import modulesEn from "./en/modules.json";
import businessEn from "./en/business.json";
import productEn from "./en/product.json";
import aiProvidersEn from "./en/ai_providers.json";
import financeEn from "./en/finance.json";
import rentalEn from "./en/rental.json";
import providerContactsEn from "./en/provider_contacts.json";
import nodiaAiEn from "./en/nodiaAi.json";
import nodiaAiErrorsEn from "./en/nodia_ai.json";
import teacherEn from "./en/teacher.json";
import nodiaCvEn from "./en/nodiaCv.json";
import publicCvEn from "./en/publicCv.json";
import teacherStudyCalendarImportEn from "./en/teacher_study_calendar_import.json";
import newsEn from "./en/news.json";
import notificationsEn from "./en/notifications.json";

export const SUPPORTED_LANGUAGES = ["es", "en"] as const;
export const DEFAULT_LANGUAGE = "es";
const LANGUAGE_STORAGE_KEY = "app_language";

type Language = (typeof SUPPORTED_LANGUAGES)[number];

const isSupportedLanguage = (language: string): language is Language => {
  return SUPPORTED_LANGUAGES.includes(language as Language);
};

const normalizeLanguage = (language: string): Language => {
  const baseLanguage = language.toLowerCase().split("-")[0];

  if (isSupportedLanguage(baseLanguage)) {
    return baseLanguage;
  }

  return DEFAULT_LANGUAGE;
};

const getInitialLanguage = (): Language => {
  if (typeof window === "undefined") {
    return DEFAULT_LANGUAGE;
  }

  const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (savedLanguage) {
    return normalizeLanguage(savedLanguage);
  }

  return normalizeLanguage(window.navigator.language);
};

const resources = {
  es: {
    auth: authEs,
    core: coreEs,
    home: homeEs,
    translate: translateEs,
    layout: layoutEs,
    users: usersEs,
    roles: rolesEs,
    actions: actionsEs,
    modules: modulesEs,
    business: businessEs,
    product: productEs,
    ai_providers: aiProvidersEs,
    finance: financeEs,
    rental: rentalEs,
    provider_contacts: providerContactsEs,
    nodiaAi: nodiaAiEs,
    nodia_ai: nodiaAiErrorsEs,
    teacher: teacherEs,
    nodiaCv: nodiaCvEs,
    publicCv: publicCvEs,
    teacher_study_calendar_import: teacherStudyCalendarImportEs,
    news: newsEs,
    notifications: notificationsEs,
  },
  en: {
    auth: authEn,
    core: coreEn,
    home: homeEn,
    translate: translateEn,
    layout: layoutEn,
    users: usersEn,
    roles: rolesEn,
    actions: actionsEn,
    modules: modulesEn,
    business: businessEn,
    product: productEn,
    ai_providers: aiProvidersEn,
    finance: financeEn,
    rental: rentalEn,
    provider_contacts: providerContactsEn,
    nodiaAi: nodiaAiEn,
    nodia_ai: nodiaAiErrorsEn,
    teacher: teacherEn,
    nodiaCv: nodiaCvEn,
    publicCv: publicCvEn,
    teacher_study_calendar_import: teacherStudyCalendarImportEn,
    news: newsEn,
    notifications: notificationsEn,
  },
};

i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: getInitialLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    ns: [
      "auth",
      "core",
      "home",
      "translate",
      "layout",
      "users",
      "roles",
      "actions",
      "modules",
      "business",
      "product",
      "ai_providers",
      "finance",
      "rental",
      "provider_contacts",
      "nodiaAi",
      "nodia_ai",
      "teacher",
      "nodiaCv",
      "publicCv",
      "teacher_study_calendar_import",
      "news",
      "notifications",
    ],
    defaultNS: "home",
    interpolation: {
      escapeValue: false,
    },
  });

if (typeof window !== "undefined") {
  document.documentElement.lang = normalizeLanguage(i18n.language ?? DEFAULT_LANGUAGE);
  i18n.on("languageChanged", (language) => {
    const normalized = normalizeLanguage(language);
    document.documentElement.lang = normalized;
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
  });
}

export default i18n;
