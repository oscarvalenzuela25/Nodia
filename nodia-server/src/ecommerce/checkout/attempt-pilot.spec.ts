import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  AttemptPilot, openCustomer, openToken, sealCustomer, sealToken, syntheticDestination, validConnection,
} from './attempt-pilot.js';

const scope = { businessId: randomUUID(), storeId: randomUUID() };
const connection = { connectionId: randomUUID(), credentialGeneration: 1, key: randomBytes(32), destination: syntheticDestination };

describe('synthetic payment boundary', () => {
  it('has no default connection and rejects alternate targets and incomplete credentials', () => {
    const pilot = new AttemptPilot();
    expect(pilot.connection(scope)).toBeNull();
    expect(pilot.automatic).toBe(false);
    expect(validConnection(connection)).toBe(true);
    for (const change of [{ key: randomBytes(31) }, { credentialGeneration: 0 }, { connectionId: '' },
      { destination: syntheticDestination + '?next=other' }, { destination: 'https://other.invalid/launch' }]) {
      expect(validConnection({ ...connection, ...change })).toBe(false);
    }
  });

  it('binds encrypted customer to seller and order, separate from launch material and cart cookie', () => {
    const id = randomUUID();
    const data = { contact: { name: 'Comprador de prueba' } };
    const sealed = sealCustomer(connection, scope, id, data);
    expect(openCustomer(connection, scope, id, sealed)).toEqual(data);
    expect(() => openCustomer(connection, scope, randomUUID(), sealed)).toThrow();
    expect(() => openCustomer(connection, { ...scope, storeId: randomUUID() }, id, sealed)).toThrow();
    expect(() => openToken(connection, id, sealed)).toThrow();
    sealed[13] ^= 1;
    expect(() => openCustomer(connection, scope, id, sealed)).toThrow();
  });

  it('rejects a token copied to another attempt, connection or credential generation', () => {
    const id = randomUUID();
    const token = randomBytes(32).toString('hex');
    const sealed = sealToken(connection, id, token);
    expect(openToken(connection, id, sealed)).toBe(token);
    expect(() => openToken(connection, randomUUID(), sealed)).toThrow();
    expect(() => openToken({ ...connection, connectionId: randomUUID() }, id, sealed)).toThrow();
    expect(() => openToken({ ...connection, credentialGeneration: 2 }, id, sealed)).toThrow();
  });
});
