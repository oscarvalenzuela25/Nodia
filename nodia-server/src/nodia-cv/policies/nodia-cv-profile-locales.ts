import type {
  CvContentLanguage,
  NodiaCvProfileData,
  NodiaCvProfileDetail,
  NodiaCvProfileLocale,
} from '../types/nodia-cv-profile.types.js';

export type { CvContentLanguage } from '../types/nodia-cv-profile.types.js';

type ProfileLanguages = Pick<NodiaCvProfileData, 'content_language' | 'translations'>;

export function cvProfileLanguages(profile: ProfileLanguages): CvContentLanguage[] {
  const primary = profile.content_language ?? 'es';
  const secondary = primary === 'es' ? 'en' : 'es';
  return profile.translations?.[secondary] ? [primary, secondary] : [primary];
}

export function cvProfileForLanguage(
  profile: NodiaCvProfileDetail,
  language: CvContentLanguage,
): NodiaCvProfileDetail | undefined {
  const { translations, ...primary } = profile;
  if (language === (primary.content_language ?? 'es')) {
    return { ...primary, content_language: language };
  }

  const locale: NodiaCvProfileLocale | undefined = translations?.[language];
  if (!locale) return undefined;
  const { id, revision, schema_version, created_at, updated_at, profile_name, full_name } = profile;
  return {
    id, revision, schema_version, created_at, updated_at, profile_name, full_name,
    ...locale,
    content_language: language,
  };
}
