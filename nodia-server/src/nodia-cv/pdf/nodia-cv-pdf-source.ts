import type {
  CvEvidenceFact,
  CvEvidenceSection,
  CvTailoringDraft,
} from '../engine/index.js';
import { cvPresentationSectionOrder } from '../engine/evidence.js';
import { normalizeCvTechnologyName } from '../engine/technologies.js';
import type {
  CvDraftReviewContent,
  CvDraftReviewEvidence,
} from '../types/nodia-cv-generation.types.js';
import type {
  CvPdfFactLinks,
  NodiaCvGenerationProfileSnapshot,
} from '../types/nodia-cv-profile.types.js';
import {
  CV_PDF_LIMITS,
  CvPdfError,
  cvPdfCapacity,
  normalizeCvPdfText,
  type CvPdfBlock,
  type CvPdfDocument,
  type CvPdfLanguage,
  type CvPdfTemplate,
} from './nodia-cv-pdf-contract.js';
import { cvPdfLinksForFacts, presentationUrl } from './nodia-cv-pdf-links.js';

export interface CvPdfSource {
  language: CvPdfLanguage;
  profile: NodiaCvGenerationProfileSnapshot;
  draft: CvTailoringDraft;
  review: CvDraftReviewContent;
  profileOnly?: boolean;
}

export interface CvPdfSourceSnapshot {
  language: CvPdfLanguage;
  profile: Pick<
    NodiaCvGenerationProfileSnapshot,
    'full_name' | 'professional_title' | 'contact' | 'work_references'
  >;
  facts: CvEvidenceFact[];
  links?: CvPdfFactLinks;
  evidence: CvDraftReviewEvidence[];
  section_order?: CvEvidenceSection[];
  technologies?: NonNullable<CvDraftReviewContent['technologies']>;
}

const headings = {
  es: {
    profile: 'Resumen profesional',
    experience: 'Experiencia profesional',
    project: 'Proyectos',
    skills: 'Competencias',
    technologies: 'Habilidades técnicas',
    education: 'Formación',
    certification: 'Certificaciones',
    language: 'Idiomas',
    additional: 'Información adicional',
    evidence: 'Aportes confirmados',
    workReferences: 'Referencias laborales',
  },
  en: {
    profile: 'Professional summary',
    experience: 'Professional experience',
    project: 'Projects',
    skills: 'Skills',
    technologies: 'Technical skills',
    education: 'Education',
    certification: 'Certifications',
    language: 'Languages',
    additional: 'Additional information',
    evidence: 'Confirmed additions',
    workReferences: 'Professional references',
  },
} as const;
const chronology = {
  es: {
    start: 'Inicio',
    end: 'Fin',
    status: 'Estado',
    current: 'Actualidad',
    finished: 'Finalizado',
  },
  en: {
    start: 'Start',
    end: 'End',
    status: 'Status',
    current: 'Present',
    finished: 'Finished',
  },
} as const;

const primaryFields = new Set(['position', 'title', 'name', 'language']);

function snapshotTechnologies(
  technologies: CvDraftReviewContent['technologies'],
): CvPdfSourceSnapshot['technologies'] {
  if (!technologies) return undefined;
  const included = new Set(
    technologies.included.map(normalizeCvTechnologyName),
  );
  return {
    included: [...technologies.included],
    additions: technologies.additions
      .filter(
        ({ name, status }) =>
          status === 'confirmed' &&
          included.has(normalizeCvTechnologyName(name)),
      )
      .map((entry) => ({ ...entry })),
  };
}

export function snapshotCvPdfSource(
  source: CvPdfSource,
  { includeLinks = true } = {},
): CvPdfSourceSnapshot {
  const { profile, draft, review } = source;
  if (source.language !== draft.locale)
    throw new CvPdfError('pdf_render_failed');

  const ids = new Set(review.included_fact_ids);
  if (ids.size !== review.included_fact_ids.length)
    throw new CvPdfError('pdf_render_failed');
  const byId = new Map(
    [...draft.selectedFacts, ...draft.remainingFacts].map((fact) => [
      fact.id,
      fact,
    ]),
  );
  const facts = review.included_fact_ids.map((id) => {
    const fact = byId.get(id);
    if (!fact) throw new CvPdfError('pdf_render_failed');
    return fact;
  });

  const {
    full_name,
    professional_title,
    contact: {
      location,
      email,
      phone,
      linkedin_url,
      github_url,
      portfolio_url,
    },
  } = profile;
  const technologies = snapshotTechnologies(review.technologies);
  const links = includeLinks ? cvPdfLinksForFacts(profile, facts, source.profileOnly) : {};
  const workReferences = source.profileOnly
    ? profile.work_references?.filter(
        ({ include_in_general_cv }) => include_in_general_cv === true,
      )
    : undefined;
  return {
    language: source.language,
    profile: {
      full_name,
      ...(professional_title ? { professional_title } : {}),
      ...(workReferences?.length
        ? {
            work_references: workReferences.map((reference) => ({ ...reference })),
          }
        : {}),
      contact: {
        location,
        email,
        phone,
        linkedin_url,
        github_url,
        portfolio_url,
      },
    },
    facts,
    ...(Object.keys(links).length ? { links } : {}),
    evidence: review.evidence.map(({ requirement_id, source, detail }) => ({
      requirement_id,
      source,
      detail,
    })),
    ...(review.section_order
      ? { section_order: [...review.section_order] }
      : {}),
    ...(technologies ? { technologies } : {}),
  };
}

