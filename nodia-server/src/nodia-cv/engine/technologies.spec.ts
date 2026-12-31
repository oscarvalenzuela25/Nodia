import { describe, expect, it } from 'vitest';
import { minimizeCvText } from './evidence.js';
import { analyzeCvTechnologies, cvTechnologyDestinations, prepareCvTechnologyReview } from './technologies.js';
import type { CvTailoringDraft } from './types.js';

const draft: CvTailoringDraft = {
  schemaVersion: 1,
  locale: 'es',
  requirements: [
    { id: 'r1', quote: 'React y TypeScript.', kind: 'required', coverage: 'supported', evidenceIds: ['e1'] },
    { id: 'r2', quote: 'Deseable Postgres y Kubernetes.', kind: 'preferred', coverage: 'confirm', evidenceIds: ['e2'] },
  ],
  selectedFacts: [
    { id: 'e1', section: 'profile', groupId: 'g1', field: 'main_stack', text: 'TypeScript, React, Vue.js' },
    { id: 'e2', section: 'project', groupId: 'g2', field: 'technologies', text: 'PostgreSQL' },
  ],
  remainingFacts: [],
};

describe('revisión de tecnologías del CV', () => {
  const stack = [{ id: 'main_stack' }];
  const area = [{ id: 'g3', name: 'Infraestructura' }];

  it('contrasta el perfil con citas de la oferta y encuentra términos de un stack abierto', () => {
    const offer = 'React y TypeScript.\nDeseable Postgres y Kubernetes.\nStack técnico: Dagger, .NET\n\nTecnologías valoradas\n\n- Temporal y Redis o equivalentes.';
    const result = analyzeCvTechnologies(draft, offer);
    expect(result).toEqual(expect.arrayContaining([
      { name: 'TypeScript', kind: 'required', in_profile: true, requirement_ids: ['r1'] },
      { name: 'PostgreSQL', kind: 'preferred', in_profile: true, requirement_ids: ['r2'] },
      { name: 'Kubernetes', kind: 'preferred', in_profile: false, requirement_ids: ['r2'] },
      { name: 'Vue.js', kind: 'outside', in_profile: true, requirement_ids: [] },
      { name: 'Dagger', kind: 'uncertain', in_profile: false, requirement_ids: [] },
      { name: '.NET', kind: 'uncertain', in_profile: false, requirement_ids: [] },
      { name: 'Temporal', kind: 'preferred', in_profile: false, requirement_ids: [] },
    ]));
    expect(result.some(({ name }) => ['SQL', 'Java', 'equivalentes'].includes(name))).toBe(false);
  });

  it('revisa tecnologías explícitas en JSON y conserva la importancia de las citas', () => {
    const offer = JSON.stringify({
      title: 'Ingeniería de plataforma',
      company: 'Empresa Ejemplo',
      technologies: ['Dagger', 'dagger', 'CSS', 'Integración de APIs', 'Postgres', '<texto>'],
    });
    const withRequirement: CvTailoringDraft = {
      ...draft,
      requirements: [...draft.requirements, {
        id: 'r3', quote: 'Dagger', kind: 'required', coverage: 'gap', evidenceIds: [],
      }],
    };

    const result = analyzeCvTechnologies(withRequirement, offer);
    expect(result).toEqual(expect.arrayContaining([
      { name: 'Dagger', kind: 'required', in_profile: false, requirement_ids: ['r3'] },
      { name: 'CSS', kind: 'uncertain', in_profile: false, requirement_ids: [] },
      { name: 'Integración de APIs', kind: 'uncertain', in_profile: false, requirement_ids: [] },
      { name: 'PostgreSQL', kind: 'preferred', in_profile: true, requirement_ids: ['r2'] },
    ]));
    expect(result.filter(({ name }) => name.toLowerCase() === 'dagger')).toHaveLength(1);
    expect(result.some(({ name }) => name === '<texto>')).toBe(false);
    expect(analyzeCvTechnologies(draft, '{"technologies":["Dagger"]}')
      .some(({ name }) => name === 'Dagger')).toBe(false);
  });

  it('conserva la lista JSON al minimizar los valores y omite nombres privados', () => {
    const offer = JSON.stringify({
      title: 'Ingeniería con token: valor-ficticio',
      company: 'Empresa Ejemplo',
      technologies: ['Dagger', 'Alma Ejemplo'],
    });
    const minimize = minimizeCvText({
      id: '11111111-1111-4111-8111-111111111111', revision: 1, schema_version: 1,
      created_at: new Date(0), updated_at: new Date(0), profile_name: 'Perfil de prueba',
      full_name: 'Alma Ejemplo', contact: {}, main_stack: [], experiences: [], projects: [],
      skill_areas: [], education: [], certifications: [], languages: [], additional_sections: [],
    });

    const result = analyzeCvTechnologies(draft, offer, minimize);
    expect(result).toContainEqual({ name: 'Dagger', kind: 'uncertain', in_profile: false, requirement_ids: [] });
    expect(result.some(({ name }) => name === 'Alma Ejemplo')).toBe(false);
  });

  it('requiere evidencia para una tecnología ajena a la lista y conserva los recordatorios históricos', () => {
    const options = analyzeCvTechnologies(draft, '');
    const input = {
      included: ['postgres', 'Docker'],
      additions: [
        { name: 'k8s', status: 'study' as const },
        { name: 'Docker', status: 'confirmed' as const, source: 'Proyecto de pruebas', detail: 'Construí la imagen.' },
      ],
      placements: [{ name: 'Docker', destination_id: 'main_stack' }],
    };
    const previous = { included: ['PostgreSQL'], additions: [] };
    expect(prepareCvTechnologyReview(options, input, stack, previous)).toEqual({
      included: ['PostgreSQL', 'Docker'],
      additions: [
        { name: 'Kubernetes', status: 'study' },
        { name: 'Docker', status: 'confirmed', source: 'Proyecto de pruebas', detail: 'Construí la imagen.' },
      ],
      placements: input.placements,
    });
    expect(() => prepareCvTechnologyReview(options, {
      included: ['Redis'], additions: [{ name: 'Redis', status: 'study' }],
    }, stack)).toThrow();
    expect(() => prepareCvTechnologyReview(options, { included: ['Docker'], additions: [] }, stack)).toThrow();
    expect(() => prepareCvTechnologyReview(options, { included: ['postgres', 'PostgreSQL'], additions: [] }, stack, previous)).toThrow();
  });

  it('exige un destino disponible para cada tecnología nueva y conserva las selecciones previas', () => {
    const options = analyzeCvTechnologies(draft, 'Stack técnico: Docker');
    const additions = [{ name: 'Kubernetes', status: 'study' as const }];
    const checked = { included: ['docker'], additions };
    const assigned = { ...checked, placements: [{ name: 'docker', destination_id: 'g3' }] };
    const saved = prepareCvTechnologyReview(options, assigned, area);
    expect(saved).toEqual({ included: ['Docker'], additions, placements: [{ name: 'Docker', destination_id: 'g3' }] });
    expect(prepareCvTechnologyReview(options, checked, area, saved)).toEqual(saved);
    expect(prepareCvTechnologyReview(options, { included: [], additions }, [], saved)).toEqual({ included: [], additions });
    expect(() => prepareCvTechnologyReview(options, checked, area)).toThrow('nodiaCv:invalid_draft_review');
    expect(() => prepareCvTechnologyReview(options, assigned, [])).toThrow('nodiaCv:invalid_draft_review');
    expect(() => prepareCvTechnologyReview(options, { ...checked, placements: [] }, area, saved)).toThrow('nodiaCv:invalid_draft_review');
  });

  it('ofrece áreas aunque estén fuera del borrador y respeta el stack desactivado', () => {
    const withArea: CvTailoringDraft = {
      ...draft,
      remainingFacts: [{ id: 'e3', groupId: 'g3', section: 'skills', field: 'name', text: 'Infraestructura' }],
    };
    expect(cvTechnologyDestinations(withArea, true)).toEqual([...stack, ...area]);
    expect(cvTechnologyDestinations(withArea, false)).toEqual(area);
    expect(cvTechnologyDestinations(draft, false)).toEqual([]);
  });

  it('acepta cambios del cliente anterior sólo con el respaldo requerido y el stack activo', () => {
    const options = analyzeCvTechnologies(draft, 'Stack técnico: Docker');
    const legacy = {
      included: ['PostgreSQL', 'Docker'],
      additions: [{ name: 'Docker', status: 'confirmed' as const, source: 'Proyecto', detail: 'Preparé imágenes.' }],
    };
    expect(prepareCvTechnologyReview(options, legacy, stack)).toEqual({
      ...legacy,
      placements: [
        { name: 'PostgreSQL', destination_id: 'main_stack' },
        { name: 'Docker', destination_id: 'main_stack' },
      ],
    });
    expect(() => prepareCvTechnologyReview(options, legacy, area)).toThrow('nodiaCv:invalid_draft_review');
    expect(() => prepareCvTechnologyReview(options, { ...legacy, placements: [] }, stack)).toThrow('nodiaCv:invalid_draft_review');
  });
});
