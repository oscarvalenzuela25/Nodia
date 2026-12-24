import { describe, expect, it } from 'vitest';
import {
  filterAgenticModels,
  isAgenticModelAllowed,
  refreshAgenticModelMetadata,
  restrictAgenticModelFields,
} from './agentic-model-policy.helper.js';

describe('Agentic catalog policy', () => {
  const approved = { id: 'fixture-model', name: 'Live name' };
  const similarlyNamed = { id: 'fixture-model-high', name: 'Another variant' };

  it('intersects live models by exact identifier, independent of activation', () => {
    const models = [approved, similarlyNamed];
    expect(filterAgenticModels({}, models)).toBe(models);
    expect(filterAgenticModels({ allowed_model_ids: [approved.id], available_models: [] }, models)).toEqual([approved]);
  });

  it.each([
    { label: 'empty', policy: [] },
    { label: 'invalid', policy: 'invalid' },
    { label: 'duplicate', policy: ['fixture-model', 'fixture-model'] },
  ])(
    'keeps a $label restriction closed',
    ({ policy }) => {
      expect(filterAgenticModels({ allowed_model_ids: policy }, [approved])).toEqual([]);
    },
  );

  it('refreshes the latest activated models without activating new offers or forgetting temporarily absent models', () => {
    const allowed = { allowed_model_ids: [approved.id, similarlyNamed.id, 'fixture-temporarily-absent'] };
    const legacy = { id: 'fixture-excluded' };
    const currentlyAbsent = { id: 'fixture-temporarily-absent', name: 'Saved name' };
    const stored = [{ id: approved.id, name: 'Previous name' }, legacy, currentlyAbsent];
    const live = [approved, similarlyNamed, legacy];
    expect(refreshAgenticModelMetadata({ ...allowed, available_models: stored }, live)).toEqual([approved, currentlyAbsent]);
    expect(refreshAgenticModelMetadata({ ...allowed, available_models: [] }, live)).toEqual([]);
  });

  it('retires exact IDs while leaving uncurated discovery open for other models', () => {
    const retired = { id: 'fixture-retired' };
    const fields = {
      retired_model_ids: [retired.id],
      available_models: [retired, approved],
      selected_model: retired.id,
      thinking_levels: { [retired.id]: 'medium', [approved.id]: 'high' },
    };
    const live = [retired, approved, similarlyNamed];
    expect(filterAgenticModels(fields, live)).toEqual([approved, similarlyNamed]);
    expect(refreshAgenticModelMetadata(fields, live)).toEqual([approved, similarlyNamed]);
    expect(isAgenticModelAllowed(fields, retired.id)).toBe(false);
    expect(restrictAgenticModelFields(fields)).toEqual({
      retired_model_ids: [retired.id],
      available_models: [approved],
      thinking_levels: { [approved.id]: 'high' },
    });
    expect(filterAgenticModels({ ...fields, allowed_model_ids: [retired.id] }, live)).toEqual([]);
  });
});
