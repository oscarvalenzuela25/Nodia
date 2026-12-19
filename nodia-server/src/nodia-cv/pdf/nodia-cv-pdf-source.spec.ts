import { describe, expect, it } from 'vitest';
import { indexCvEvidence, minimizeCvText } from '../engine/evidence.js';
import type { CvEvidenceSection } from '../engine/index.js';
import { prepareCvProfileDraft } from '../policies/nodia-cv-profile-draft.js';
import { CV_PDF_TEMPLATES } from './nodia-cv-pdf-contract.js';
import {
  composeCvPdfDocument,
  snapshotCvPdfSource,
  type CvPdfSource,
  type CvPdfSourceSnapshot,
} from './nodia-cv-pdf-source.js';
import { cvDocumentFromMarkdown, cvDocumentMarkdown, cvPublicWhatsAppPhone } from './nodia-cv-version-document.js';

const date = new Date('2026-11-26T12:00:00Z');
const source: CvPdfSource = {
  language: 'es',
  profile: {
    id: 'd7ae1840-e244-4f85-9cfd-b1f1275466b1',
    profile_name: 'Perfil de prueba',
    revision: 1,
    schema_version: 1,
    created_at: date,
    updated_at: date,
    full_name: 'Candidata de prueba',
    professional_title: 'Ingeniera de software',
    contact: { email: 'qa@example.invalid' },
    main_stack: [],
    experiences: [],
    projects: [],
    skill_areas: [],
    education: [],
    certifications: [],
    languages: [],
    additional_sections: [],
  },
  draft: {
    schemaVersion: 1,
    locale: 'es',
    requirements: [],
    selectedFacts: [
      {
        id: 'e1',
        section: 'profile',
        groupId: 'g1',
        field: 'summary',
        text: 'Resumen autorizado',
      },
      {
        id: 'e2',
        section: 'profile',
        groupId: 'g1',
        field: 'main_stack',
        text: 'TypeScript',
      },
      {
        id: 'e3',
        section: 'experience',
        groupId: 'g2',
        field: 'company',
        text: 'Empresa de prueba',
      },
      {
        id: 'e4',
        section: 'education',
        groupId: 'g3',
        field: 'name',
        text: 'Centro de prueba',
      },
    ],
    remainingFacts: [
      {
        id: 'e5',
        section: 'certification',
        groupId: 'g4',
        field: 'name',
        text: 'Certificado omitido',
      },
    ],
  },
  review: { included_fact_ids: ['e1', 'e2', 'e3', 'e4'], evidence: [] },
};

describe('CV PDF composition limits', () => {
  it.each([
    { profileOnly: false, maxBlocks: 128 },
    { profileOnly: true, maxBlocks: 384 },
  ])('limits profileOnly=$profileOnly to $maxBlocks blocks', ({ profileOnly, maxBlocks }) => {
    // The name and section heading each consume one block.
    const snapshot: CvPdfSourceSnapshot = {
      language: 'es',
      profile: { full_name: 'Candidata de prueba', contact: {} },
      evidence: [],
      facts: Array.from({ length: maxBlocks - 1 }, (_, index) => ({
        id: `e${index}`,
        section: 'additional',
        groupId: 'g1',
        field: 'lines',
        text: `Detalle ${index}`,
      })),
    };
    expect(() => composeCvPdfDocument(snapshot, 'classic', profileOnly))
      .toThrow('pdf_limits');
    snapshot.facts.pop();
    expect(composeCvPdfDocument(snapshot, 'classic', profileOnly).blocks)
      .toHaveLength(maxBlocks);
  });
});

