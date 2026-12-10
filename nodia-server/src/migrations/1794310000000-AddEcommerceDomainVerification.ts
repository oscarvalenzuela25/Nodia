import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEcommerceDomainVerification1794310000000 implements MigrationInterface {
  name = 'AddEcommerceDomainVerification1794310000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ecommerce_store_domains
        ADD COLUMN version bigint NOT NULL DEFAULT 1,
        ADD COLUMN verification_method varchar(20),
        ADD COLUMN challenge_id uuid,
        ADD COLUMN challenge_digest char(64),
        ADD COLUMN challenge_expires_at timestamptz,
        ADD COLUMN verified_at timestamptz,
        ADD COLUMN tls_checked_at timestamptz,
        ADD COLUMN revoked_at timestamptz,
        ADD COLUMN last_error_code varchar(64),
        ADD COLUMN verification_queued_at timestamptz,
        ADD COLUMN verification_lease_id uuid,
        ADD COLUMN verification_lease_until timestamptz,
        ADD CONSTRAINT uq_ecommerce_store_domains_id_scope UNIQUE (business_id, store_id, id),
        ADD CONSTRAINT ck_ecommerce_store_domains_version CHECK (version > 0),
        ADD CONSTRAINT ck_ecommerce_store_domains_challenge CHECK (
          (verification_method IS NULL AND challenge_id IS NULL AND challenge_digest IS NULL
              AND challenge_expires_at IS NULL)
          OR (verification_method IS NOT DISTINCT FROM 'dns_txt' AND challenge_id IS NOT NULL
              AND challenge_digest IS NOT NULL AND challenge_digest ~ '^[a-f0-9]{64}$'
              AND challenge_expires_at IS NOT NULL)
        ),
        ADD CONSTRAINT ck_ecommerce_store_domains_lease CHECK (
          (verification_lease_id IS NULL AND verification_lease_until IS NULL)
          OR (verification_lease_id IS NOT NULL AND verification_lease_until IS NOT NULL
              AND verification_queued_at IS NOT NULL)
        );

      CREATE INDEX idx_ecommerce_store_domains_verification_queue
        ON ecommerce_store_domains (verification_queued_at, id)
        WHERE verification_queued_at IS NOT NULL;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE ecommerce_store_domains IN ACCESS EXCLUSIVE MODE');
    const [row]: Array<{ exists: boolean }> = await runner.query(`
      SELECT EXISTS (
        SELECT 1 FROM ecommerce_store_domains
        WHERE version <> 1 OR challenge_id IS NOT NULL OR revoked_at IS NOT NULL
          OR verified_at IS NOT NULL OR tls_checked_at IS NOT NULL
          OR last_error_code IS NOT NULL OR verification_queued_at IS NOT NULL
      )
    `);
    if (row?.exists !== false) throw new Error('ecommerce:domain_verification_rollback_would_lose_data');

    await runner.query(`
      DROP INDEX idx_ecommerce_store_domains_verification_queue;
      ALTER TABLE ecommerce_store_domains
        DROP CONSTRAINT uq_ecommerce_store_domains_id_scope,
        DROP CONSTRAINT ck_ecommerce_store_domains_version,
        DROP CONSTRAINT ck_ecommerce_store_domains_challenge,
        DROP CONSTRAINT ck_ecommerce_store_domains_lease,
        DROP COLUMN version,
        DROP COLUMN verification_method,
        DROP COLUMN challenge_id,
        DROP COLUMN challenge_digest,
        DROP COLUMN challenge_expires_at,
        DROP COLUMN verified_at,
        DROP COLUMN tls_checked_at,
        DROP COLUMN revoked_at,
        DROP COLUMN last_error_code,
        DROP COLUMN verification_queued_at,
        DROP COLUMN verification_lease_id,
        DROP COLUMN verification_lease_until;
    `);
  }
}
