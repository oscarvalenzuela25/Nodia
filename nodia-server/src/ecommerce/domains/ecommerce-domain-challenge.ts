import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { domainToASCII, domainToUnicode } from 'node:url';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';

const dnsPrefix = '_nodia-storefront.';
const challengePattern = /^nodia-ecommerce=[a-f0-9]{64}$/;
const digestPattern = /^[a-f0-9]{64}$/;

export const ecommerceDomainChallengeHours = 24;

export function normalizeDomainHostname(input: string): string | null {
  const source = input.normalize('NFC').trim().replace(/[.]$/, '');
  if (source.length > 253 || source.endsWith('.') || !/^[\p{L}\p{M}\p{Nd}.-]+$/u.test(source)) return null;
  const host = normalizeStorefrontHost(domainToASCII(source));
  if (!host || host.length + dnsPrefix.length > 253) return null;
  const inputLabels = source.split('.');
  const asciiLabels = host.split('.');
  for (let index = 0; index < inputLabels.length; index += 1) {
    const label = inputLabels[index];
    if (/\P{ASCII}/u.test(label) && domainToUnicode(asciiLabels[index]) !== label.toLowerCase().normalize('NFC')) {
      return null;
    }
  }
  return host;
}

export function domainChallengeKey(): Buffer | null {
  const raw = process.env.NODIA_STOREFRONT_DOMAIN_CHALLENGE_KEY;
  return raw && /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : null;
}

export function domainChallengeName(hostname: string): string {
  return dnsPrefix + hostname;
}

export function domainChallengeValue(
  key: Buffer,
  scope: { businessId: string; storeId: string; domainId: string; hostname: string; challengeId: string },
): string {
  const message = JSON.stringify([
    'nodia-ecommerce-dns-txt-v1', scope.businessId, scope.storeId, scope.domainId, scope.hostname, scope.challengeId,
  ]);
  return 'nodia-ecommerce=' + createHmac('sha256', key).update(message).digest('hex');
}

export function domainChallengeDigest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function matchesDomainChallenge(records: string[][], expectedDigest: string): boolean {
  if (!digestPattern.test(expectedDigest)) return false;
  const expected = Buffer.from(expectedDigest, 'hex');
  return records.some(chunks => {
    const value = chunks.join('');
    return challengePattern.test(value)
      && timingSafeEqual(Buffer.from(domainChallengeDigest(value), 'hex'), expected);
  });
}