describe('CV PDF from a profile', () => {
  it('archives the WhatsApp opt-in without changing the PDF or Markdown document', () => {
    const contact = { phone: '+1 (202) 555-0111' };
    const profile = { ...source.profile, contact };
    const disabled = snapshotCvPdfSource({ ...source, profile });
    const enabled = snapshotCvPdfSource({
      ...source, profile: { ...profile, contact: { ...contact, whatsapp_enabled: true } },
    });
    expect(enabled.profile.contact).toMatchObject({ ...contact, whatsapp_enabled: true });
    expect(disabled.profile.contact).not.toHaveProperty('whatsapp_enabled');
    const document = composeCvPdfDocument(enabled);
    expect(document).toEqual(composeCvPdfDocument(disabled));
    expect(cvPublicWhatsAppPhone(enabled.profile.contact, document.blocks)).toBe('+12025550111');
    expect(cvPublicWhatsAppPhone(disabled.profile.contact, document.blocks)).toBeUndefined();

    const markdown = cvDocumentMarkdown(document);
    const sameNumber = markdown.replace(contact.phone, '+1-202-555-0111');
    const changedNumber = markdown.replace(contact.phone, '+1 (212) 555-0111');
    const linkedNumber = markdown.replace(contact.phone, `[${contact.phone}](https://example.invalid)`);
    const readEdited = (edited: string) => cvPublicWhatsAppPhone(
      enabled.profile.contact,
      cvDocumentFromMarkdown(edited, 'es', 'classic', false).blocks,
    );
    expect(readEdited(sameNumber)).toBe('+12025550111');
    expect(readEdited(changedNumber)).toBeUndefined();
    expect(readEdited(linkedNumber)).toBeUndefined();
    expect(readEdited(markdown.replace(contact.phone, '').replace('Resumen autorizado', contact.phone))).toBeUndefined();
  });

  it.each(CV_PDF_TEMPLATES)(
    'groups selected titles, roles, dates and technology lists in %s',
    (template) => {
      const profile = {
        ...source.profile,
        second_title: 'Analista de sistemas',
        summary: 'Experiencia implementando servicios.',
        main_stack: ['TypeScript', 'C#'],
        experiences: [{
          id: 'current',
          company: 'Estudio Norte',
          position: 'Desarrolladora',
          status: 'current' as const,
          start_month: '2025-01',
          highlights: ['Mejoré la accesibilidad.'],
          technologies: ['React', 'CSS'],
        }, {
          id: 'previous',
          company: 'Equipo Sur',
          position: 'Analista',
          start_month: '2022-03',
          end_month: '2024-12',
          highlights: [],
          technologies: [],
        }],
        projects: [{
          id: 'project',
          name: 'Portal público',
          role: 'Mentora',
          start_month: '2025-03',
          end_month: '2025-07',
          contributions: [],
          technologies: ['Node.js', 'PostgreSQL'],
          url: 'https://example.invalid/proyecto',
        }],
        skill_areas: [{
          id: 'frontend',
          name: 'Interfaz',
          skills: ['HTML', 'WCAG'],
        }],
        education: [{
          id: 'education',
          title: 'Ingeniería',
          institution: 'Instituto de prueba',
          start_year: '2018',
          end_year: '2022',
        }],
      };
      const { draft, review } = prepareCvProfileDraft(profile, 'es');
      const snapshot = snapshotCvPdfSource({
        ...source,
        profile,
        draft,
        review,
        profileOnly: true,
      });
      const { blocks } = composeCvPdfDocument(snapshot, template, true);
      const body = blocks.filter(({ kind }) => kind !== 'section');
      expect(body.map(({ text }) => text)).toEqual([
        profile.full_name,
        'Ingeniera de software - Analista de sistemas',
        'qa@example.invalid',
        profile.summary,
        'TypeScript, C#',
        'Desarrolladora - Estudio Norte',
        '01/2025 - Actualidad',
        'Mejoré la accesibilidad.',
        'Tecnologías: React, CSS',
        'Analista - Equipo Sur',
        '03/2022 - 12/2024',
        'Portal público - Mentora',
        '03/2025 - 07/2025',
        'Tecnologías: Node.js, PostgreSQL',
        profile.projects[0].url,
        'Interfaz: HTML, WCAG',
        'Ingeniería - Instituto de prueba',
        '2018 - 2022',
      ]);
      expect(blocks.filter(({ trailingDate }) => trailingDate).map(({ text }) => text))
        .toEqual(['01/2025 - Actualidad', '03/2022 - 12/2024', '03/2025 - 07/2025', '2018 - 2022']);
      expect(blocks).toContainEqual({
        kind: 'body', text: 'Mejoré la accesibilidad.', bullet: true,
      });
    },
  );

  it('uses the selected second title of a snapshot even when the primary is absent', () => {
    const profile = { ...source.profile, professional_title: undefined, second_title: 'Analista' };
    const { draft, review } = prepareCvProfileDraft(profile, 'es');
    const input = { ...source, draft, review, profile };
    const selected = snapshotCvPdfSource(input);
    expect(selected.profile).not.toHaveProperty('second_title');
    expect(composeCvPdfDocument(selected).blocks[1]).toMatchObject({
      kind: 'subtitle',
      text: 'Analista',
    });

    const omitted = snapshotCvPdfSource({
      ...input,
      review: { ...review, included_fact_ids: [] },
    });
    const { blocks } = composeCvPdfDocument(omitted);
    expect(blocks.map(({ text }) => text)).toEqual([profile.full_name, 'qa@example.invalid']);
  });

  it('appends only opted-in work references to a general CV and its snapshot', () => {
    const included = {
      id: '1845a9e5-afa3-4f52-b0cf-f28d8f4ab54a',
      full_name: 'Nora Referencia',
      relationship: 'Jefa de equipo',
      phone: '+1 (212) 555-0160',
      include_in_general_cv: true,
    };
    const excluded = {
      id: 'de610e9a-9a36-41a5-9e31-1d673a1d2aab',
      full_name: 'Elena Contacto',
      phone: '+1 (212) 555-0161',
      include_in_general_cv: false,
    };
    const profile = { ...source.profile, work_references: [included, excluded] };
    const { draft, review } = prepareCvProfileDraft(profile, 'es');
    expect(draft.selectedFacts.map(({ text }) => text)).not.toContain(included.full_name);

    const input = { ...source, profile, draft, review };
    const general = snapshotCvPdfSource({ ...input, profileOnly: true });
    expect(general.profile.work_references).toEqual([included]);
    expect(composeCvPdfDocument(general, 'professional', true).blocks.slice(-3))
      .toMatchObject([
        { text: 'REFERENCIAS LABORALES' },
        { text: included.full_name },
        { text: `${included.relationship} · ${included.phone}` },
      ]);
    const offer = snapshotCvPdfSource(input);
    expect(offer.profile).not.toHaveProperty('work_references');
    expect(composeCvPdfDocument(offer).blocks.map(({ text }) => text))
      .not.toContain(included.full_name);
  });

  it('keeps user text and links, localizing the document presentation only', () => {
    const profile = {
      ...source.profile,
      summary: 'La Candidata de prueba publica en https://example.invalid/obra.',
      experiences: [{
        id: 'f1d88383-81df-473d-8121-383a38124845',
        company: 'Estudio Norte', position: 'Desarrolladora', status: 'current' as const,
        start_month: '2025-01', highlights: ['Mejoré la accesibilidad.'], technologies: [],
      }],
      projects: [{
        id: '3b2f2e3c-4cde-41af-961f-b165c2291fcc',
        name: 'Portafolio', contributions: [], technologies: [], url: 'https://example.invalid/proyecto',
      }],
      certifications: [{
        id: 'fb996ddf-8846-4206-8fa6-c979ed16144c',
        name: 'Prueba técnica', credential_id: 'QA-123', verification_url: 'https://example.invalid/certificado',
      }],
    };
    const { draft, review } = prepareCvProfileDraft(profile, 'en');
    const snapshot = snapshotCvPdfSource({ profile, draft, review, language: 'en', profileOnly: true });
    const { blocks } = composeCvPdfDocument(snapshot, 'professional');
    const text = blocks.map((block) => block.text);
    expect(text).toEqual(expect.arrayContaining([
      'PROFESSIONAL SUMMARY', profile.summary, 'Mejoré la accesibilidad.', 'QA-123',
    ]));
    expect(text.some((line) => /2025.*Present/u.test(line))).toBe(true);
    expect(blocks).toEqual(expect.arrayContaining([
      expect.objectContaining({ text: 'https://example.invalid/proyecto', url: 'https://example.invalid/proyecto' }),
      expect.objectContaining({ text: 'Prueba técnica', url: 'https://example.invalid/certificado' }),
    ]));
    expect(text).not.toContain('EDUCATION');
  });

  it('renders a name-only profile without empty sections', () => {
    const profile = { ...source.profile, professional_title: undefined, contact: {} };
    const draft = prepareCvProfileDraft(profile, 'es');
    const snapshot = snapshotCvPdfSource({ ...draft, profile, language: 'es', profileOnly: true });
    const document = composeCvPdfDocument(snapshot, 'professional');
    expect(document.blocks.map((block) => block.text)).toEqual([source.profile.full_name]);
    expect(document.missing_contact).toBe(true);
  });
});

