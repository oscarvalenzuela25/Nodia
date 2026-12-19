import { createHash } from 'node:crypto';
import type { StartNodiaCvLinkedInGenerationDto } from '../dto/nodia-cv-linkedin-generation.dto.js';
import {
  CV_LINKEDIN_MAX_PROMPT_LENGTH,
  CV_LINKEDIN_PURPOSE,
  linkedInPromptCatalog,
} from '../engine/linkedin-generation.js';
import type { CvGenerationRow } from '../types/nodia-cv-generation.types.js';
import { cvGenerationError } from './nodia-cv-generation-errors.js';
import { requireLiveCvGeneration } from './nodia-cv-generation-status.js';
import {
  normalizeLinkedInLink,
  normalizeLinkedInText,
  validLinkedInText,
} from './nodia-cv-linkedin-content.js';

export function linkedInIntent(
  profileId: string,
  input: StartNodiaCvLinkedInGenerationDto,
) {
  const promptText =
    input.prompt_text === undefined
      ? null
      : normalizeLinkedInText(input.prompt_text);
  const version = input.default_prompt_version ?? null;
  const { selection } = input;
  if (
    (input.target === 'headline' && input.about_link !== undefined) ||
    (input.prompt_mode === 'default') !== (promptText === null) ||
    (promptText !== null &&
      (!promptText ||
        !validLinkedInText(promptText, CV_LINKEDIN_MAX_PROMPT_LENGTH))) ||
    (input.prompt_mode === 'custom') !== (version === null) ||
    (input.prompt_mode === 'default' && !input.include_profile)
  )
    cvGenerationError('linkedin_generation_invalid_input', 400);

  const aboutLink = input.about_link
    ? normalizeLinkedInLink(input.about_link)
    : null;
  const stored = {
    locale: input.language,
    target: input.target,
    includeProfile: input.include_profile,
    promptMode: input.prompt_mode,
    defaultPromptVersion: version,
    baseTargetSha256: input.base_target_sha256,
    aboutLink,
  };
  const requestHash = createHash('sha256')
    .update(
      JSON.stringify([
        CV_LINKEDIN_PURPOSE,
        profileId,
        input.profile_revision,
        stored.locale,
        stored.target,
        stored.baseTargetSha256,
        selection.connection_id,
        selection.mode,
        selection.model_id,
        selection.effort_id ?? null,
        stored.includeProfile,
        stored.promptMode,
        version,
        promptText,
        aboutLink && [aboutLink.label, aboutLink.url],
      ]),
    )
    .digest('hex');
  return { requestHash, stored, promptText };
}

export function linkedInEditorialText(
  intent: ReturnType<typeof linkedInIntent>,
) {
  const base = linkedInPromptCatalog[intent.stored.target];
  if (
    intent.stored.defaultPromptVersion !== null &&
    intent.stored.defaultPromptVersion !== base.version
  )
    cvGenerationError('linkedin_prompt_changed');
  return intent.promptText ?? base.text;
}

export function visibleLinkedInGeneration(row: CvGenerationRow) {
  const profileId = requireLiveCvGeneration(row);
  const input = row.linkedin_input;
  if (row.purpose_version !== CV_LINKEDIN_PURPOSE || !input || input.target === 'translation' || !row.request_key)
    cvGenerationError('generation_not_found', 404);
  const result = row.linkedin_result;
  return {
    id: row.id,
    request_key: row.request_key,
    state: row.state,
    profile_id: profileId,
    profile_revision: row.profile_revision,
    language: input.locale,
    target: input.target,
    base_target_sha256: input.baseTargetSha256,
    selection: row.selection_snapshot,
    include_profile: input.includeProfile,
    source_language: input.sourceLanguage,
    about_link: input.aboutLink,
    value: row.state === 'ready' && result && 'value' in result ? result.value : null,
    error_code: row.error_code,
    created_at: row.created_at,
    expires_at: row.expires_at,
  };
}