function formatMonth(value: string | undefined) {
  if (value === undefined) return undefined;
  const parts = /^(?!0000)(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!parts) throw new CvPdfError('pdf_render_failed');
  return `${parts[2]}/${parts[1]}`;
}

const experienceAnchorFields = new Set([
  'company',
  'position',
  'start_month',
  'end_month',
  'status',
]);

function experienceBlocks(
  facts: CvEvidenceFact[],
  language: CvPdfLanguage,
  professional: boolean,
): CvPdfBlock[] {
  const labels = chronology[language];
  const fields = new Map(facts.map(({ field, text }) => [field, text]));
  const start = formatMonth(fields.get('start_month'));
  const end = formatMonth(fields.get('end_month'));
  const status = fields.get('status');
  const company = fields.get('company');
  const position = fields.get('position');
  const identity = [company, position].filter(
    (text): text is string => text !== undefined,
  );
  const dates: string[] = [];
  if (start && end) {
    dates.push(`${start} - ${end}`);
  } else if (start && status === 'current') {
    dates.push(`${start} - ${labels.current}`);
  } else {
    if (start) dates.push(`${labels.start}: ${start}`);
    if (end) dates.push(`${labels.end}: ${end}`);
    if (!end && (status === 'finished' || status === 'current'))
      dates.push(`${labels.status}: ${labels[status]}`);
  }
  const anchors =
    professional && identity.length
      ? [identity.toReversed().join(' — '), ...dates]
      : [...identity, ...dates];
  const remaining = facts.filter(
    ({ field }) => !experienceAnchorFields.has(field),
  );
  return [
    ...anchors.map((text, index): CvPdfBlock => ({
      kind: index === 0 ? 'group' : 'body',
      text,
      keepWithNext:
        index < anchors.length - 1 ||
        ((professional || anchors.length === 1) && remaining.length > 0),
      ...(professional && identity.length && index === 1
        ? { trailingDate: true }
        : {}),
    })),
    ...remaining.map(({ field, text }): CvPdfBlock => ({
      kind: 'body',
      text,
      ...(professional && field === 'highlights' ? { bullet: true } : {}),
    })),
  ];
}

function datedGroup(
  group: CvEvidenceFact[],
  section: CvEvidenceSection,
  language: CvPdfLanguage,
) {
  if (section !== 'education' && section !== 'certification') return undefined;
  const start = group.find(({ field }) => field === 'start_year');
  const end = group.find(
    ({ field }) => field === 'end_year' || field === 'year',
  );
  if (!start) return end ? { start, end, text: end.text } : undefined;
  const text = end
    ? `${start.text} - ${end.text}`
    : `${chronology[language].start}: ${start.text}`;
  return { start, end, text };
}

function linkedFactBlocks(
  block: CvPdfBlock,
  links: CvPdfFactLinks[string] | undefined,
): CvPdfBlock[] {
  if (!links) return [block];
  if (links.kind === 'verification') return [{ ...block, url: links.url }];

  const references = links.urls.map((url): CvPdfBlock => ({
    kind: 'body',
    text: url,
    url,
  }));
  return links.text
    ? [{ ...block, text: links.text, keepWithNext: true }, ...references]
    : references;
}