describe('CV PDF section order', () => {
  it('places the selected technical skills just below the summary by default', () => {
    const snapshot = snapshotCvPdfSource(source);
    expect(snapshot).not.toHaveProperty('section_order');
    const document = composeCvPdfDocument(snapshot);
    expect(document.blocks.map(({ text }) => text)).toEqual([
      'Candidata de prueba',
      'Ingeniera de software',
      'qa@example.invalid',
      'Resumen profesional',
      'Resumen autorizado',
      'Habilidades técnicas',
      'TypeScript',
      'Experiencia profesional',
      'Empresa de prueba',
      'Formación',
      'Centro de prueba',
    ]);
  });

  it('snapshots the revised order of selected evidence and keeps the fixed heading and contact', () => {
    const sectionOrder: CvEvidenceSection[] = [
      'certification',
      'skills',
      'profile',
    ];
    const snapshot = snapshotCvPdfSource({
      ...source,
      review: { ...source.review, section_order: sectionOrder },
    });
    sectionOrder.reverse();

    expect(snapshot.section_order).toEqual([
      'certification',
      'skills',
      'profile',
    ]);
    const document = composeCvPdfDocument(snapshot);
    expect(document.blocks.map(({ text }) => text)).toEqual([
      'Candidata de prueba',
      'Ingeniera de software',
      'qa@example.invalid',
      'Habilidades técnicas',
      'TypeScript',
      'Resumen profesional',
      'Resumen autorizado',
      'Experiencia profesional',
      'Empresa de prueba',
      'Formación',
      'Centro de prueba',
    ]);
  });

  it('keeps structured technologies near the summary when a partial edit omits skills', () => {
    const snapshot = snapshotCvPdfSource({
      ...source,
      review: {
        ...source.review,
        section_order: ['profile', 'education', 'experience'],
        technologies: { included: ['PostgreSQL'], additions: [] },
      },
    });
    const sections = composeCvPdfDocument(snapshot, 'professional')
      .blocks.filter(({ kind }) => kind === 'section')
      .map(({ text }) => text);
    expect(sections).toEqual([
      'RESUMEN PROFESIONAL',
      'HABILIDADES TÉCNICAS',
      'FORMACIÓN',
      'EXPERIENCIA PROFESIONAL',
    ]);
  });

  it.each([
    ['es', 'Habilidades técnicas', 'Conocimientos adicionales'],
    ['en', 'Technical skills', 'Additional knowledge'],
  ] as const)(
    'renders only the explicit technology selection in %s',
    (language, heading, additionalKnowledge) => {
      const included = ['PostgreSQL', 'REACT'];
      const confirmed = {
        name: 'React',
        status: 'confirmed' as const,
        source: 'Portal de operaciones',
        detail: 'Implementación de formularios',
      };
      const snapshot = snapshotCvPdfSource({
        ...source,
        language,
        draft: { ...source.draft, locale: language },
        review: {
          ...source.review,
          section_order: ['skills'],
          technologies: {
            included,
            additions: [
              confirmed,
              { ...confirmed, name: 'Node.js' },
              { name: 'Kubernetes', status: 'study' },
            ],
          },
        },
      });
      included.reverse();
      confirmed.detail = 'Cambio posterior';
      expect(snapshot.technologies).toEqual({
        included: ['PostgreSQL', 'REACT'],
        additions: [{ ...confirmed, detail: 'Implementación de formularios' }],
      });
      const texts = composeCvPdfDocument(snapshot).blocks.map(
        ({ text }) => text,
      );
      expect(texts.slice(3, 5)).toEqual([heading, 'PostgreSQL, REACT']);
      expect(texts).toContain('Empresa de prueba');
      expect(texts.slice(-3)).toEqual([
        additionalKnowledge,
        'React · Portal de operaciones',
        'Implementación de formularios',
      ]);
      expect(texts.join('\n')).not.toMatch(
        /TypeScript|Node\.js|Kubernetes|Cambio posterior/,
      );
    },
  );
});

