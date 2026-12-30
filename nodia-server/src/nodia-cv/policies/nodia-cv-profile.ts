import { createHash, randomUUID } from 'node:crypto';
import {
  CV_PROFILE_MAX_BYTES,
  type NodiaCvProfileInputDto,
} from '../dto/nodia-cv-profile.dto.js';
import type {
  CvContentLanguage,
  NodiaCvProfileData,
  NodiaCvProfileLocale,
} from '../types/nodia-cv-profile.types.js';
import { nodiaCvProfileError } from './nodia-cv-profile-errors.js';
import { cvInternationalPhone } from './nodia-cv-phone.js';

function checkDates(
  field: string,
  start: string | undefined,
  end: string | undefined,
  current = false,
) {
  if (end && (current || (start && end < start))) {
    nodiaCvProfileError('invalid_profile_dates', field);
  }
}

function normalizedFields<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, field]) => field !== undefined && field !== '',
    ),
  ) as T;
}

type LocaleInput = Omit<NodiaCvProfileInputDto, 'profile_name' | 'full_name' | 'content_language' | 'translations'>;

function readLocale(input: LocaleInput, path = '') {
  for (const [index, job] of (input.experiences ?? []).entries()) {
    checkDates(
      `${path}experiences.${index}.end_month`,
      job.start_month,
      job.end_month,
      job.status === 'current',
    );
  }
  for (const [index, project] of (input.projects ?? []).entries()) {
    checkDates(
      `${path}projects.${index}.end_month`,
      project.start_month,
      project.end_month,
    );
  }
  for (const [index, study] of (input.education ?? []).entries()) {
    checkDates(`${path}education.${index}.end_year`, study.start_year, study.end_year);
  }

  const {
    professional_title,
    second_title,
    summary,
    main_stack,
    include_main_stack,
    contact,
    experiences,
    projects,
    skill_areas,
    education,
    certifications,
    languages,
    additional_sections,
    work_references,
  } = input;
  const { whatsapp_enabled, ...contactFields } = contact ?? {};
  if (whatsapp_enabled === true && !cvInternationalPhone(contactFields.phone)) {
    nodiaCvProfileError('invalid_whatsapp_phone', `${path}contact.phone`);
  }

  return {
    professional_title: professional_title || undefined,
    data: normalizedFields({
      second_title,
      summary,
      main_stack: main_stack ?? [],
      include_main_stack,
      contact: normalizedFields({
        ...contactFields,
        ...(whatsapp_enabled === true ? { whatsapp_enabled } : {}),
      }),
      experiences: (experiences ?? []).map((row) =>
        normalizedFields({
          ...row,
          highlights: row.highlights ?? [],
          technologies: row.technologies ?? [],
        }),
      ),
      projects: (projects ?? []).map((row) =>
        normalizedFields({
          ...row,
          contributions: row.contributions ?? [],
          technologies: row.technologies ?? [],
        }),
      ),
      skill_areas: (skill_areas ?? []).map((row) =>
        normalizedFields({ ...row, skills: row.skills ?? [] }),
      ),
      education: (education ?? []).map(normalizedFields),
      certifications: (certifications ?? []).map(normalizedFields),
      languages: (languages ?? []).map(normalizedFields),
      additional_sections: (additional_sections ?? []).map((row) =>
        normalizedFields({ ...row, lines: row.lines ?? [] }),
      ),
      ...(work_references?.length
        ? {
            work_references: work_references.map((row) =>
              normalizedFields({
                ...row,
                include_in_general_cv: row.include_in_general_cv ?? false,
              }),
            ),
          }
        : {}),
    }),
  };
}

type NormalizedLocale = ReturnType<typeof readLocale>['data'] & { professional_title?: string };
type NormalizedProfileData = ReturnType<typeof readLocale>['data'] & {
  content_language?: CvContentLanguage;
  translations?: Partial<Record<CvContentLanguage, NormalizedLocale>>;
};

