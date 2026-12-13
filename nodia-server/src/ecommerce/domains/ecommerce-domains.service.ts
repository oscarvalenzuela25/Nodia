import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { writeEcommerceAudit, writeEcommerceRoutingEvent } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceTransaction } from '../ecommerce-authority.service.js';
import { ecommerceRequestKey, runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertPublicEcommerceStoreAllowed } from '../ecommerce-reference.js';
import {
  assertEcommerceStoreConfigured, assertEcommerceVersion, requireEcommerceStore,
} from '../ecommerce-store-scope.js';
import { EcommerceStoreDomain } from '../entities/ecommerce-store-domain.entity.js';
import { EcommerceStore } from '../entities/ecommerce-store.entity.js';
import {
  domainChallengeDigest, domainChallengeKey, domainChallengeName, domainChallengeValue,
  ecommerceDomainChallengeHours, normalizeDomainHostname,
} from './ecommerce-domain-challenge.js';
import type {
  CreateEcommerceDomainDto, EcommerceDomainDto, ListEcommerceDomainsDto,
  MutateEcommerceDomainDto, MutateEcommerceDomainResponseDto, RevokeEcommerceDomainDto,
} from './ecommerce-domain.dto.js';

import {
  isManagedPagesHostname, managedPagesPilot, verifyManagedPagesProject, type ManagedPagesCredentials,
} from './ecommerce-managed-pages-proof.js';

interface ManagedDomainCommand {
  businessId: string;
  storeId: string;
  requestKey: string;
  hostname?: string;
}

type DomainAction =
  | { action: 'verify' | 'canonical' | 'renew'; dto: MutateEcommerceDomainDto }
  | { action: 'revoke'; dto: RevokeEcommerceDomainDto };

const operations = {
  verify: 'verify_domain',
  canonical: 'set_canonical_domain',
  revoke: 'revoke_domain',
  renew: 'renew_domain_challenge',
} as const;

type DomainUpdate = Partial<Pick<EcommerceStoreDomain,
  | 'state' | 'is_canonical' | 'verification_method' | 'challenge_id' | 'challenge_digest'
  | 'challenge_expires_at' | 'last_error_code' | 'verified_at' | 'tls_checked_at' | 'revoked_at'
  | 'verification_queued_at' | 'verification_lease_id' | 'verification_lease_until'
>>;

const clearVerification = {
  verification_queued_at: null,
  verification_lease_id: null,
  verification_lease_until: null,
};

function requireChallengeKey(): Buffer {
  const key = domainChallengeKey();
  if (!key) throw ecommerceError(503, 'DOMAIN_VERIFICATION_UNAVAILABLE', 'domain_verification_unavailable');
  return key;
}

function challengeValue(key: Buffer, domain: Pick<EcommerceStoreDomain, 'id' | 'business_id' | 'store_id' | 'hostname'>, challengeId: string) {
  return domainChallengeValue(key, {
    businessId: domain.business_id, storeId: domain.store_id, domainId: domain.id, hostname: domain.hostname, challengeId,
  });
}

function createChallenge(domain: Pick<EcommerceStoreDomain, 'id' | 'business_id' | 'store_id' | 'hostname'>) {
  const key = requireChallengeKey();
  const id = randomUUID();
  return {
    verification_method: 'dns_txt' as const,
    challenge_id: id,
    challenge_digest: domainChallengeDigest(challengeValue(key, domain, id)),
    challenge_expires_at: new Date(Date.now() + ecommerceDomainChallengeHours * 60 * 60 * 1_000),
  };
}

function projectDomain(domain: EcommerceStoreDomain, key: Buffer | null = null): EcommerceDomainDto {
  let challenge: EcommerceDomainDto['challenge'] = null;
  if (key && domain.challenge_id && domain.challenge_expires_at && domain.state !== 'active' && domain.state !== 'revoked') {
    const value = challengeValue(key, domain, domain.challenge_id);
    if (domainChallengeDigest(value) === domain.challenge_digest) {
      challenge = {
        type: 'TXT', name: domainChallengeName(domain.hostname), value, expiresAt: domain.challenge_expires_at.toISOString(),
      };
    }
  }
  return {
    id: domain.id, storeId: domain.store_id, businessId: domain.business_id, hostname: domain.hostname,
    state: domain.state, version: domain.version, isCanonical: domain.is_canonical, challenge,
    verifiedAt: domain.verified_at?.toISOString() ?? null,
    tlsCheckedAt: domain.tls_checked_at?.toISOString() ?? null,
    revokedAt: domain.revoked_at?.toISOString() ?? null,
    lastErrorCode: domain.last_error_code,
    verificationPending: domain.verification_queued_at !== null && domain.state !== 'revoked',
  };
}

