import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { writeEcommerceAudit, writeEcommerceRoutingEvent } from '../ecommerce-audit.js';
import { domainChallengeKey } from './ecommerce-domain-challenge.js';
import type { EcommerceDomainState } from './ecommerce-domain.dto.js';
import { EcommerceDomainVerifier } from './ecommerce-domain-verifier.service.js';

interface VerificationJob {
  id: string;
  business_id: string;
  store_id: string;
  hostname: string;
  version: string;
  verification_lease_id: string;
  challenge_digest: string | null;
  challenge_expires_at: Date | null;
}

interface VerificationUpdate {
  complete: boolean;
  lastErrorCode: string | null;
  state?: EcommerceDomainState;
  dnsObserved?: boolean;
  tlsObserved?: boolean;
}

@Injectable()
export class EcommerceDomainVerificationWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EcommerceDomainVerificationWorker.name);
  private timer?: NodeJS.Timeout;
  private task?: Promise<void>;

  constructor(private readonly source: DataSource, private readonly verifier: EcommerceDomainVerifier) {}

  onModuleInit() {
    if (!domainChallengeKey()) return;
    this.timer = setInterval(() => {
      if (this.task) return;
      this.task = this.runNext()
        .catch(() => this.logger.warn('Could not process an Ecommerce domain verification'))
        .finally(() => { this.task = undefined; });
    }, 4_000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.task;
  }

  private claim(): Promise<VerificationJob | undefined> {
    return this.source.transaction(async manager => {
      await manager.query("SET LOCAL statement_timeout = '5s'");
      const [job]: VerificationJob[] = await manager.query(`
        WITH candidate AS (
          SELECT domain.id, domain.business_id, domain.store_id
          FROM ecommerce_store_domains domain
          JOIN ecommerce_stores store ON store.business_id = domain.business_id AND store.id = domain.store_id
          WHERE store.state <> 'retired'
            AND domain.verification_queued_at IS NOT NULL
            AND domain.state IN ('pending_verification', 'verified', 'pending_tls')
            AND (domain.verification_lease_until IS NULL OR domain.verification_lease_until <= clock_timestamp())
          ORDER BY domain.verification_queued_at, domain.id
          LIMIT 1
          FOR UPDATE OF domain SKIP LOCKED
        ), claimed AS (
          UPDATE ecommerce_store_domains domain
          SET verification_lease_id = gen_random_uuid(), verification_lease_until = clock_timestamp() + interval '30 seconds'
          FROM candidate
          WHERE domain.id = candidate.id AND domain.business_id = candidate.business_id AND domain.store_id = candidate.store_id
          RETURNING domain.id, domain.business_id, domain.store_id, domain.hostname, domain.version,
            domain.verification_lease_id, domain.challenge_digest, domain.challenge_expires_at
        )
        SELECT * FROM claimed
      `);
      return job;
    });
  }

  private record(job: VerificationJob, update: VerificationUpdate): Promise<string | undefined> {
    return this.source.transaction(async manager => {
      await manager.query("SET LOCAL statement_timeout = '5s'");
      await manager.query("SET LOCAL lock_timeout = '2s'");
      await manager.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [job.business_id]);
      const [changed]: Array<{ version: string; state: EcommerceDomainState }> = await manager.query(`
        WITH written AS (
          UPDATE ecommerce_store_domains domain
          SET state = COALESCE($6, domain.state),
            verified_at = CASE WHEN $8 THEN clock_timestamp()
              WHEN $6 = 'pending_verification' THEN NULL ELSE domain.verified_at END,
            tls_checked_at = CASE WHEN $9 THEN clock_timestamp() ELSE domain.tls_checked_at END,
            last_error_code = $7,
            verification_queued_at = CASE WHEN $10 THEN NULL ELSE domain.verification_queued_at END,
            verification_lease_id = CASE WHEN $10 THEN NULL ELSE domain.verification_lease_id END,
            verification_lease_until = CASE WHEN $10 THEN NULL ELSE domain.verification_lease_until END,
            updated_at = clock_timestamp(),
            version = domain.version + 1
          FROM ecommerce_stores store
          WHERE domain.business_id = $1 AND domain.store_id = $2 AND domain.id = $3
            AND domain.version = $4 AND domain.verification_lease_id = $5
            AND domain.verification_lease_until > clock_timestamp()
            AND domain.state IN ('pending_verification', 'verified', 'pending_tls')
            AND store.id = domain.store_id AND store.business_id = domain.business_id AND store.state <> 'retired'
            AND (NOT ($8 OR $9) OR domain.challenge_expires_at > clock_timestamp())
          RETURNING domain.version, domain.state
        )
        SELECT version, state FROM written
      `, [
        job.business_id, job.store_id, job.id, job.version, job.verification_lease_id,
        update.state ?? null, update.lastErrorCode, update.dnsObserved ?? false,
        update.tlsObserved ?? false, update.complete,
      ]);
      if (!changed) return undefined;
      await writeEcommerceAudit(manager, {
        businessId: job.business_id, storeId: job.store_id, actorId: null,
        action: update.complete ? 'finish_domain_verification' : 'observe_domain_dns',
        resourceType: 'domain', resourceId: job.id, version: changed.version,
        changes: { hostname: job.hostname, state: changed.state, lastErrorCode: update.lastErrorCode },
      });
      if (changed.state === 'active') {
        const [canonical] = await manager.query(
          "SELECT id FROM ecommerce_store_domains WHERE business_id = $1 AND store_id = $2 AND state = 'active' AND is_canonical",
          [job.business_id, job.store_id],
        );
        if (canonical) await writeEcommerceRoutingEvent(manager, {
          businessId: job.business_id, storeId: job.store_id, reason: 'domain_activated', hosts: [job.hostname],
        });
      }
      return changed.version;
    });
  }

  private async runNext() {
    const job = await this.claim();
    if (!job) return;
    const expired: VerificationUpdate = { complete: true, lastErrorCode: 'CHALLENGE_EXPIRED' };

    if (!job.challenge_digest || !job.challenge_expires_at || job.challenge_expires_at.getTime() <= Date.now()) {
      await this.record(job, expired);
      return;
    }
    const dnsError = await this.verifier.checkDns(job.hostname, job.challenge_digest);
    if (dnsError) {
      await this.record(job, {
        complete: true, lastErrorCode: dnsError,
        ...(dnsError === 'DNS_CHALLENGE_NOT_FOUND' && { state: 'pending_verification' }),
      });
      return;
    }

    const hasIngress = this.verifier.hasTlsIngress();
    const dnsVersion = await this.record(job, hasIngress
      ? { state: 'pending_tls', complete: false, lastErrorCode: null, dnsObserved: true }
      : { state: 'verified', complete: true, lastErrorCode: 'TLS_INGRESS_UNAVAILABLE', dnsObserved: true });
    if (!dnsVersion) {
      // Expiration may win during I/O. A revocation or newer lease also makes this update a no-op.
      await this.record(job, expired);
      return;
    }
    if (!hasIngress) return;

    const tlsError = await this.verifier.checkTls(job.hostname);
    const observedJob = { ...job, version: dnsVersion };
    const tlsVersion = await this.record(observedJob, tlsError
      ? { complete: true, lastErrorCode: tlsError }
      : { state: 'active', complete: true, lastErrorCode: null, tlsObserved: true });
    if (!tlsVersion) await this.record(observedJob, expired);
  }
}
