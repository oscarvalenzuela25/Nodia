import { afterEach, describe, expect, it, vi } from 'vitest';
import { domainChallengeDigest } from './ecommerce-domain-challenge.js';
import { EcommerceDomainVerifier } from './ecommerce-domain-verifier.service.js';

const resolver = vi.hoisted(() => ({
  resolveTxt: vi.fn<(name: string) => Promise<string[][]>>(),
  setServers: vi.fn<(servers: string[]) => void>(),
}));

vi.mock('node:dns/promises', () => ({
  Resolver: class {
    resolveTxt = resolver.resolveTxt;
    setServers = resolver.setServers;
    cancel() {}
  },
}));

describe('Ecommerce DNS resolver configuration', () => {
  const hostname = 'shop.ecommerce.test';
  const value = 'nodia-ecommerce=' + 'a'.repeat(64);
  const digest = domainChallengeDigest(value);

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it.each(['', '   '])('uses the system resolver when the override is %j', async (configured) => {
    vi.stubEnv('NODIA_STOREFRONT_DNS_SERVERS', configured);
    resolver.setServers.mockImplementation(() => { throw new Error('Invalid DNS server'); });
    resolver.resolveTxt.mockResolvedValue([[value]]);

    await expect(new EcommerceDomainVerifier().checkDns(hostname, digest)).resolves.toBeNull();
    expect(resolver.setServers).not.toHaveBeenCalled();
    expect(resolver.resolveTxt).toHaveBeenCalledWith('_nodia-storefront.' + hostname);
  });

  it('reports an invalid configured override without querying another resolver', async () => {
    vi.stubEnv('NODIA_STOREFRONT_DNS_SERVERS', 'not-a-dns-address');
    resolver.setServers.mockImplementation(() => { throw new Error('Invalid DNS server'); });

    await expect(new EcommerceDomainVerifier().checkDns(hostname, digest)).resolves.toBe('DNS_UNAVAILABLE');
    expect(resolver.resolveTxt).not.toHaveBeenCalled();
  });
});
