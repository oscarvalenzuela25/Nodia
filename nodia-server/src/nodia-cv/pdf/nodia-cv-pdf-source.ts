import type {
  CvEvidenceFact,
  CvEvidenceSection,
  CvTailoringDraft,
  CvTechnologyDestination,
} from '../engine/index.js';
import { cvPresentationSectionOrder } from '../engine/evidence.js';
import { cvTechnologyDestinations, normalizeCvTechnologyName } from '../engine/technologies.js';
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
  technology_destinations?: CvTechnologyDestination[];
}

const headings = {
  es: {
    profile: 'Resumen profesional',
    experience: 'Experiencia profesional',
    project: 'Proyectos',
    skills: 'Competencias',
    technologies: 'Habilidades técnicas',
    entryTechnologies: 'Tecnologías',
    education: 'Formación',
    certification: 'Certificaciones',
    language: 'Idiomas',
    additional: 'Información adicional',
    evidence: 'Conocimientos adicionales',
    workReferences: 'Referencias laborales',
  },
  en: {
    profile: 'Professional summary',
    experience: 'Professional experience',
    project: 'Projects',
    skills: 'Skills',
    technologies: 'Technical skills',
    entryTechnologies: 'Technologies',
    education: 'Education',
    certification: 'Certifications',
    language: 'Languages',
    additional: 'Additional information',
    evidence: 'Additional knowledge',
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

const titleFields = new Set(['professional_title', 'second_title']);
type PresentationSection = CvEvidenceSection | 'technologies';
const defaultSectionOrder: readonly PresentationSection[] = [
  'profile',
  'technologies',
  'experience',
  'project',
  'skills',
  'education',
  'certification',
  'language',
  'additional',
];

const entryFields: Partial<
  Record<
    CvEvidenceSection,
    {
      identity: readonly string[];
      date?: readonly string[];
      metadata?: readonly string[];
      terms?: string;
    }
  >
> = {
  experience: {
    identity: ['position', 'company'],
    date: ['start_month', 'end_month', 'status'],
    metadata: ['location'],
    terms: 'technologies',
  },
  project: {
    identity: ['name', 'role'],
    date: ['start_month', 'end_month'],
    metadata: ['status', 'validation_context'],
    terms: 'technologies',
  },
  skills: { identity: ['name'], terms: 'skills' },
  education: {
    identity: ['title', 'institution'],
    date: ['start_year', 'end_year'],
  },
  certification: { identity: ['name', 'issuer'], date: ['year'] },
  language: { identity: ['language', 'level'] },
  additional: { identity: ['title'] },
};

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
    ...(technologies.placements?.length
      ? { placements: technologies.placements.map((placement) => ({ ...placement })) }
      : {}),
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
      whatsapp_enabled,
      linkedin_url,
      github_url,
      include_github_url,
      portfolio_url,
      include_portfolio_url,
    },
  } = profile;
  const technologies = snapshotTechnologies(review.technologies);
  const placedAreas = new Set(technologies?.placements?.map(({ destination_id }) => destination_id));
  const technologyDestinations = placedAreas.size
    ? cvTechnologyDestinations(draft, profile.include_main_stack !== false)
      .filter(({ id }) => id !== 'main_stack' && placedAreas.has(id))
    : [];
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
        ...(whatsapp_enabled === true ? { whatsapp_enabled } : {}),
        linkedin_url,
        github_url: include_github_url === false ? undefined : github_url,
        portfolio_url: include_portfolio_url === false ? undefined : portfolio_url,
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
    ...(technologyDestinations.length ? { technology_destinations: technologyDestinations } : {}),
  };
}

function formatMonth(value: string | undefined) {
  if (value === undefined) return undefined;
  const parts = /^(?!0000)(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!parts) throw new CvPdfError('pdf_render_failed');
  return `${parts[2]}/${parts[1]}`;
}