function canonicalize(profile: object) {
  return JSON.stringify(profile, (_key, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : value,
  );
}

function checkLocaleSize(locale: object) {
  if (Buffer.byteLength(canonicalize(locale), 'utf8') > CV_PROFILE_MAX_BYTES) {
    nodiaCvProfileError('profile_too_large');
  }
}

/** Called after DTO validation. Only arrays are ordered as entered by the user. */
export function readNodiaCvProfile(input: NodiaCvProfileInputDto) {
  const { profile_name, full_name, content_language = 'es', translations } = input;
  const secondaryLanguage = content_language === 'es' ? 'en' : 'es';
  if (translations?.[content_language]) {
    nodiaCvProfileError('invalid_profile_language');
  }

  const primary = readLocale(input);
  const data: NormalizedProfileData = primary.data;
  const profile = {
    profile_name,
    full_name,
    professional_title: primary.professional_title ?? null,
    data,
  };
  checkLocaleSize(profile);
  if (content_language === 'en') profile.data.content_language = content_language;

  const secondaryInput = translations?.[secondaryLanguage];
  if (secondaryInput) {
    const secondary = readLocale(secondaryInput, `translations.${secondaryLanguage}.`);
    checkLocaleSize({
      profile_name,
      full_name,
      professional_title: secondary.professional_title ?? null,
      data: secondary.data,
    });
    profile.data.translations = {
      [secondaryLanguage]: { ...secondary.data, ...(secondary.professional_title ? { professional_title: secondary.professional_title } : {}) },
    };
  }

  return {
    profile,
    requestHash: createHash('sha256').update(canonicalize(profile)).digest('hex'),
  };
}

export type NormalizedNodiaCvProfile = ReturnType<
  typeof readNodiaCvProfile
>['profile'];

function assignIds<T extends { id?: string }>(
  rows: readonly T[],
  previousRows: readonly { id: string }[],
  field: string,
  newId: () => string,
): (T & { id: string })[] {
  const availableIds = new Set(previousRows.map(({ id }) => id));
  return rows.map((row, index) => {
    const id = row.id?.toLowerCase();
    if (id && !availableIds.delete(id)) {
      nodiaCvProfileError('invalid_profile_entry', `${field}.${index}.id`);
    }
    return { ...row, id: id ?? newId() };
  });
}

function withTechnologyEntryIds<T extends { id?: string; include_technologies?: boolean }>(
  rows: readonly T[],
  previousRows: readonly { id: string; include_technologies?: boolean }[],
  field: string,
  newId: () => string,
) {
  const inclusion = new Map(previousRows.map((row) => [row.id, row.include_technologies]));
  return assignIds(rows, previousRows, field, newId).map((entry) => normalizedFields({
    ...entry,
    include_technologies: entry.include_technologies ?? inclusion.get(entry.id),
  }));
}

function withLocaleEntryIds(
  data: NormalizedLocale,
  previous: NodiaCvProfileLocale | undefined,
  newId: () => string,
  path = '',
): NodiaCvProfileLocale {
  const { work_references, ...profile } = data;
  const includeMainStack = profile.include_main_stack ?? previous?.include_main_stack;
  return {
    ...profile,
    ...(includeMainStack === undefined ? {} : { include_main_stack: includeMainStack }),
    contact: normalizedFields({
      ...profile.contact,
      include_github_url: profile.contact.include_github_url ?? previous?.contact.include_github_url,
      include_portfolio_url: profile.contact.include_portfolio_url ?? previous?.contact.include_portfolio_url,
    }),
    experiences: withTechnologyEntryIds(
      data.experiences,
      previous?.experiences ?? [],
      `${path}experiences`,
      newId,
    ),
    projects: withTechnologyEntryIds(
      data.projects,
      previous?.projects ?? [],
      `${path}projects`,
      newId,
    ),
    skill_areas: assignIds(
      data.skill_areas,
      previous?.skill_areas ?? [],
      `${path}skill_areas`,
      newId,
    ),
    education: assignIds(
      data.education,
      previous?.education ?? [],
      `${path}education`,
      newId,
    ),
    certifications: assignIds(
      data.certifications,
      previous?.certifications ?? [],
      `${path}certifications`,
      newId,
    ),
    languages: assignIds(
      data.languages,
      previous?.languages ?? [],
      `${path}languages`,
      newId,
    ),
    additional_sections: assignIds(
      data.additional_sections,
      previous?.additional_sections ?? [],
      `${path}additional_sections`,
      newId,
    ),
    ...(work_references
      ? {
          work_references: assignIds(
            work_references,
            previous?.work_references ?? [],
            `${path}work_references`,
            newId,
          ),
        }
      : {}),
  };
}

export function withNodiaCvEntryIds(
  data: NormalizedProfileData,
  previous?: NodiaCvProfileData,
  newId = randomUUID,
): NodiaCvProfileData {
  const { content_language, translations, ...primary } = data;
  const language = content_language ?? 'es';
  const secondary = language === 'es' ? 'en' : 'es';
  const previousLanguage = previous?.content_language ?? 'es';
  const previousLocale = (locale: CvContentLanguage) =>
    locale === previousLanguage ? previous : previous?.translations?.[locale];
  const translation = translations?.[secondary];

  return {
    ...withLocaleEntryIds(primary, previousLocale(language), newId),
    ...(language === 'en' ? { content_language: language } : {}),
    ...(translation ? { translations: {
      [secondary]: withLocaleEntryIds(translation, previousLocale(secondary), newId, `translations.${secondary}.`),
    } } : {}),
  };
}
