import { describe, expect, it } from 'vitest';
import { applyPrivacyTransition, privacyAction } from './privacy-policy.js';

describe('privacy request transitions', () => {
  it('requires attestation, review and a supported decision', () => {
    expect(() => applyPrivacyTransition({ state: 'received', decision: null },
      { action: 'verify', reason: 'identity_attested' })).toThrow();
    expect(() => applyPrivacyTransition({ state: 'received', decision: null },
      { action: 'decide', reason: 'outside_scope', decision: 'decline' })).toThrow();
    expect(applyPrivacyTransition({ state: 'received', decision: null },
      { action: 'verify', reason: 'identity_attested', method: 'confirmed_channel' })).toEqual({
      state: 'verified', decision: null,
    });
    expect(applyPrivacyTransition({ state: 'verified', decision: null },
      { action: 'review', reason: 'scope_review' })).toEqual({ state: 'in_review', decision: null });
    expect(() => applyPrivacyTransition({ state: 'in_review', decision: null },
      { action: 'decide', reason: 'retention_basis', decision: 'proceed' })).toThrow();
  });

  it('makes a decision requiring execution distinct from a closed case', () => {
    expect(applyPrivacyTransition({ state: 'in_review', decision: null },
      { action: 'decide', reason: 'scope_confirmed', decision: 'proceed' })).toEqual({
      state: 'decision_recorded', decision: 'proceed',
    });
    expect(privacyAction('decision_recorded', 'proceed')).toBeNull();
    expect(() => applyPrivacyTransition({ state: 'decision_recorded', decision: 'proceed' },
      { action: 'close', reason: 'decision_communicated' })).toThrow();
    expect(applyPrivacyTransition({ state: 'decision_recorded', decision: 'retain' },
      { action: 'close', reason: 'decision_communicated' })).toEqual({ state: 'closed', decision: 'retain' });
  });
});
