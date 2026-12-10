import { Buffer } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import {
  domainChallengeDigest, domainChallengeName, domainChallengeValue, matchesDomainChallenge, normalizeDomainHostname,
} from './ecommerce-domain-challenge.js';

describe('storefront domain names', () => {
  it.each([
    [' SHOP.Example.COM. ', 'shop.example.com'],
    ['café.example.test', 'xn--caf-dma.example.test'],
    ['XN--CAF-DMA.example.test', 'xn--caf-dma.example.test'],
  ])('accepts %s with a stable ASCII spelling', (input, expected) => {
    expect(normalizeDomainHostname(input)).toBe(expected);
  });

  it.each([
    'foo.example.com..', 'https://shop.example.com', '127.0.0.1', 'shop.example.com:443',
    'user@shop.example.com', 'shop.example.com/path', 'shop..example.com', '*.example.com',
    'www\u3002example.com', 'ｅxample.com', 'xn--.example.com', 'e%78ample.com',
    'a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(60),
  ])('rejects an ambiguous or unusable DNS name %s', (input) => {
    expect(normalizeDomainHostname(input)).toBeNull();
  });
});

describe('DNS TXT challenge', () => {
  const key = Buffer.alloc(32, 7);
  const scope = {
    businessId: '396c0cc6-5d31-4d41-b51f-85a6d68aeaf7',
    storeId: 'fe1d711a-f704-4888-a002-163502731487',
    domainId: '99b331f6-bee2-4385-955f-36fea5352686',
    hostname: 'shop.example.test',
    challengeId: '694a05f7-8e42-4f04-8efa-569e8f5656fd',
  };

  it('accepts chunks of one TXT record and rejects mixed records', () => {
    const value = domainChallengeValue(key, scope);
    const chunks = [value.slice(0, 19), value.slice(19)];
    const digest = domainChallengeDigest(value);
    expect(domainChallengeName(scope.hostname)).toBe('_nodia-storefront.shop.example.test');
    expect(matchesDomainChallenge([['another TXT record'], chunks], digest)).toBe(true);
    expect(matchesDomainChallenge(chunks.map(chunk => [chunk]), digest)).toBe(false);
    expect(matchesDomainChallenge([[value + ' ']], digest)).toBe(false);
  });

  it('rejects proofs for the previous challenge and for a different domain or store', () => {
    const expected = domainChallengeDigest(domainChallengeValue(key, scope));
    for (const change of [
      { challengeId: 'ad8c5ff0-8d2c-4ed1-998c-0fd7869a5aac' },
      { hostname: 'another.example.test' },
      { storeId: 'e9286a9b-e67a-42cf-9f65-4a81ad2e0492' },
    ]) {
      const wrong = domainChallengeValue(key, { ...scope, ...change });
      expect(matchesDomainChallenge([[wrong]], expected)).toBe(false);
    }
  });
});
