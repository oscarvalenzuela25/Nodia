import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { editEntries } from './cart-catalog.js';
import { cartCookie, commandHash, cookieSecret, csrfToken, openAddress, requireCsrf, sealAddress } from './guest-session.js';
import { expectedVersion } from '../use-case/guest-cart.use-case.js';

function session() {
  return { id: randomUUID(), secret: randomBytes(32).toString('hex'), fresh: false, expiresAt: new Date() };
}

describe('guest context', () => {
  it('does not select ambiguous cookies or accept a CSRF token for another guest', () => {
    const visitor = session();
    const pair = cartCookie + '=' + visitor.secret;
    expect(cookieSecret('x=1; ' + pair + '; y=2')).toBe(visitor.secret);
    expect(cookieSecret(pair + '; ' + pair)).toBeUndefined();
    expect(cookieSecret('other-' + pair)).toBeUndefined();
    expect(cookieSecret(cartCookie + '=short')).toBeUndefined();
    requireCsrf(visitor, csrfToken(visitor));
    for (const token of [undefined, 'short', csrfToken(session()), visitor.secret]) {
      expect(() => requireCsrf(visitor, token)).toThrow();
    }
  });

  it('binds delivery fields to the intent, guest and immutable quote', () => {
    const guest = session();
    const address = { street: 'Vía de prueba', houseNumber: '22' };
    const digest = commandHash(guest, address);
    expect(commandHash(guest, { houseNumber: '22', street: address.street })).toBe(digest);
    expect(commandHash(guest, { ...address, houseNumber: '23' })).not.toBe(digest);
    const sealed = sealAddress(guest, digest, address);
    expect(sealed.equals(sealAddress(guest, digest, address))).toBe(false);
    expect(openAddress(guest, digest, sealed)).toEqual(address);
    expect(() => openAddress(session(), digest, sealed)).toThrow();
    expect(() => openAddress(guest, 'another', sealed)).toThrow();
    sealed[sealed.length - 1] ^= 1;
    expect(() => openAddress(guest, digest, sealed)).toThrow();
  });

  it('requires one strong entity tag with an exact version', () => {
    expect(expectedVersion('"9007199254740993"')).toBe('9007199254740993');
    for (const value of [undefined, '1', '*', 'W/"1"', '"01"', '"1", "2"']) {
      expect(() => expectedVersion(value)).toThrow();
    }
  });

  it('bounds distinct lines and total quantity after an absolute edit', () => {
    const entries = Array.from({ length: 50 }, () => ({ variantId: randomUUID(), quantity: 10 }));
    const variantId = entries[0].variantId;
    expect(editEntries(entries, { variantId, quantity: 9 })).toHaveLength(50);
    expect(editEntries(entries, { variantId, quantity: null })).toHaveLength(49);
    expect(() => editEntries(entries, { variantId, quantity: 11 })).toThrow();
    expect(() => editEntries(entries.map(row => ({ ...row, quantity: 1 })),
      { variantId: randomUUID(), quantity: 1 })).toThrow();
  });
});
