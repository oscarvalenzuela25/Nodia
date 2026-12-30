import {
  withoutProfileLocaleIds,
  type CvContentLanguage,
  type ProfileForm,
  type ProfileLocaleRecord,
  type ProfileRecord,
} from "./profileSchema";
import { getProjectStatus, projectStatusLabel } from "./projectStatus";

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

export function cvIncludedContactLinks(contact: ProfileLocaleRecord["contact"]): string[] {
  return [
    contact.linkedin_url,
    contact.include_github_url === false ? undefined : contact.github_url,
    contact.include_portfolio_url === false ? undefined : contact.portfolio_url,
  ].filter((url): url is string => Boolean(url));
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
  const copy = withoutProfileLocaleIds(structuredClone(primary));
  delete copy.contact.whatsapp_enabled;
  copy.projects = copy.projects.map(project => {
    const status = getProjectStatus(project.status, Boolean(project.end_month));
    return status ? { ...project, status: projectStatusLabel(status, language) } : project;
  });
  return {
    profile_name, full_name, content_language, ...primary,
    translations: { [language]: copy },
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
