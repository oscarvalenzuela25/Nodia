import type { NodiaCvProfileDetail } from '../types/nodia-cv-profile.types.js';
import {
  CV_EVIDENCE_SECTIONS,
  type CvDraftRequirement,
  type CvEvidenceFact,
  type CvEvidenceSection,
} from './types.js';

export const REDACTED_CV_DATA = '⟦…⟧';

export function cvConfirmedRequirementIds(
  requirements: readonly CvDraftRequirement[],
  includedFacts: ReadonlySet<string>,
  confirmed: ReadonlySet<string>,
): string[] {
  return requirements
    .filter(({ id, evidenceIds }) =>
      confirmed.has(id) && evidenceIds.some((factId) => includedFacts.has(factId)),
    )
    .map(({ id }) => id);
}

const contactPatterns = [
  /(?:[\p{L}\p{N}_.+!#$%&'*=/^{}|~-]+)@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu,
  /\b(?:[a-z][a-z0-9+.-]{1,20}:\/\/|www\.)[^\s<>"']+/giu,
  /\b(?:[a-z0-9-]+\.)+(?:com|org|net|edu|gov|io|dev|app|cl|mx|ar|es|co|uk)\/[^\s<>"']+/giu,
  /\b(?:phone|tel(?:efono|éfono)?|m[oó]vil|whatsapp)\s*[:=]\s*\+?\d(?:[ ().-]*\d){6,14}/giu,
  /(?<![\p{L}\p{N}])(?:\+\d(?:[ ().-]*\d){7,14}|\(?\d{2,4}\)?[ .-]\d{3,5}[ .-]\d{3,5})(?![\p{L}\p{N}])/gu,
];

const credentialPatterns = [
  /\b(?:api[ _-]*key|access[ _-]*token|token|client[ _-]*secret|secret|password|contrase(?:ñ|n)a)\s*[:=]\s*(?:"[^"\n]+"|'[^'\n]+'|[^\s,;]+)/giu,
  /\b(?:bearer\s+)[a-z\d._~+/=-]{12,}/giu,
  /\b(?:sk-[a-z\d_-]{16,}|gh[pousr]_[a-z\d]{20,}|github_pat_[a-z\d_]{20,}|AIza[a-z\d_-]{20,}|xox[baprs]-[\w-]{16,}|AKIA[A-Z0-9]{16})\b/giu,
  /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/giu,
];

export function normalizeCvText(value: string): string {
  return value
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function minimizeCvText(profile: NodiaCvProfileDetail) {
  const references = profile.work_references ?? [];
  const knownValues = [
    profile.full_name,
    ...Object.values(profile.contact),
    ...references.flatMap(({ full_name, phone }) => [full_name, phone]),
  ]
    .filter((value): value is string => typeof value === 'string')
    .map(normalizeCvText)
    .filter(Boolean)
    .sort((first, second) => second.length - first.length);
  const referencePhones = references.map(({ phone }) => {
    const digits = phone.replace(/[^0-9]/g, '');
    return `\\+?\\(?${Array.from(digits).join('[\\s().-]*')}`;
  });
  const knownPatterns = [...knownValues.map(escapePattern), ...referencePhones];
  const known = knownPatterns.length
    ? new RegExp(
        `(?<![\\p{L}\\p{N}])(?:${knownPatterns.join('|')})(?![\\p{L}\\p{N}])`,
        'giu',
      )
    : undefined;
  return (value: string) => {
    let text = normalizeCvText(value);
    if (known) text = text.replace(known, REDACTED_CV_DATA);
    for (const pattern of [...credentialPatterns, ...contactPatterns]) {
      text = text.replace(pattern, REDACTED_CV_DATA);
    }
    return text;
  };
}

type EvidenceField = readonly [
  field: string,
  value: string | readonly string[] | undefined,
];

type EvidenceSourceObserver = (
  source: {
    section: CvEvidenceSection;
    groupId: string;
    field: string;
    value: string;
    verificationUrl?: string;
    fact?: CvEvidenceFact;
  },
) => void;

const structuralFields: Record<CvEvidenceSection, readonly string[]> = {
  profile: [],
  experience: [
    'company',
    'position',
    'location',
    'status',
    'start_month',
    'end_month',
  ],
  project: [
    'name',
    'role',
    'status',
    'validation_context',
    'start_month',
    'end_month',
  ],
  skills: ['name'],
  education: ['title', 'institution', 'start_year', 'end_year'],
  certification: ['name', 'issuer', 'year'],
  language: ['language', 'level', 'usage'],
  additional: ['title'],
};

export function isStructuralCvFact(fact: CvEvidenceFact): boolean {
  return structuralFields[fact.section].includes(fact.field);
}

export function cvPresentationSectionOrder(explicit?: CvEvidenceSection[]) {
  const order = [...new Set([...(explicit ?? []), ...CV_EVIDENCE_SECTIONS])];
  if (!explicit?.includes('skills')) {
    order.splice(order.indexOf('skills'), 1);
    order.splice(order.indexOf('profile') + 1, 0, 'skills');
  }
  return order;
}

export function indexCvEvidence(
  profile: NodiaCvProfileDetail,
  minimize: ((value: string) => string) | null,
  observe?: EvidenceSourceObserver,
): CvEvidenceFact[] {
  const facts: CvEvidenceFact[] = [];
  let groupIndex = 0;
  const addGroup = (
    section: CvEvidenceSection,
    fields: readonly EvidenceField[],
    verificationUrl?: string,
  ) => {
    const groupId = `g${++groupIndex}`;
    for (const [field, value] of fields) {
      for (const item of typeof value === 'string' ? [value] : (value ?? [])) {
        const text = minimize ? minimize(item) : item;
        const hasText = minimize ? /[\p{L}\p{N}]/u.test(text) : Boolean(text.trim());
        const fact = hasText
          ? { id: `e${facts.length + 1}`, section, groupId, field, text }
          : undefined;
        if (fact) facts.push(fact);
        observe?.({ section, groupId, field, value: item, verificationUrl, fact });
      }
    }
  };

  addGroup('profile', [
    ['professional_title', profile.professional_title],
    ['second_title', profile.second_title],
    ['summary', profile.summary],
    ['main_stack', profile.include_main_stack === false ? undefined : profile.main_stack],
  ]);
  for (const row of profile.experiences)
    addGroup('experience', [
      ['company', row.company],
      ['position', row.position],
      ['location', row.location],
      ['status', row.status],
      ['start_month', row.start_month],
      ['end_month', row.end_month],
      ['highlights', row.highlights],
      ['technologies', row.include_technologies === false ? undefined : row.technologies],
    ]);
  for (const row of profile.projects)
    addGroup('project', [
      ['name', row.name],
      ['role', row.role],
      ['status', row.status],
      ['validation_context', row.validation_context],
      ['start_month', row.start_month],
      ['end_month', row.end_month],
      ['contributions', row.contributions],
      ['technologies', row.include_technologies === false ? undefined : row.technologies],
      ...(!minimize ? [['url', row.url] as const] : []),
    ]);
  for (const row of profile.skill_areas)
    addGroup('skills', [
      ['name', row.name],
      ['skills', row.skills],
    ]);
  for (const row of profile.education)
    addGroup('education', [
      ['title', row.title],
      ['institution', row.institution],
      ['start_year', row.start_year],
      ['end_year', row.end_year],
      ['details', row.details],
    ]);
  for (const row of profile.certifications)
    addGroup(
      'certification',
      [
        ['name', row.name], ['issuer', row.issuer], ['year', row.year],
        ...(!minimize ? [['credential_id', row.credential_id] as const] : []),
      ],
      row.verification_url,
    );
  for (const row of profile.languages)
    addGroup('language', [
      ['language', row.language],
      ['level', row.level],
      ['usage', row.usage],
    ]);
  for (const row of profile.additional_sections)
    addGroup('additional', [
      ['title', row.title],
      ['lines', row.lines],
    ]);
  return facts;
}
