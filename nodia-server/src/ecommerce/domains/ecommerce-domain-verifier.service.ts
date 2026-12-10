import { Injectable } from '@nestjs/common';
import { Resolver } from 'node:dns/promises';
import { request } from 'node:https';
import { checkServerIdentity } from 'node:tls';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';
import { domainChallengeName, matchesDomainChallenge } from './ecommerce-domain-challenge.js';

type DnsCheck = 'DNS_CHALLENGE_NOT_FOUND' | 'DNS_UNAVAILABLE' | null;
type TlsCheck =
  | 'TLS_INGRESS_UNAVAILABLE'
  | 'TLS_CERTIFICATE_INVALID'
  | 'TLS_ENDPOINT_MISMATCH'
  | 'TLS_UNAVAILABLE'
  | null;

const networkDeadlineMs = 4_000;
const markerPath = '/.well-known/nodia-ecommerce';
const markerLengthLimit = 512;

function ingressOrigin(): URL | null {
  const value = process.env.NODIA_STOREFRONT_TLS_INGRESS;
  if (!value || !/^https:\/\/[^/\s?#@\\]+\/?$/.test(value)) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function hasErrorCode(error: unknown, codes: string[]): boolean {
  return error !== null && typeof error === 'object' && 'code' in error
    && typeof error.code === 'string' && codes.includes(error.code);
}

function certificateRejected(error: unknown): boolean {
  return hasErrorCode(error, [
    'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'CERT_UNTRUSTED', 'CERT_REVOKED', 'DEPTH_ZERO_SELF_SIGNED_CERT',
    'ERR_TLS_CERT_ALTNAME_INVALID', 'SELF_SIGNED_CERT_IN_CHAIN', 'UNABLE_TO_GET_ISSUER_CERT',
    'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  ]);
}

@Injectable()
export class EcommerceDomainVerifier {
  hasTlsIngress(): boolean {
    return ingressOrigin() !== null;
  }

  async checkDns(hostname: string, expectedDigest: string): Promise<DnsCheck> {
    if (normalizeStorefrontHost(hostname) !== hostname) return 'DNS_UNAVAILABLE';
    const resolver = new Resolver({ timeout: 2_000, tries: 1 });
    const deadline = setTimeout(() => resolver.cancel(), networkDeadlineMs);
    try {
      const configured = process.env.NODIA_STOREFRONT_DNS_SERVERS?.trim();
      if (configured) resolver.setServers(configured.split(',').map(server => server.trim()));
      const answers = await resolver.resolveTxt(domainChallengeName(hostname));
      return matchesDomainChallenge(answers, expectedDigest) ? null : 'DNS_CHALLENGE_NOT_FOUND';
    } catch (error) {
      return hasErrorCode(error, ['ENODATA', 'ENOTFOUND']) ? 'DNS_CHALLENGE_NOT_FOUND' : 'DNS_UNAVAILABLE';
    } finally {
      clearTimeout(deadline);
    }
  }

  checkTls(hostname: string): Promise<TlsCheck> {
    const origin = ingressOrigin();
    if (!origin) return Promise.resolve('TLS_INGRESS_UNAVAILABLE');
    if (normalizeStorefrontHost(hostname) !== hostname) return Promise.resolve('TLS_ENDPOINT_MISMATCH');

    return new Promise(resolve => {
      // Resolve and connect to the operator's ingress. Only the vhost and SNI use the candidate name.
      const probe = request({
        protocol: 'https:',
        hostname: origin.hostname.replace(/^\[|\]$/g, ''),
        port: origin.port,
        method: 'GET',
        path: markerPath,
        headers: { Host: hostname, Accept: 'text/plain' },
        servername: hostname,
        rejectUnauthorized: true,
        checkServerIdentity: (_servername, cert) => checkServerIdentity(hostname, cert),
        agent: false,
        maxHeaderSize: 4_096,
        signal: AbortSignal.timeout(networkDeadlineMs),
      }, response => {
        if (response.statusCode !== 200) {
          resolve('TLS_ENDPOINT_MISMATCH');
          response.destroy();
          return;
        }
        response.on('error', () => resolve('TLS_UNAVAILABLE'));
        response.on('aborted', () => resolve('TLS_UNAVAILABLE'));
        const chunks: Buffer[] = [];
        let length = 0;
        response.on('data', (chunk: Buffer) => {
          length += chunk.length;
          if (length > markerLengthLimit) {
            resolve('TLS_ENDPOINT_MISMATCH');
            response.destroy();
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => {
          const observed = Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
          resolve(observed === 'nodia-ecommerce ' + hostname ? null : 'TLS_ENDPOINT_MISMATCH');
        });
      });
      probe.on('error', error => resolve(certificateRejected(error) ? 'TLS_CERTIFICATE_INVALID' : 'TLS_UNAVAILABLE'));
      probe.end();
    });
  }
}
