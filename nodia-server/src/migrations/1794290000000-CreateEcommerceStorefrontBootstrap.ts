import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceStorefrontBootstrap1794290000000 implements MigrationInterface {
  name = 'CreateEcommerceStorefrontBootstrap1794290000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ecommerce_stores
        DROP CONSTRAINT ck_ecommerce_stores_state,
        ADD CONSTRAINT ck_ecommerce_stores_state
          CHECK (state IN ('draft', 'active', 'paused', 'retired'));

      CREATE TABLE ecommerce_store_domains (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        hostname varchar(253) NOT NULL,
        state varchar(24) NOT NULL DEFAULT 'pending_verification',
        is_canonical boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT fk_ecommerce_store_domains_store FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_store_domains_hostname CHECK (
          hostname COLLATE "C" ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$'
        ),
        CONSTRAINT ck_ecommerce_store_domains_state CHECK (
          state IN ('pending_verification', 'verified', 'pending_tls', 'active', 'revoked')
        ),
        CONSTRAINT ck_ecommerce_store_domains_canonical CHECK (NOT is_canonical OR state = 'active')
      );

      CREATE INDEX idx_ecommerce_store_domains_scope ON ecommerce_store_domains (business_id, store_id);
      CREATE UNIQUE INDEX uq_ecommerce_store_domains_hostname ON ecommerce_store_domains (hostname)
        WHERE state <> 'revoked';
      CREATE UNIQUE INDEX uq_ecommerce_store_domains_canonical ON ecommerce_store_domains (store_id)
        WHERE is_canonical;

      CREATE TABLE ecommerce_storefront_publications (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        revision bigint NOT NULL,
        projection jsonb NOT NULL,
        published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id, store_id),
        CONSTRAINT fk_ecommerce_storefront_publications_store FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_storefront_publications_revision CHECK (revision > 0),
        CONSTRAINT ck_ecommerce_storefront_publications_projection CHECK (
          jsonb_typeof(projection) = 'object' AND octet_length(projection::text) <= 65536
        )
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_stores, ecommerce_store_domains, ecommerce_storefront_publications
        IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasData: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_stores WHERE state <> 'draft')
        OR EXISTS (SELECT 1 FROM ecommerce_store_domains)
        OR EXISTS (SELECT 1 FROM ecommerce_storefront_publications) AS "hasData"
    `);
    if (state?.hasData !== false) {
      throw new Error('ecommerce:storefront_rollback_would_lose_data');
    }
    await runner.query(`
      DROP TABLE ecommerce_storefront_publications, ecommerce_store_domains;
      ALTER TABLE ecommerce_stores
        DROP CONSTRAINT ck_ecommerce_stores_state,
        ADD CONSTRAINT ck_ecommerce_stores_state CHECK (state = 'draft');
    `);
  }
}