describe('CV PDF profile links', () => {
  const profile = {
    ...source.profile,
    certifications: [
      {
        id: 'selected',
        name: 'Curso compartido',
        issuer: 'Emisor A',
        verification_url: 'https://issuer.example.invalid/a?code=1&lang=es',
      },
      {
        id: 'omitted',
        name: 'Curso compartido',
        issuer: 'Emisor B',
        verification_url: 'https://issuer.example.invalid/b',
      },
      {
        id: 'historical',
        name: 'Curso histórico',
        verification_url: 'https://user:secret@issuer.example.invalid/c',
      },
    ],
    additional_sections: [
      {
        id: 'publications',
        title: 'Publicaciones',
        lines: [
          'Revista alfa (https://doi.org/10.1234/dataset(2026)). Contacto: qa@example.invalid',
          'Revista beta',
          'http://dx.doi.org/10.54321/second?source=profile',
          '10.54321/third',
        '10.54321/standalone-omitted',
          'Revista omitida https://doi.org/10.54321/omitted',
          'Otro sitio https://example.invalid/10.54321/not-a-doi-link',
        ],
      },
    ],
  };

  it('derives links from the exact selected profile evidence without restoring private text', () => {
    const facts = indexCvEvidence(profile, minimizeCvText(profile));
    const omittedCert = facts.find(({ text }) => text === 'Emisor B')!.groupId;
    const selected = facts.filter(
      ({ groupId, text }) =>
        groupId !== omittedCert &&
        text !== '10.54321/standalone-omitted' &&
        !text.startsWith('Revista omitida'),
    );
    const snapshot = snapshotCvPdfSource({
      ...source,
      profile,
      draft: {
        ...source.draft,
        selectedFacts: selected,
        remainingFacts: facts,
      },
      review: { included_fact_ids: selected.map(({ id }) => id), evidence: [] },
    });
    const document = composeCvPdfDocument(snapshot, 'professional');
    const linked = document.blocks.filter(({ url }) => url);
    expect(linked.map(({ text, url }) => [text, url])).toEqual([
      [
        'Curso compartido - Emisor A',
        'https://issuer.example.invalid/a?code=1&lang=es',
      ],
      [
        'https://doi.org/10.1234/dataset(2026)',
        'https://doi.org/10.1234/dataset(2026)',
      ],
      ['https://doi.org/10.54321/second', 'https://doi.org/10.54321/second'],
      ['https://doi.org/10.54321/third', 'https://doi.org/10.54321/third'],
    ]);
    expect(document.blocks.map(({ text }) => text)).toEqual(
      expect.arrayContaining([
        'Curso histórico',
        'Revista alfa. Contacto: ⟦…⟧',
        'Revista beta',
        'Otro sitio ⟦…⟧',
      ]),
    );
  });

  it('retains only included archived links and yields the original snapshot shape for an old PDF', () => {
    const archived: CvPdfSource['profile'] = {
      ...source.profile,
      pdf_links: {
        e1: {
          kind: 'publication',
          text: 'Cita',
          urls: ['https://doi.org/10.1234/paper'],
        },
        e5: {
          kind: 'verification',
          url: 'https://issuer.example.invalid/cert',
        },
      },
    };
    const archivedSource = { ...source, profile: archived };
    expect(snapshotCvPdfSource(archivedSource).links).toEqual({
      e1: archived.pdf_links!.e1,
    });
    expect(
      snapshotCvPdfSource(archivedSource, { includeLinks: false }),
    ).not.toHaveProperty('links');
  });
});
