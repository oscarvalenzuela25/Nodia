import { domainToASCII, domainToUnicode } from 'node:url';

export const storefrontHostnamePattern =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeStorefrontHost(value: unknown): string | null {
  // The trusted caller performs IDNA conversion at ingress and sends an A-label.
  if (typeof value !== 'string' || value.length > 254 || !/^[a-zA-Z0-9.-]+$/.test(value)) {
    return null;
  }
  const host = value.replace(/[.]$/, '').toLowerCase();
  if (host.length > 253 || !storefrontHostnamePattern.test(host) || domainToASCII(host) !== host) {
    return null;
  }
  for (const label of host.split('.')) {
    if (!label.startsWith('xn--')) continue;
    const decoded = domainToUnicode(label);
    if (!decoded || decoded === label || domainToASCII(decoded) !== label) return null;
  }
  return host;
}