async function requireDomain(scope: EcommerceTransaction, storeId: string, domainId: string) {
  const domain = await scope.manager.getRepository(EcommerceStoreDomain).findOneBy({
    business_id: scope.businessId, store_id: storeId, id: domainId,
  });
  if (!domain) throw new NotFoundException('business:resource_not_found');
  return domain;
}

async function updateDomain(scope: EcommerceTransaction, domain: EcommerceStoreDomain, changes: DomainUpdate) {
  const outcome = await scope.manager.getRepository(EcommerceStoreDomain).update(
    { business_id: scope.businessId, store_id: domain.store_id, id: domain.id, version: domain.version },
    { ...changes, version: () => 'version + 1', updated_at: () => 'clock_timestamp()' },
  );
  if (outcome.affected !== 1) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
  return requireDomain(scope, domain.store_id, domain.id);
}

function auditDomain(
  scope: EcommerceTransaction,
  action: string,
  domain: EcommerceStoreDomain,
  changes: Record<string, unknown>,
) {
  return writeEcommerceAudit(scope.manager, {
    businessId: scope.businessId, storeId: domain.store_id, actorId: scope.actorId,
    action, resourceType: 'domain', resourceId: domain.id, version: domain.version,
    changes: { hostname: domain.hostname, ...changes },
  });
}

async function activeDomainHosts(scope: EcommerceTransaction, storeId: string) {
  const domains = await scope.manager.getRepository(EcommerceStoreDomain).find({
    select: { hostname: true },
    where: { business_id: scope.businessId, store_id: storeId, state: 'active' },
  });
  return domains.map(domain => domain.hostname);
}

function assertMutableStore(store: EcommerceStore) {
  if (store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
}

function mapDomainConflict(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error && error.code === '23505' &&
      'constraint' in error && error.constraint === 'uq_ecommerce_store_domains_hostname') {
    throw ecommerceError(409, 'DOMAIN_IN_USE', 'domain_in_use', { hostname: 'business:ecommerce.domain_in_use' });
  }
  throw error;
}

function assertCanVerify(domain: EcommerceStoreDomain) {
  if (domain.state === 'active' || domain.state === 'revoked') {
    throw ecommerceError(409, 'DOMAIN_NOT_VERIFIABLE', 'domain_not_verifiable');
  }
}

@Injectable()
export class EcommerceDomainsService {
  constructor(private readonly authority: EcommerceAuthority) {}

