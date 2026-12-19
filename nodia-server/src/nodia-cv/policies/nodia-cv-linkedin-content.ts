import {
  CV_CONTENT_LANGUAGES,
} from '../types/nodia-cv-profile.types.js';
import type {
  NodiaCvLinkedInLink,
  NodiaCvLinkedInText,
  NodiaCvLinkedInVariants,
  ReplaceNodiaCvLinkedInContent,
} from '../types/nodia-cv-linkedin-content.types.js';
import { nodiaCvProfileError } from './nodia-cv-profile-errors.js';

const unsafeText =
  // oxlint-disable-next-line eslint/no-control-regex -- PostgreSQL JSONB cannot preserve NUL or unpaired surrogates.
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uD800-\uDFFF]/u;
const unsafeUrl = /[\s\p{Cc}\p{Cs}\\]/u;
const lineBreak = /[\n\u2028\u2029]/u;

export function normalizeLinkedInText(value: string) {
  return value.replace(/\r\n?/g, '\n').trim();
}

export function normalizeLinkedInLink(link: NodiaCvLinkedInLink): NodiaCvLinkedInLink {
  const label = normalizeLinkedInText(link.label);
  const url = link.url.trim();
  const parsed = URL.parse(url);
  if (
    !label || [...label].length > 80 || unsafeText.test(label) ||
    lineBreak.test(label) || [...url].length > 2048 ||
    !/^https?:\/\/[^/\\?#]/i.test(url) || unsafeUrl.test(url) ||
    /\p{Cc}/u.test(link.url) ||
    !parsed?.hostname || parsed.username || parsed.password
  ) {
    nodiaCvProfileError('invalid_linkedin_content', 'about_link');
  }
  return { label, url };
}

export function validLinkedInText(value: string, maxLength: number, singleLine = false) {
  return !unsafeText.test(value) && (!singleLine || !lineBreak.test(value)) && [...value].length <= maxLength;
}

export function normalizeLinkedInVariant(variant: NodiaCvLinkedInText): NodiaCvLinkedInText {
  const headline = normalizeLinkedInText(variant.headline);
  const about = normalizeLinkedInText(variant.about);
  const aboutLink = variant.about_link && normalizeLinkedInLink(variant.about_link);
  if (!validLinkedInText(headline, 220, true)) {
    nodiaCvProfileError('invalid_linkedin_content', 'headline');
  }
  const linkText = aboutLink ? [aboutLink.label, aboutLink.url].join(': ') : '';
  const copyText = [about, linkText].filter(Boolean).join('\n\n');
  if (!validLinkedInText(copyText, 2600)) {
    nodiaCvProfileError('invalid_linkedin_content', 'about');
  }
  return { headline, about, ...(aboutLink && { about_link: aboutLink }) };
}

export function replaceLinkedInVariants(
  input: ReplaceNodiaCvLinkedInContent,
  previous: NodiaCvLinkedInVariants,
  profileRevision: number,
): NodiaCvLinkedInVariants {
  if (
    (!input.variants.es && !input.variants.en) ||
    input.reviewed_languages.some(language => !input.variants[language])
  ) {
    nodiaCvProfileError('invalid_linkedin_content', 'variants');
  }
  const variants: NodiaCvLinkedInVariants = {};
  for (const language of CV_CONTENT_LANGUAGES) {
    const inputVariant = input.variants[language];
    if (!inputVariant) continue;
    const variant = normalizeLinkedInVariant(inputVariant);
    const previousReview = previous[language]?.reviewed_profile_revision ?? null;
    const hasContent = Boolean(variant.headline || variant.about || variant.about_link);
    variants[language] = {
      ...variant,
      reviewed_profile_revision: input.reviewed_languages.includes(language) ||
        (previousReview === null && hasContent) ? profileRevision : previousReview,
    };
  }
  return variants;
}
