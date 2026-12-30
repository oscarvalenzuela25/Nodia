import { describe, expect, it } from 'vitest';
import { cvEditedReview } from '../engine/edit.js';
import type { CvTailoringDraft } from '../engine/types.js';
import { prepareCvDraftReview } from './nodia-cv-draft-review.js';

const draft: CvTailoringDraft = {
  schemaVersion: 1,
  locale: 'es',
  requirements: [
    { id: 'r1', quote: 'Integrar una API de inventario.', kind: 'required', coverage: 'confirm', evidenceIds: ['e1'] },
    { id: 'r2', quote: 'Construir sistemas de inventario.', kind: 'preferred', coverage: 'confirm', evidenceIds: ['e1'] },
  ],
  selectedFacts: [{ id: 'e1', groupId: 'g1', section: 'project', field: 'contributions', text: 'Implementó una API de inventario.' }],
  remainingFacts: [],
};
const input = { revision: 1, included_fact_ids: ['e1'], evidence: [] };

describe('confirmación de evidencia del perfil en el borrador de CV', () => {
  it('registra sólo el requisito confirmado y lo conserva en otras revisiones', () => {
    const reviewed = prepareCvDraftReview(draft, { ...input, confirm_requirement_id: 'r1' }, {}, []);
    expect(reviewed).toEqual({
      included_fact_ids: ['e1'],
      evidence: [],
      confirmed_requirement_ids: ['r1'],
    });
    expect(prepareCvDraftReview(draft, { ...input, revision: 2 }, reviewed, [])).toEqual(reviewed);
  });

  it('rechaza una confirmación ajena a la evidencia incluida en la revisión', () => {
    expect(() => prepareCvDraftReview(draft, { ...input, confirm_requirement_id: 'r3' }, {}, []))
      .toThrow('nodiaCv:invalid_draft_review');
    expect(() => prepareCvDraftReview(draft, {
      ...input, included_fact_ids: [], confirm_requirement_id: 'r1',
    }, {}, [])).toThrow('nodiaCv:invalid_draft_review');
  });

  it('retira la confirmación cuando una revisión manual o con IA omite la evidencia vinculada', () => {
    const reviewed = prepareCvDraftReview(draft, { ...input, confirm_requirement_id: 'r1' }, {}, []);
    expect(cvEditedReview(draft, reviewed).confirmed_requirement_ids).toEqual(['r1']);
    expect(prepareCvDraftReview(draft, { ...input, revision: 2, included_fact_ids: [] }, reviewed, []))
      .not.toHaveProperty('confirmed_requirement_ids');
    expect(cvEditedReview({ ...draft, selectedFacts: [], remainingFacts: draft.selectedFacts }, reviewed))
      .not.toHaveProperty('confirmed_requirement_ids');
  });
});