  list(actor: ActorReference, businessId: string, storeId: string): Promise<ListEcommerceDomainsDto> {
    return this.authority.read(actor, businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      const domains = await scope.manager.getRepository(EcommerceStoreDomain).find({
        where: { business_id: scope.businessId, store_id: store.id },
        order: { is_canonical: 'DESC', created_at: 'DESC', id: 'ASC' },
      });
      const key = domainChallengeKey();
      return { businessId: scope.businessId, storeId: store.id, items: domains.map(domain => projectDomain(domain, key)) };
    });
  }

  async register(
    actor: ActorReference, storeId: string, requestKey: string, dto: CreateEcommerceDomainDto,
  ): Promise<MutateEcommerceDomainResponseDto> {
    const hostname = normalizeDomainHostname(dto.hostname);
    if (!hostname) throw ecommerceError(400, 'INVALID_DOMAIN', 'invalid_domain', { hostname: 'business:ecommerce.invalid_domain' });
    if (isManagedPagesHostname(hostname)) {
      throw ecommerceError(409, 'DOMAIN_NOT_VERIFIABLE', 'domain_not_verifiable');
    }
    try {
      return await this.authority.write(actor, dto.businessId, async scope => {
        const store = await requireEcommerceStore(scope, storeId);
        assertPublicEcommerceStoreAllowed(scope);
        return runEcommerceCommand(scope, {
          storeId: store.id, operation: 'register_domain', requestKey, command: { hostname },
        }, async () => {
          assertMutableStore(store);
          assertEcommerceStoreConfigured(store);
          const domain = { id: randomUUID(), business_id: scope.businessId, store_id: store.id, hostname };
          await scope.manager.getRepository(EcommerceStoreDomain).insert({ ...domain, ...createChallenge(domain) });
          const created = await requireDomain(scope, store.id, domain.id);
          await auditDomain(scope, 'register_domain', created, { state: created.state });
          return { storeId: store.id, result: { requestKey, domain: projectDomain(created) } };
        });
      });
    } catch (error) {
      return mapDomainConflict(error);
    }
  }

  async bindManagedPagesDomain(
    actor: ActorReference, command: ManagedDomainCommand, credentials: ManagedPagesCredentials,
  ): Promise<MutateEcommerceDomainResponseDto> {
    if (!isUUID(command.businessId) || !isUUID(command.storeId)) {
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
    }
    const businessId = command.businessId.toLowerCase();
    const storeId = command.storeId.toLowerCase();
    const requestKey = ecommerceRequestKey(command.requestKey);
    const hostname = command.hostname ?? managedPagesPilot.hostname;
    // Observe provider ownership before taking any transaction locks.
    const projectId = await verifyManagedPagesProject(credentials, hostname);
    try {
      return await this.authority.writeOperator(actor, businessId, async scope => {
        const store = await requireEcommerceStore(scope, storeId, true);
        assertPublicEcommerceStoreAllowed(scope);
        return runEcommerceCommand(scope, {
          storeId, operation: 'bind_managed_pages_domain', requestKey, command: { hostname, projectId },
        }, async () => {
          assertMutableStore(store);
          assertEcommerceStoreConfigured(store);
          const domains = scope.manager.getRepository(EcommerceStoreDomain);
          const hasCanonical = await domains.existsBy({
            business_id: businessId, store_id: storeId, is_canonical: true,
          });
          const id = randomUUID();
          await domains.insert({
            id, business_id: businessId, store_id: storeId, hostname,
            state: 'active', is_canonical: !hasCanonical,
            verification_method: 'cloudflare_pages', verified_at: () => 'clock_timestamp()',
            tls_checked_at: () => 'clock_timestamp()',
          });
          const domain = await requireDomain(scope, storeId, id);
          await auditDomain(scope, 'bind_managed_pages_domain', domain, {
            verificationMethod: 'cloudflare_pages', projectId, projectName: managedPagesPilot.name,
            state: domain.state, isCanonical: domain.is_canonical,
          });
          await writeEcommerceRoutingEvent(scope.manager, {
            businessId, storeId, reason: 'domain_activated', hosts: [hostname],
          });
          return { storeId, result: { requestKey, domain: projectDomain(domain) } };
        });
      });
    } catch (error) {
      return mapDomainConflict(error);
    }
  }

  mutate(
    actor: ActorReference, storeId: string, domainId: string, requestKey: string, change: DomainAction,
  ): Promise<MutateEcommerceDomainResponseDto> {
    const { action, dto } = change;
    return this.authority.write(actor, dto.businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      const domain = await requireDomain(scope, store.id, domainId);
      const command = { domainId: domain.id, expectedVersion: dto.expectedVersion, ...('reason' in dto && { reason: dto.reason }) };
      return runEcommerceCommand(scope, {
        storeId: store.id, operation: operations[action], requestKey, command,
      }, async () => {
        assertMutableStore(store);
        assertEcommerceVersion(domain.version, dto.expectedVersion);
        let updated: EcommerceStoreDomain;
        switch (change.action) {
          case 'verify': updated = await this.queueVerification(scope, domain); break;
          case 'renew': updated = await this.renewChallenge(scope, domain); break;
          case 'canonical': updated = await this.setCanonical(scope, domain); break;
          case 'revoke': updated = await this.revoke(scope, store, domain, change.dto.reason); break;
        }
        return { storeId: store.id, result: { requestKey, domain: projectDomain(updated) } };
      });
    });
  }

  private async queueVerification(scope: EcommerceTransaction, domain: EcommerceStoreDomain) {
    assertCanVerify(domain);
    requireChallengeKey();
    if (!domain.challenge_expires_at || !domain.challenge_digest) {
      throw ecommerceError(409, 'DOMAIN_CHALLENGE_REQUIRED', 'domain_challenge_required');
    }
    if (domain.challenge_expires_at.getTime() <= Date.now()) {
      throw ecommerceError(409, 'DOMAIN_CHALLENGE_EXPIRED', 'domain_challenge_expired');
    }
    if (domain.verification_queued_at) {
      throw ecommerceError(409, 'DOMAIN_VERIFICATION_PENDING', 'domain_verification_pending');
    }
    const queued = await updateDomain(scope, domain, { verification_queued_at: new Date(), last_error_code: null });
    await auditDomain(scope, 'verify_domain', queued, { state: queued.state, verificationPending: true });
    return queued;
  }

  private async renewChallenge(scope: EcommerceTransaction, domain: EcommerceStoreDomain) {
    assertCanVerify(domain);
    const renewed = await updateDomain(scope, domain, {
      ...createChallenge(domain),
      ...clearVerification,
      state: 'pending_verification', last_error_code: null, verified_at: null, tls_checked_at: null,
    });
    await auditDomain(scope, 'renew_domain_challenge', renewed, { state: renewed.state });
    return renewed;
  }

  private async setCanonical(scope: EcommerceTransaction, domain: EcommerceStoreDomain) {
    if (domain.state !== 'active') throw ecommerceError(409, 'DOMAIN_NOT_ACTIVE', 'domain_not_active');
    if (domain.is_canonical) return domain;

    const previous = await scope.manager.getRepository(EcommerceStoreDomain).findOneBy({
      business_id: scope.businessId, store_id: domain.store_id, is_canonical: true,
    });
    if (previous) {
      const replaced = await updateDomain(scope, previous, { is_canonical: false });
      await auditDomain(scope, 'set_canonical_domain', replaced, { isCanonical: false });
    }
    const selected = await updateDomain(scope, domain, { is_canonical: true });
    await auditDomain(scope, 'set_canonical_domain', selected, { isCanonical: true });
    await writeEcommerceRoutingEvent(scope.manager, {
      businessId: scope.businessId, storeId: domain.store_id, reason: 'canonical_changed',
      hosts: await activeDomainHosts(scope, domain.store_id),
    });
    return selected;
  }

  private async revoke(scope: EcommerceTransaction, store: EcommerceStore, domain: EcommerceStoreDomain, reason: string) {
    if (domain.state === 'revoked') throw ecommerceError(409, 'DOMAIN_ALREADY_REVOKED', 'domain_already_revoked');
    const revoked = await updateDomain(scope, domain, {
      ...clearVerification, state: 'revoked', is_canonical: false, revoked_at: new Date(), last_error_code: null,
    });
    await auditDomain(scope, 'revoke_domain', revoked, { reason, state: revoked.state, isCanonical: false });

    const hosts = [domain.hostname];
    if (domain.is_canonical) {
      const replacement = await scope.manager.getRepository(EcommerceStoreDomain).findOne({
        where: { business_id: scope.businessId, store_id: store.id, state: 'active' },
        order: { created_at: 'ASC', id: 'ASC' },
      });
      if (replacement) {
        const selected = await updateDomain(scope, replacement, { is_canonical: true });
        await auditDomain(scope, 'set_canonical_domain', selected, { isCanonical: true });
      } else if (store.state === 'active') {
        await scope.manager.getRepository(EcommerceStore).update(
          { business_id: scope.businessId, id: store.id, state: 'active' },
          { state: 'paused', version: () => 'version + 1', updated_at: () => 'clock_timestamp()', updated_by: scope.actorId },
        );
        const paused = await requireEcommerceStore(scope, store.id);
        await writeEcommerceAudit(scope.manager, {
          businessId: scope.businessId, storeId: store.id, actorId: scope.actorId,
          action: 'pause_without_canonical_domain', resourceType: 'store', resourceId: store.id, version: paused.version,
          changes: { previousState: 'active', state: 'paused', removedHost: domain.hostname },
        });
      }
      hosts.push(...await activeDomainHosts(scope, store.id));
    }
    await writeEcommerceRoutingEvent(scope.manager, {
      businessId: scope.businessId, storeId: store.id, reason: 'domain_revoked', hosts,
    });
    return revoked;
  }
}
