import { ecommerceError } from '../ecommerce-errors.js';

export const privacyKinds = ['access', 'correction', 'restriction', 'deletion', 'pseudonymization'] as const;
export const privacyStates = ['received', 'verified', 'in_review', 'decision_recorded', 'closed'] as const;
export const privacyActions = ['verify', 'review', 'decide', 'close'] as const;
export const privacyDecisions = ['proceed', 'retain', 'decline'] as const;
export const privacyMethods = ['confirmed_channel', 'verified_support_record'] as const;
export const privacyReasons = [
  'identity_attested', 'scope_review', 'scope_confirmed', 'retention_basis', 'outside_scope', 'decision_communicated',
] as const;

export type PrivacyState = typeof privacyStates[number];
export type PrivacyAction = typeof privacyActions[number];
export type PrivacyDecision = typeof privacyDecisions[number];
export type PrivacyMethod = typeof privacyMethods[number];
export type PrivacyReason = typeof privacyReasons[number];

const decisionReasons: Record<PrivacyDecision, PrivacyReason> = {
  proceed: 'scope_confirmed',
  retain: 'retention_basis',
  decline: 'outside_scope',
};

const targetState: Record<PrivacyAction, PrivacyState> = {
  verify: 'verified',
  review: 'in_review',
  decide: 'decision_recorded',
  close: 'closed',
};

export function privacyAction(status: PrivacyState, decision: PrivacyDecision | null): PrivacyAction | null {
  switch (status) {
    case 'received':
      return 'verify';
    case 'verified':
      return 'review';
    case 'in_review':
      return 'decide';
    case 'decision_recorded':
      return decision === 'retain' || decision === 'decline' ? 'close' : null;
    case 'closed':
      return null;
  }
}

export function applyPrivacyTransition(
  current: { state: PrivacyState; decision: PrivacyDecision | null },
  command: { action: PrivacyAction; reason: PrivacyReason; method?: PrivacyMethod; decision?: PrivacyDecision },
) {
  const { action, reason, method, decision } = command;
  if (privacyAction(current.state, current.decision) !== action) {
    throw ecommerceError(409, 'PRIVACY_TRANSITION_BLOCKED', 'privacy_transition_blocked');
  }

  const decisionIsValid = action === 'decide' ? !!decision && decisionReasons[decision] === reason : decision === undefined;
  const methodIsValid = action === 'verify' ? !!method && reason === 'identity_attested' : method === undefined;
  if (!decisionIsValid || !methodIsValid || (action === 'review' && reason !== 'scope_review')
    || (action === 'close' && reason !== 'decision_communicated')) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  }

  return { state: targetState[action], decision: decision ?? current.decision };
}
