import { indexCvEvidence } from '../engine/evidence.js';
import {
  CV_TAILORING_SCHEMA_VERSION,
  type CvTailoringDraft,
} from '../engine/types.js';
import type {
  CvDraftReviewContent,
  CvGenerationRow,
} from '../types/nodia-cv-generation.types.js';
import type { NodiaCvProfileDetail } from '../types/nodia-cv-profile.types.js';
import { cvGenerationError } from './nodia-cv-generation-errors.js';

export const CV_PROFILE_DRAFT_PURPOSE = 'cv_profile_draft';

export function isCvProfileDraft(
  row: Pick<CvGenerationRow, 'purpose_version' | 'source_version'>,
) {
  return (
    row.purpose_version === CV_PROFILE_DRAFT_PURPOSE ||
    row.source_version?.kind === 'profile'
  );
}

export function prepareCvProfileDraft(
  profile: NodiaCvProfileDetail,
  language: CvTailoringDraft['locale'],
) {
  const facts = indexCvEvidence(profile, null);
  const draft: CvTailoringDraft = {
    schemaVersion: CV_TAILORING_SCHEMA_VERSION,
    locale: language,
    requirements: [],
    selectedFacts: facts,
    remainingFacts: [],
  };
  // PostgreSQL inserts up to ten JSONB separators per serialized fact.
  const storedBytes = Buffer.byteLength(JSON.stringify(draft)) + 10 * facts.length + 32;
  if (storedBytes > 256 * 1024)
    cvGenerationError('pdf_limits', 422);
  const review: CvDraftReviewContent = {
    included_fact_ids: facts.map(({ id }) => id),
    evidence: [],
  };
  return { draft, review };
}
