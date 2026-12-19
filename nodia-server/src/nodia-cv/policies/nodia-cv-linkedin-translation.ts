import { createHash } from 'node:crypto';
import type { StartNodiaCvLinkedInTranslationDto } from '../dto/nodia-cv-linkedin-generation.dto.js';
import {
  CV_LINKEDIN_TRANSLATION_PROMPT_VERSION,
  type LinkedInStoredTranslation,
} from '../engine/linkedin-translation.js';
import type { CvGenerationRow } from '../types/nodia-cv-generation.types.js';
import { cvGenerationError } from './nodia-cv-generation-errors.js';
import { requireLiveCvGeneration } from './nodia-cv-generation-status.js';
import { normalizeLinkedInVariant } from './nodia-cv-linkedin-content.js';

export function linkedInTranslationIntent(
  profileId: string,
  input: StartNodiaCvLinkedInTranslationDto,
) {
  const { source, selection } = input;
  const normalized = normalizeLinkedInVariant({
    headline: source.headline ?? '',
    about: source.about ?? '',
    about_link: source.about_link,
  });
  const { headline, about, about_link: link } = normalized;
  if ((!headline && !about && !link) ||
    (source.headline !== undefined && !headline) ||
    (source.about !== undefined && !about))
    cvGenerationError('invalid_linkedin_content', 400);
  const stored: LinkedInStoredTranslation = {
    target: 'translation',
    locale: input.source_language === 'es' ? 'en' : 'es',
    sourceLanguage: input.source_language,
    contentRevision: input.content_revision,
    baseDraftSha256: input.base_draft_sha256,
    source: {
      ...(headline && { headline }),
      ...(about && { about }),
      ...(link && { about_link: link }),
    },
  };
  const requestHash = createHash('sha256').update(JSON.stringify([
    CV_LINKEDIN_TRANSLATION_PROMPT_VERSION,
    profileId,
    input.profile_revision,
    stored,
    selection.connection_id,
    selection.mode,
    selection.model_id,
    selection.effort_id ?? null,
  ])).digest('hex');
  return { stored, requestHash };
}

export function visibleLinkedInTranslation(row: CvGenerationRow) {
  const profileId = requireLiveCvGeneration(row);
  const input = row.linkedin_input;
  if (row.prompt_version !== CV_LINKEDIN_TRANSLATION_PROMPT_VERSION ||
    input?.target !== 'translation' || !row.request_key)
    cvGenerationError('generation_not_found', 404);
  const result = row.linkedin_result;
  return {
    id: row.id,
    request_key: row.request_key,
    state: row.state,
    profile_id: profileId,
    profile_revision: row.profile_revision,
    content_revision: input.contentRevision,
    source_language: input.sourceLanguage,
    language: input.locale,
    base_draft_sha256: input.baseDraftSha256,
    selection: row.selection_snapshot,
    result: row.state === 'ready' && result && 'translation' in result ? result.translation : null,
    error_code: row.error_code,
    created_at: row.created_at,
    expires_at: row.expires_at,
  };
}
