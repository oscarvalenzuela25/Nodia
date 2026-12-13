import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { contactEmailDigest, contactEmailKey, sealCustomer, syntheticDestination } from '../checkout/attempt-pilot.js';
import { readCustomer, storedEmailDigest } from './order-privacy.js';

const scope = { businessId: randomUUID(), storeId: randomUUID() };
const connection = { connectionId: randomUUID(), credentialGeneration: 1, key: randomBytes(32), destination: syntheticDestination };
const orderId = randomUUID();
const contact = { name: 'Synthetic', email: 'Contact@example.test' };
const address = { countryCode: 'CL', regionCode: 'R1', communeCode: 'C1', street: 'Prueba', houseNumber: '1' };
const row = {
  orderId, kind: 'shipping' as const, connectionId: connection.connectionId, generation: 1,
  sealed: sealCustomer(connection, scope, orderId, { contact: { ...contact, extra: 'not public' }, address }),
};

describe('order PII in the synthetic lane', () => {
  it('keys exact email lookup by store, generation and purpose, preserving local-part case', () => {
    const digest = storedEmailDigest(connection, scope, { contact });
    expect(digest).toEqual(contactEmailDigest(connection, scope, ' Contact@EXAMPLE.TEST '));
    expect(digest).not.toEqual(contactEmailDigest(connection, scope, 'contact@example.test'));
    expect(digest).not.toEqual(contactEmailDigest(connection, { ...scope, storeId: randomUUID() }, contact.email));
    expect(digest).not.toEqual(contactEmailKey(connection, scope));
    expect(contactEmailKey(connection, scope)).not.toEqual(contactEmailKey({ ...connection, credentialGeneration: 2 }, scope));
    expect(() => storedEmailDigest(connection, scope, {})).toThrow('checkout:invalid_customer');
  });
  it('only returns explicit contact and delivery fields for a matching order and credential', () => {
    expect(readCustomer(connection, scope, row)).toEqual({ contact, address });
    expect(readCustomer(connection, scope, { ...row, kind: 'pickup' })).toEqual({ contact });
    expect(readCustomer(null, scope, row)).toBeUndefined();
    expect(readCustomer(connection, scope, { ...row, orderId: randomUUID() })).toBeUndefined();
    expect(readCustomer(connection, { ...scope, businessId: randomUUID() }, row)).toBeUndefined();
    expect(readCustomer(connection, scope, { ...row, generation: 2 })).toBeUndefined();
    expect(readCustomer({ ...connection, key: randomBytes(32) }, scope, row)).toBeUndefined();
    const sealed = sealCustomer(connection, scope, orderId, { contact, address: { ...address, street: '' } });
    expect(readCustomer(connection, scope, { ...row, sealed })).toBeUndefined();
  });
});
