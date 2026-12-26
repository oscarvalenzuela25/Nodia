import type { i18n } from "i18next";
import type { Role, TranslateItem } from "./types";

type ActionLabel = { key: string; translates?: TranslateItem[] };
const locale = (instance: i18n) => instance.language?.startsWith("en") ? "en" : "es";

export function roleTranslations(role: Role) {
  const translation = role.translates?.find(item => item.key === "key");
  return {
    es: translation?.es ?? role.nameTranslations?.es ?? "",
    en: translation?.en ?? role.nameTranslations?.en ?? "",
  };
}

export function roleName(role: Role, instance: i18n): string {
  const preferred = locale(instance);
  const translations = roleTranslations(role);
  return translations[preferred] || translations[preferred === "es" ? "en" : "es"]
    || instance.t("roles:role_names." + role.key, { defaultValue: role.key });
}

export function actionName(action: string | ActionLabel, instance: i18n): string {
  const key = typeof action === "string" ? action : action.key;
  const translation = typeof action === "string" ? undefined : action.translates?.find(item => item.key === "key");
  const preferred = locale(instance);
  return translation?.[preferred] || translation?.[preferred === "es" ? "en" : "es"]
    || (instance.exists("actions:action_names." + key)
      ? instance.t("actions:action_names." + key)
      : instance.t("roles:action_names." + key, { defaultValue: key }));
}

export function nameWithKey(name: string, key: string): string {
  return name === key ? key : name + " (" + key + ")";
}
