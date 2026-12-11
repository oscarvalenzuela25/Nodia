import {
  withoutProfileLocaleIds,
  type CvContentLanguage,
  type ProfileForm,
  type ProfileRecord,
} from "./profileSchema";

export type { CvContentLanguage } from "./profileSchema";

type ProfileLanguages = {
  content_language?: CvContentLanguage;
  translations?: Partial<Record<CvContentLanguage, unknown>>;
};

export function cvProfileLanguages(profile: ProfileLanguages): CvContentLanguage[] {
  const primary = profile.content_language ?? "es";
  const secondary = primary === "es" ? "en" : "es";
  return profile.translations?.[secondary] ? [primary, secondary] : [primary];
}

export function cvProfileForLanguage(
  profile: ProfileRecord,
  language: CvContentLanguage,
): ProfileRecord | undefined {
  const { translations, ...primary } = profile;
  if (language === (primary.content_language ?? "es")) {
    return { ...primary, content_language: language };
  }

  const locale = translations?.[language];
  if (!locale) return undefined;
  const { id, revision, schema_version, created_at, updated_at, profile_name, full_name } = profile;
  return {
    id, revision, schema_version, created_at, updated_at, profile_name, full_name,
    ...locale,
    content_language: language,
  };
}

export function cvAddProfileLanguage(profile: ProfileForm, language: CvContentLanguage): ProfileForm {
  const { profile_name, full_name, content_language = "es", translations, ...primary } = profile;
  if (language === content_language || translations?.[language]) return profile;
  return {
    profile_name, full_name, content_language, ...primary,
    translations: { [language]: withoutProfileLocaleIds(structuredClone(primary)) },
  };
}

export function cvRemoveProfileLanguage(profile: ProfileForm, language: CvContentLanguage): ProfileForm {
  const { profile_name, full_name, content_language = "es", translations, ...primary } = profile;
  const secondary = content_language === "es" ? "en" : "es";
  const other = translations?.[secondary];
  if (!other) return profile;
  return language === content_language
    ? { profile_name, full_name, ...other, content_language: secondary, translations: {} }
    : { profile_name, full_name, ...primary, content_language, translations: {} };
}