export function composeCvPdfDocument(
  snapshot: CvPdfSourceSnapshot,
  template: CvPdfTemplate = 'classic',
  profileOnly = false,
): CvPdfDocument {
  const {
    language,
    profile,
    facts,
    links,
    evidence,
    section_order,
    technologies,
  } = snapshot;
  const { email, phone, location, linkedin_url, github_url, portfolio_url } =
    profile.contact;
  const labels = headings[language];
  const professional = template === 'professional';
  const heading = (text: string): CvPdfBlock => ({
    kind: 'section',
    text: professional ? text.toLocaleUpperCase(language) : text,
    keepWithNext: true,
  });
  const blocks: CvPdfBlock[] = [{ kind: 'title', text: profile.full_name }];
  if (profile.professional_title)
    blocks.push({ kind: 'subtitle', text: profile.professional_title });
  const contact = [location, email, phone].filter(
    (text): text is string => !!text,
  );
  if (contact.length)
    blocks.push({ kind: 'contact', text: contact.join(' · ') });
  for (const text of [linkedin_url, github_url, portfolio_url]) {
    if (text)
      blocks.push({ kind: 'contact', text, url: presentationUrl(text) });
  }
  for (const block of blocks.slice(0, -1)) block.keepWithNext = true;
  const technicalSkills = technologies ? [...technologies.included] : [];

  const bySection = new Map<CvEvidenceSection, Map<string, CvEvidenceFact[]>>();
  for (const fact of facts) {
    if (
      fact.section === 'profile' &&
      fact.field === 'professional_title' &&
      fact.text === profile.professional_title
    )
      continue;
    const isMainStack =
      fact.section === 'profile' && fact.field === 'main_stack';
    if (isMainStack) {
      if (!technologies) technicalSkills.push(fact.text);
      continue;
    }
    const section = fact.section;
    const groups =
      bySection.get(section) ?? new Map<string, CvEvidenceFact[]>();
    const group = groups.get(fact.groupId) ?? [];
    group.push(fact);
    groups.set(fact.groupId, group);
    bySection.set(section, groups);
  }

  for (const section of cvPresentationSectionOrder(section_order)) {
    if (section === 'skills' && technicalSkills.length) {
      blocks.push(heading(labels.technologies), {
        kind: 'body',
        text: technicalSkills.join(' · '),
      });
    }
    const groups = bySection.get(section);
    if (!groups) continue;
    const content: CvPdfBlock[] = [];
    for (const group of groups.values()) {
      if (section === 'experience') {
        content.push(...experienceBlocks(group, language, professional));
        continue;
      }
      const main = group.find((fact) => primaryFields.has(fact.field));
      const date =
        main && professional ? datedGroup(group, section, language) : undefined;
      const details = group.filter(
        (fact) => fact !== main && fact !== date?.start && fact !== date?.end,
      );
      if (main)
        content.push(
          ...linkedFactBlocks(
            {
              kind: 'group',
              text: main.text,
              keepWithNext: !!date || details.length > 0,
            },
            links?.[main.id],
          ),
        );
      if (date)
        content.push({
          kind: 'body',
          text: date.text,
          trailingDate: true,
          keepWithNext: details.length > 0,
        });
      for (const fact of details) {
        content.push(
          ...linkedFactBlocks(
            {
              kind: 'body',
              text: fact.text,
              ...(professional && fact.field === 'contributions'
                ? { bullet: true }
                : {}),
            },
            links?.[fact.id],
          ),
        );
      }
    }
    if (!content.length) continue;
    blocks.push(heading(labels[section]));
    blocks.push(...content);
  }

  const technologyEvidence =
    technologies?.additions.flatMap(({ name, source, detail }): CvPdfBlock[] =>
      source && detail
        ? [
            { kind: 'group', text: `${name} · ${source}`, keepWithNext: true },
            { kind: 'body', text: detail },
          ]
        : [],
    ) ?? [];
  if (evidence.length || technologyEvidence.length) {
    blocks.push(heading(labels.evidence));
    for (const entry of evidence) {
      blocks.push(
        { kind: 'group', text: entry.source, keepWithNext: true },
        { kind: 'body', text: entry.detail },
      );
    }
    blocks.push(...technologyEvidence);
  }

  if (profileOnly && profile.work_references?.length) {
    blocks.push(heading(labels.workReferences));
    for (const reference of profile.work_references) {
      blocks.push(
        { kind: 'group', text: reference.full_name, keepWithNext: true },
        {
          kind: 'body',
          text: [reference.relationship, reference.phone]
            .filter(Boolean)
            .join(' · '),
        },
      );
    }
  }

  for (const block of blocks) {
    block.text = normalizeCvPdfText(block.text);
    if (!block.text) throw new CvPdfError('pdf_text_mismatch');
  }
  if (
    blocks.length > cvPdfCapacity(profileOnly).blocks ||
    blocks.reduce((total, block) => total + block.text.length, 0) >
      CV_PDF_LIMITS.textUnits
  )
    throw new CvPdfError('pdf_limits');

  return {
    language,
    blocks,
    ...(profileOnly && { profileOnly }),
    missing_contact: ![
      email,
      phone,
      linkedin_url,
      github_url,
      portfolio_url,
    ].some(Boolean),
  };
}
