import { ecommerceError } from './ecommerce-errors.js';

export const ecommerceStoreStates = ['draft', 'active', 'paused', 'retired'] as const;
export type EcommerceStoreState = (typeof ecommerceStoreStates)[number];

export const ecommerceStoreTransitions = ['activate', 'pause', 'resume', 'retire'] as const;
export type EcommerceStoreTransition = (typeof ecommerceStoreTransitions)[number];

export const ecommerceStaffCapabilities = ['store:read', 'store:manage', 'catalog:write', 'catalog:publish', 'inventory:read', 'orders:read', 'orders:read_private', 'orders:fulfill', 'orders:cancel', 'payments:read', 'returns:manage', 'inventory:restock', 'refunds:manage', 'refunds:reconcile', 'finance:read', 'settlements:import', 'settlements:resolve', 'finance:export', 'notifications:read', 'notifications:resend', 'fiscal:read', 'fiscal:register', 'privacy:manage'] as const;
export type EcommerceStaffCapability = (typeof ecommerceStaffCapabilities)[number];

export const ecommerceOwnerCapabilities = [...ecommerceStaffCapabilities, 'domain:manage', 'staff:manage', 'content:publish'] as const;
export type EcommerceStoreCapability = (typeof ecommerceOwnerCapabilities)[number];

const transitions: Record<EcommerceStoreTransition, {
  from: EcommerceStoreState[];
  to: EcommerceStoreState;
}> = {
  activate: { from: ['draft'], to: 'active' },
  pause: { from: ['active'], to: 'paused' },
  resume: { from: ['paused'], to: 'active' },
  retire: { from: ['draft', 'paused'], to: 'retired' },
};

export function nextEcommerceStoreState(
  state: EcommerceStoreState,
  action: EcommerceStoreTransition,
): EcommerceStoreState {
  const transition = transitions[action];
  if (!transition.from.includes(state)) {
    throw ecommerceError(409, 'INVALID_STORE_TRANSITION', 'invalid_store_transition');
  }
  return transition.to;
}

export function normalizeEcommerceStaffCapabilities(
  capabilities: readonly EcommerceStaffCapability[],
): EcommerceStaffCapability[] {
  const ordered = ecommerceStaffCapabilities.filter(capability => capabilities.includes(capability));
  if (ordered.length !== capabilities.length || (ordered.length && ordered[0] !== 'store:read')) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_staff_capabilities', {
      capabilities: 'business:ecommerce.invalid_staff_capabilities',
    });
  }
  return ordered;
}
