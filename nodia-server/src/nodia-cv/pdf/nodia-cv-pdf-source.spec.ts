import { describe, expect, it } from 'vitest';
import { indexCvEvidence, minimizeCvText } from '../engine/evidence.js';
import type { CvEvidenceSection } from '../engine/index.js';
import {
  composeCvPdfDocument,
  snapshotCvPdfSource,
  type CvPdfSource,
} from './nodia-cv-pdf-source.js';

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
    ['es', 'Habilidades técnicas', 'Aportes confirmados'],
    ['en', 'Technical skills', 'Confirmed additions'],
  ] as const)(
    'renders only the explicit technology selection in %s',
    (language, heading, contributions) => {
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
      expect(texts.slice(3, 5)).toEqual([heading, 'PostgreSQL · REACT']);
      expect(texts).toContain('Empresa de prueba');
      expect(texts.slice(-3)).toEqual([
        contributions,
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
      ['Curso compartido', 'https://issuer.example.invalid/a?code=1&lang=es'],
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
