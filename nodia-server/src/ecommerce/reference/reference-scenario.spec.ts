import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { UpdateReferenceScenarioDto } from './reference-settings.dto.js';
import {
  advanceReferenceScenario,
  initialReferenceScenario,
  replayReferenceScenario,
  validateReferenceScenarioCommand,
} from './reference-scenario.js';

describe('reference demo scenario', () => {
  it('starts at normal version zero and checks the current version before changing state', () => {
    const command = { kind: 'maintenance', expectedVersion: '0' } as const;
    expect(initialReferenceScenario).toEqual({ kind: 'normal', version: '0' });
    expect(advanceReferenceScenario(initialReferenceScenario.version, command))
      .toEqual({ kind: 'maintenance', version: '1' });
    expect(() => advanceReferenceScenario('1', command))
      .toThrow('business:ecommerce.version_conflict');
  });

  it('recovers the recorded change and rejects a reused key for another kind or version', () => {
    const original = { kind: 'payment_error', version: '9007199254740993' } as const;
    const command = { kind: 'payment_error', expectedVersion: '9007199254740992' } as const;
    expect(advanceReferenceScenario(command.expectedVersion, command)).toEqual(original);
    expect(replayReferenceScenario(original, command)).toEqual(original);
    expect(() => replayReferenceScenario(original, { ...command, kind: 'normal' }))
      .toThrow('business:ecommerce.idempotency_key_reused');
    expect(() => replayReferenceScenario(original, { ...command, expectedVersion: '9007199254740993' }))
      .toThrow('business:ecommerce.idempotency_key_reused');
  });

  it('validates the command without coercing the version or accepting business identifiers', async () => {
    const command = { kind: 'system_error', expectedVersion: '0' } as const;
    const validateBody = (body: object) => validate(plainToInstance(UpdateReferenceScenarioDto, body), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(await validateBody(command)).toEqual([]);
    for (const invalid of [
      { ...command, expectedVersion: 0 },
      { ...command, expectedVersion: '00' },
      { ...command, kind: 'disabled' },
      { ...command, businessId: 'injected' },
    ]) {
      expect(await validateBody(invalid)).not.toEqual([]);
    }
    expect(() => validateReferenceScenarioCommand({ ...command, expectedVersion: '9223372036854775808' }))
      .toThrow('business:ecommerce.invalid_input');
  });
});
