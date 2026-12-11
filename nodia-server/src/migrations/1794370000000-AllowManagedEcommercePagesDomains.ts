import type { MigrationInterface, QueryRunner } from 'typeorm';

const missingChallenge = "challenge_id IS NULL AND challenge_digest IS NULL AND challenge_expires_at IS NULL";
const legacyProof = '(verification_method IS NULL AND ' + missingChallenge + ')'
  + " OR (verification_method IS NOT DISTINCT FROM 'dns_txt' AND challenge_id IS NOT NULL"
  + " AND challenge_digest IS NOT NULL AND challenge_digest ~ '^[a-f0-9]{64}$' AND challenge_expires_at IS NOT NULL)";

export class AllowManagedEcommercePagesDomains1794370000000 implements MigrationInterface {
  name = 'AllowManagedEcommercePagesDomains1794370000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      'ALTER TABLE ecommerce_store_domains DROP CONSTRAINT ck_ecommerce_store_domains_challenge,'
        + ' ADD CONSTRAINT ck_ecommerce_store_domains_challenge CHECK (' + legacyProof
        + " OR (verification_method IS NOT DISTINCT FROM 'cloudflare_pages' AND " + missingChallenge
        + " AND state IN ('active','revoked') AND verified_at IS NOT NULL AND tls_checked_at IS NOT NULL))",
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE ecommerce_store_domains IN ACCESS EXCLUSIVE MODE');
    const [row]: Array<{ exists: boolean }> = await runner.query(
      "SELECT EXISTS (SELECT 1 FROM ecommerce_store_domains WHERE verification_method='cloudflare_pages')",
    );
    if (row?.exists !== false) throw new Error('ecommerce:managed_pages_rollback_would_lose_proof');
    await runner.query(
      'ALTER TABLE ecommerce_store_domains DROP CONSTRAINT ck_ecommerce_store_domains_challenge,'
        + ' ADD CONSTRAINT ck_ecommerce_store_domains_challenge CHECK (' + legacyProof + ')',
    );
  }
}