function entryDate(
  section: CvEvidenceSection,
  fields: ReadonlyMap<string, CvEvidenceFact>,
  language: CvPdfLanguage,
) {
  const labels = chronology[language];
  if (section === 'certification') return fields.get('year')?.text;
  if (section === 'education') {
    const start = fields.get('start_year')?.text;
    const end = fields.get('end_year')?.text;
    if (start && end) return `${start} - ${end}`;
    return start ? `${labels.start}: ${start}` : end;
  }
  if (section !== 'experience' && section !== 'project') return undefined;
  const start = formatMonth(fields.get('start_month')?.text);
  const end = formatMonth(fields.get('end_month')?.text);
  const status =
    section === 'experience' ? fields.get('status')?.text : undefined;
  if (start && end) return `${start} - ${end}`;
  if (start && status === 'current') return `${start} - ${labels.current}`;

  const dates: string[] = [];
  if (start) dates.push(`${labels.start}: ${start}`);
  if (end) dates.push(`${labels.end}: ${end}`);
  if (!end && (status === 'finished' || status === 'current'))
    dates.push(`${labels.status}: ${labels[status]}`);
  return dates.join(' · ');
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

function entryBlocks(
  group: CvEvidenceFact[],
  section: CvEvidenceSection,
  language: CvPdfLanguage,
  links?: CvPdfFactLinks,
  placedSkills?: { name?: string; terms: string[] },
): CvPdfBlock[] {
  const fields = new Map(group.map((fact) => [fact.field, fact]));
  const spec = entryFields[section];
  const identity = (spec?.identity ?? []).flatMap((field) => {
    const fact = fields.get(field);
    return fact ? [fact] : [];
  });
  const name = identity.map(({ text }) => text).join(' - ') || placedSkills?.name;
  const date = entryDate(section, fields, language);
  const details = group.filter(
    ({ field }) =>
      !spec?.identity.includes(field) && !spec?.date?.includes(field),
  );
  const termFacts = details.filter(({ field }) => field === spec?.terms);
  const termTexts = termFacts.map(({ text }) => text);
  const knownTerms = new Set(termTexts.map((term) => term.toLowerCase()));
  const terms = [...termTexts, ...(placedSkills?.terms ?? []).filter((term) => !knownTerms.has(term.toLowerCase()))].join(', ');
  const metadata = details.filter(({ field }) => spec?.metadata?.includes(field));
  const content = details.filter(({ field }) => !spec?.metadata?.includes(field));

  const blocks: CvPdfBlock[] = [];
  if (section === 'skills' && terms) {
    blocks.push({ kind: 'body', text: name ? `${name}: ${terms}` : terms });
  } else if (name) {
    blocks.push(
      ...linkedFactBlocks(
        {
          kind: 'group',
          text: name,
          keepWithNext: !!date || details.length > 0,
        },
        identity[0] ? links?.[identity[0].id] : undefined,
      ),
    );
  }
  if (date) {
    blocks.push({
      kind: name ? 'body' : 'group',
      text: date,
      trailingDate: !!name,
      keepWithNext: details.length > 0,
    });
  }
  if (metadata.length) {
    blocks.push({
      kind: 'body',
      text: metadata.map(({ text }) => text).join(' · '),
      keepWithNext: content.length > 0,
    });
  }
  for (const fact of content) {
    if (fact.field === spec?.terms) {
      if (section !== 'skills' && fact === termFacts[0]) {
        blocks.push({
          kind: 'body',
          text: `${headings[language].entryTechnologies}: ${terms}`,
        });
      }
      continue;
    }
    const { id, field, text } = fact;
    blocks.push(
      ...linkedFactBlocks(
        {
          kind: 'body',
          text,
          ...(field === 'highlights' || field === 'contributions'
            ? { bullet: true }
            : {}),
        },
        links?.[id],
      ),
    );
  }
  if (blocks.length) blocks[0].startsEntry = true;
  return blocks;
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
  const titleFacts = facts.filter(
    ({ section, field }) => section === 'profile' && titleFields.has(field),
  );
  const titles = [
    profile.professional_title ??
      titleFacts.find(({ field }) => field === 'professional_title')?.text,
    titleFacts.find(({ field }) => field === 'second_title')?.text,
  ]
    .filter(Boolean)
    .join(' - ');
  if (titles) blocks.push({ kind: 'subtitle', text: titles });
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
  const placementIds = new Map(technologies?.placements?.map(({ name, destination_id }) => [name, destination_id]));
  const skillAreas = new Map(snapshot.technology_destinations?.map(({ id, name }) => [id, { name, terms: [] as string[] }]));
  const technicalSkills: string[] = [];
  for (const name of technologies?.included ?? []) {
    const placement = placementIds.get(name);
    if (!placement || placement === 'main_stack') technicalSkills.push(name);
    else skillAreas.get(placement)?.terms.push(name);
  }

  const bySection = new Map<CvEvidenceSection, Map<string, CvEvidenceFact[]>>();
  for (const fact of facts) {
    if (fact.section === 'profile' && titleFields.has(fact.field)) continue;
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
  const skillGroups = bySection.get('skills') ?? new Map<string, CvEvidenceFact[]>();
  for (const [id, area] of skillAreas) {
    if (area.terms.length && !skillGroups.has(id)) skillGroups.set(id, []);
  }
  if (skillGroups.size) bySection.set('skills', skillGroups);

  const order = section_order?.length
    ? cvPresentationSectionOrder(section_order).flatMap(
        (section): PresentationSection[] =>
          section === 'skills' ? ['technologies', 'skills'] : [section],
      )
    : defaultSectionOrder;
  for (const section of order) {
    if (section === 'technologies') {
      if (technicalSkills.length) {
        blocks.push(heading(labels.technologies), {
          kind: 'body',
          text: technicalSkills.join(', '),
        });
      }
      continue;
    }
    const groups = bySection.get(section);
    if (!groups) continue;
    const content = [...groups].flatMap(([id, group]) =>
      entryBlocks(group, section, language, links, section === 'skills' ? skillAreas.get(id) : undefined),
    );
    if (!content.length) continue;
    blocks.push(heading(labels[section]));
    blocks.push(...content);
  }

  const technologyEvidence =
    technologies?.additions.flatMap(({ name, source, detail }): CvPdfBlock[] =>
      source && detail
        ? [
            {
              kind: 'group',
              text: `${name} · ${source}`,
              keepWithNext: true,
              startsEntry: true,
            },
            { kind: 'body', text: detail },
          ]
        : [],
    ) ?? [];
  if (evidence.length || technologyEvidence.length) {
    blocks.push(heading(labels.evidence));
    for (const entry of evidence) {
      blocks.push(
        {
          kind: 'group',
          text: entry.source,
          keepWithNext: true,
          startsEntry: true,
        },
        { kind: 'body', text: entry.detail },
      );
    }
    blocks.push(...technologyEvidence);
  }

  if (profileOnly && profile.work_references?.length) {
    blocks.push(heading(labels.workReferences));
    for (const reference of profile.work_references) {
      blocks.push(
        {
          kind: 'group',
          text: reference.full_name,
          keepWithNext: true,
          startsEntry: true,
        },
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
