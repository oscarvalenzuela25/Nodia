import type {
  NodiaCvVersionAnalysisDto,
  NodiaCvVersionSummaryDto,
} from '../dto/nodia-cv-pdf-version.dto.js';
import {
  CV_TAILORING_SCHEMA_VERSION,
  type CvTailoringDraft,
} from '../engine/index.js';
import type { CvPdfSourceSnapshot } from '../pdf/nodia-cv-pdf-source.js';
import type { CvPdfLanguage } from '../pdf/nodia-cv-pdf-contract.js';
import type {
  CvDraftOrigin,
  CvDraftReviewContent,
  CvSourceVersion,
} from '../types/nodia-cv-generation.types.js';
import type { NodiaCvGenerationProfileSnapshot } from '../types/nodia-cv-profile.types.js';
import { cvGenerationError } from './nodia-cv-generation-errors.js';

export const CV_VERSION_COPY_PURPOSE = 'cv_saved_version_copy';

export type CvVersionSnapshot = CvPdfSourceSnapshot & {
  profile_id: string;
  profile_revision: number;
  review_revision: number;
} & CvDraftOrigin;

export type CvVersionLocale = {
  snapshot: CvVersionSnapshot;
  analysis: NodiaCvVersionAnalysisDto | null;
  markdown: string | null;
};

export type CvSavedDraftSource = NodiaCvVersionSummaryDto & CvVersionLocale & {
  alternate: CvVersionLocale | null;
};

export function cvSavedLocale(
  source: CvSavedDraftSource,
  language?: CvPdfLanguage,
): CvVersionLocale {
  if (language === undefined || language === source.language) return source;
  if (source.alternate?.snapshot.language === language) return source.alternate;
  cvGenerationError('version_language_not_found', 404);
}

export function prepareCvVersionDraft(version: CvSavedDraftSource) {
  const { snapshot, analysis } = version;
  const { work_references, ...archivedProfile } = snapshot.profile;
  const included = new Set(snapshot.facts.map(({ id }) => id));
  // Keep the archived PDF's selections and order, with only saved analysis facts
  // available as further, verified evidence. Never restore from a mutable profile.
  const draft: CvTailoringDraft = {
    schemaVersion: CV_TAILORING_SCHEMA_VERSION,
    locale: version.language,
    requirements: analysis?.requirements ?? [],
    selectedFacts: snapshot.facts,
    remainingFacts: analysis?.facts.filter(({ id }) => !included.has(id)) ?? [],
    ...(analysis?.technology_options ? { technologyOptions: analysis.technology_options } : {}),
    ...(analysis?.technology_destinations ? { technologyDestinations: analysis.technology_destinations } : {}),
  };
  const review: CvDraftReviewContent = {
    included_fact_ids: [...included],
    evidence: snapshot.evidence,
    ...(analysis?.confirmed_requirement_ids
      ? { confirmed_requirement_ids: analysis.confirmed_requirement_ids }
      : {}),
    ...((analysis?.technologies ?? snapshot.technologies)
      ? { technologies: analysis?.technologies ?? snapshot.technologies }
      : {}),
    ...(snapshot.section_order
      ? { section_order: snapshot.section_order }
      : {}),
  };
  const profile: NodiaCvGenerationProfileSnapshot = {
    ...archivedProfile,
    ...(snapshot.kind === 'profile' && work_references?.length
      ? { work_references }
      : {}),
    id: snapshot.profile_id,
    revision: snapshot.profile_revision,
    schema_version: 1,
    created_at: version.created_at,
    updated_at: version.created_at,
    profile_name: version.profile_name,
    main_stack: [],
    experiences: [],
    projects: [],
    skill_areas: [],
    education: [],
    certifications: [],
    languages: [],
    additional_sections: [],
    ...(snapshot.links ? { pdf_links: snapshot.links } : {}),
  };
  const source: CvSourceVersion = {
    id: version.id,
    template: version.template,
    ...(snapshot.kind === 'profile'
      ? { kind: snapshot.kind }
      : { offer_sha256: snapshot.offer_sha256 }),
  };
  return { draft, review, profile, source };
}
