import { describe, expect, it } from 'vitest';
import type { NodiaCvProfileDetail } from '../types/nodia-cv-profile.types.js';
import {
  CV_LINKEDIN_ABOUT_PROMPT_REVISION,
  linkedInPromptCatalog,
  parseLinkedInGeneration,
  prepareLinkedInGeneration,
  projectLinkedInProfile,
  type LinkedInStoredInput,
} from './linkedin-generation.js';

const emptySections = {
  contact: {},
  experiences: [],
  projects: [],
  skill_areas: [],
  education: [],
  certifications: [],
  languages: [],
  additional_sections: [],
};
const profile: NodiaCvProfileDetail = {
  ...emptySections,
  id: 'private-profile-id',
  revision: 1,
  schema_version: 1,
  created_at: new Date(0),
  updated_at: new Date(0),
  profile_name: 'Private profile label',
  full_name: 'Candidate Private',
  content_language: 'es',
  professional_title: 'Ingeniera de software',
  summary:
    'APIs de catálogo con TypeScript. Candidate Private, Profile Contact, Rita Referente, api_key: abc123456 y qa@private.test',
  main_stack: ['TypeScript'],
  contact: {
    location: 'Profile Contact',
    portfolio_url: 'https://private.test',
  },
  experiences: [
    {
      id: 'private-experience-id',
      company: 'Private Company',
      position: 'Ingeniera de plataforma',
      highlights: ['Automatizó 20 validaciones', 'https://private.test/notes'],
      technologies: ['PostgreSQL'],
    },
  ],
  projects: [
    {
      id: 'private-project-id',
      name: 'Motor de inferencia',
      role: 'Desarrollo backend',
      contributions: ['Integró el catálogo'],
      technologies: ['Node.js'],
      url: 'https://private.test/project',
    },
  ],
  work_references: [
    {
      id: 'private-reference-id',
      full_name: 'Rita Referente',
      phone: '+56 9 1234 5678',
    },
  ],
};
const metadata: LinkedInStoredInput = {
  locale: 'en',
  target: 'about',
  includeProfile: true,
  promptMode: 'mixed',
  promptText: 'Enfatiza TypeScript. Escribe en español.',
  defaultPromptVersion: linkedInPromptCatalog.about.version,
  baseTargetSha256: 'a'.repeat(64),
  aboutLink: { label: 'Portafolio privado', url: 'https://publication.test' },
  sourceLanguage: null,
  facts: [],
};
const prepared = prepareLinkedInGeneration({
  ...metadata,
  ...projectLinkedInProfile(profile, 'en'),
});

describe('LinkedIn profile projection and field prompt', () => {
  it('prefers matching facts and keeps the fallback language distinct from output', () => {
    const translated: NodiaCvProfileDetail = {
      ...profile,
      translations: {
        en: {
          ...emptySections,
          main_stack: ['Kotlin'],
          professional_title: 'Android developer',
        },
      },
    };
    const en = projectLinkedInProfile(translated, 'en');
    expect(en.sourceLanguage).toBe('en');
    expect(en.facts.map((fact) => fact.text)).toEqual([
      'Android developer',
      'Kotlin',
    ]);
    expect(prepared.userPrompt).toContain('"output_language":"en"');
    expect(prepared.userPrompt).toContain('"source_language":"es"');
    expect(prepared.userPrompt).toContain(
      'Enfatiza TypeScript. Escribe en español.',
    );
  });

  it('retains grouped professional evidence and omits contacts, references, identifiers and link metadata', () => {
    const { userPrompt } = prepared;
    expect(userPrompt).toContain('Automatizó 20 validaciones');
    expect(userPrompt).toContain('PostgreSQL');
    expect(userPrompt).toContain('"group":"experience-1"');
    for (const privateValue of [
      'Candidate Private',
      'Profile Contact',
      'Private Company',
      'Rita Referente',
      'abc123456',
      'qa@private.test',
      'private.test',
      'private-',
      'Portafolio privado',
      'publication.test',
    ])
      expect(userPrompt).not.toContain(privateValue);
    expect(prepared.maxLength).toBe(
      2600 -
        [...(metadata.aboutLink!.label + metadata.aboutLink!.url)].length -
        4,
    );
  });

  it('sends only editorial input when profile sharing is off', () => {
    const withoutProfile = prepareLinkedInGeneration({
      ...metadata,
      ...projectLinkedInProfile(profile, 'en'),
      includeProfile: false,
    });
    expect(withoutProfile.userPrompt).toContain('"profile_facts":[]');
    expect(withoutProfile.userPrompt).toContain('"source_language":null');
    expect(withoutProfile.userPrompt).not.toContain('Ingeniera');
    expect(withoutProfile.evidenceIds).toEqual([]);
    expect(withoutProfile.systemPrompt).toContain(
      'hechos profesionales explícitos de editorial_instructions',
    );
    expect(withoutProfile.systemPrompt).toContain('deja evidence_ids vacío');
    expect(prepared.systemPrompt).not.toContain(
      'desactivó los datos del perfil',
    );
  });

  it('pins the language and JSON format of Acerca de above contrary editorial instructions', () => {
    const about = prepareLinkedInGeneration({
      ...metadata,
      ...projectLinkedInProfile(profile, 'es'),
      locale: 'es',
      aboutPromptRevision: CV_LINKEDIN_ABOUT_PROMPT_REVISION,
      promptText: 'Write the result in English.',
    });
    expect(about.systemPrompt).toContain('language debe ser exactamente "es"');
    expect(about.systemPrompt).toContain('único objeto JSON');
    expect(about.userPrompt).toContain('Write the result in English.');
    expect(prepared.systemPrompt).not.toContain('único objeto JSON');
    const response = {
      status: 'ok',
      language: 'es',
      value:
        'Desarrollo APIs de catálogo con TypeScript.\n\nAutomatizo validaciones.',
      evidence_ids: [about.evidenceIds[0]],
    };
    expect(parseLinkedInGeneration(about, JSON.stringify(response))).toEqual({
      value: response.value,
    });
    expect(() =>
      parseLinkedInGeneration(
        about,
        JSON.stringify({ ...response, language: 'en' }),
      ),
    ).toThrow('invalid_model_output');
  });
});

