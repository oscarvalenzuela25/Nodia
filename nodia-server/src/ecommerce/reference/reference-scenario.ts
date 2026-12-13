import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';

export const referenceScenarioKinds = [
  'normal',
  'maintenance',
  'system_error',
  'payment_error',
  'payments_disabled',
] as const;
export type ReferenceScenarioKind = typeof referenceScenarioKinds[number];

export const referenceScenarioVersionPattern = /^(?:0|[1-9][0-9]{0,18})$/u;
const maxVersion = 9223372036854775807n;

export interface ReferenceScenario {
  kind: ReferenceScenarioKind;
  version: string;
}

export interface ReferenceScenarioCommand {
  kind: ReferenceScenarioKind;
  expectedVersion: string;
}

export const initialReferenceScenario: Readonly<ReferenceScenario> = Object.freeze({
  kind: 'normal',
  version: '0',
});

export function validateReferenceScenarioCommand(command: ReferenceScenarioCommand): void {
  if (!referenceScenarioKinds.includes(command.kind) ||
      typeof command.expectedVersion !== 'string' ||
      !referenceScenarioVersionPattern.test(command.expectedVersion) ||
      BigInt(command.expectedVersion) > maxVersion) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  }
}

export function replayReferenceScenario(
  recorded: ReferenceScenario, command: ReferenceScenarioCommand,
): ReferenceScenario {
  const expectedVersion = String(BigInt(recorded.version) - 1n);
  if (recorded.kind !== command.kind || expectedVersion !== command.expectedVersion) {
    throw ecommerceError(409, 'IDEMPOTENCY_KEY_REUSED', 'idempotency_key_reused');
  }
  return recorded;
}

export function advanceReferenceScenario(
  version: string, command: ReferenceScenarioCommand,
): ReferenceScenario {
  assertEcommerceVersion(version, command.expectedVersion);
  const currentVersion = BigInt(version);
  if (currentVersion === maxVersion) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
  return { kind: command.kind, version: String(currentVersion + 1n) };
}