describe('LinkedIn response validation', () => {
  const output = {
    status: 'ok',
    language: 'en',
    value:
      '  I build catalog APIs.\r\n\r\nI use TypeScript to support validation.  ',
    evidence_ids: [prepared.evidenceIds[0]],
  };
  const parse = (value: unknown) =>
    parseLinkedInGeneration(prepared, JSON.stringify(value));

  it('returns only the normalized UTF-8 text and a safe insufficient-evidence error', () => {
    expect(parse(output)).toEqual({
      value: 'I build catalog APIs.\n\nI use TypeScript to support validation.',
    });
    expect(() => parse({ status: 'insufficient_evidence' })).toThrow(
      'linkedin_insufficient_evidence',
    );
  });

  it('removes internal markers from About while keeping paragraphs and other brackets', () => {
    expect(
      parse({
        ...output,
        value:
          'I build catalog APIs. [fact-1] [fact-2]\n\nI improve [catalog] validation [fact-3, fact-4].',
      }),
    ).toEqual({
      value: 'I build catalog APIs.\n\nI improve [catalog] validation.',
    });
    expect(() => parse({ ...output, value: '[fact-1] [fact-2]' })).toThrow(
      'invalid_model_output',
    );
    expect(() =>
      parse({
        ...output,
        value: 'I build catalog APIs. [fact-1]',
        evidence_ids: ['foreign'],
      }),
    ).toThrow('invalid_evidence');
  });

  it.each([
    { language: 'es' },
    { role: 'engineer' },
    { evidence_ids: undefined },
    { value: ' ' },
    { value: '<span>Engineer</span>' },
    { value: 'https://private.test' },
    { value: '😀'.repeat(prepared.maxLength + 1) },
  ])('rejects invalid schema or text %#', (change) => {
    expect(() => parse({ ...output, ...change })).toThrow(
      'invalid_model_output',
    );
  });

  it.each([
    [],
    ['missing'],
    [prepared.evidenceIds[0], prepared.evidenceIds[0]],
  ])('rejects an empty, foreign, or duplicate citation (%#)', (...ids) => {
    expect(() => parse({ ...output, evidence_ids: ids })).toThrow(
      'invalid_evidence',
    );
  });

  it('rejects conflicting declarations for a JSON key', () => {
    const duplicate = JSON.stringify(output).replace(
      '"language":"en"',
      '"language":"es","language":"en"',
    );
    expect(() => parseLinkedInGeneration(prepared, duplicate)).toThrow(
      'invalid_model_output',
    );
  });

  it('requires one line for the headline and allows only empty citations for custom facts', () => {
    const headline = prepareLinkedInGeneration({
      ...metadata,
      target: 'headline',
      includeProfile: false,
      aboutLink: null,
    });
    const valid = { ...output, evidence_ids: [], value: '😀'.repeat(220) };
    expect(parseLinkedInGeneration(headline, JSON.stringify(valid))).toEqual({
      value: valid.value,
    });
    expect(() =>
      parseLinkedInGeneration(
        headline,
        JSON.stringify({ ...valid, value: 'A\nB' }),
      ),
    ).toThrow('invalid_model_output');
  });
});
