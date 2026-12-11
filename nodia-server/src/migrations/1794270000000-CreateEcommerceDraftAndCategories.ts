import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceDraftAndCategories1794270000000 implements MigrationInterface {
  name = 'CreateEcommerceDraftAndCategories1794270000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ecommerce_stores
        ADD COLUMN state varchar(10) NOT NULL DEFAULT 'draft',
        ADD COLUMN version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
        ADD COLUMN default_locale varchar(16),
        ADD COLUMN base_currency char(3),
        ADD COLUMN time_zone varchar(64),
        ADD COLUMN template_key varchar(40),
        ADD COLUMN template_version integer CHECK (template_version > 0),
        ADD COLUMN created_by bigint,
        ADD COLUMN updated_by bigint,
        ADD CONSTRAINT ck_ecommerce_stores_state CHECK (state = 'draft'),
        ADD CONSTRAINT ck_ecommerce_stores_metadata CHECK (
          num_nonnulls(default_locale,base_currency,time_zone,template_key,template_version) IN (0,5)
          AND (base_currency IS NULL OR base_currency ~ '^[A-Z]{3}$')
        );

      CREATE TABLE ecommerce_store_content_revisions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
        template_key varchar(40) NOT NULL,
        template_version integer NOT NULL CHECK (template_version > 0),
        sections jsonb NOT NULL CHECK (jsonb_typeof(sections) = 'object'),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_by bigint NOT NULL,
        CONSTRAINT uq_ecommerce_store_content_draft UNIQUE (business_id,store_id),
        CONSTRAINT fk_ecommerce_store_content_store FOREIGN KEY (business_id,store_id)
          REFERENCES ecommerce_stores (business_id,id) ON DELETE RESTRICT
      );

      CREATE TABLE ecommerce_categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        name varchar(120) NOT NULL CHECK (name ~ '[^[:space:]]'),
        slug varchar(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        is_active boolean NOT NULL DEFAULT true,
        version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
        status_reason varchar(250),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        created_by bigint NOT NULL,
        updated_by bigint NOT NULL,
        CONSTRAINT uq_ecommerce_categories_scope UNIQUE (business_id,store_id,id),
        CONSTRAINT uq_ecommerce_categories_slug UNIQUE (business_id,store_id,slug),
        CONSTRAINT fk_ecommerce_categories_store FOREIGN KEY (business_id,store_id)
          REFERENCES ecommerce_stores (business_id,id) ON DELETE RESTRICT
      );

      CREATE INDEX idx_ecommerce_categories_activity
        ON ecommerce_categories (business_id,store_id,is_active,id);

      CREATE TABLE ecommerce_admin_receipts (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        actor_id bigint NOT NULL,
        operation varchar(64) NOT NULL,
        request_key uuid NOT NULL,
        command_digest char(64) NOT NULL CHECK (command_digest ~ '^[0-9a-f]{64}$'),
        result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id,actor_id,operation,request_key),
        CONSTRAINT fk_ecommerce_receipts_store FOREIGN KEY (business_id,store_id)
          REFERENCES ecommerce_stores (business_id,id) ON DELETE RESTRICT
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_stores, ecommerce_store_content_revisions,
        ecommerce_categories, ecommerce_admin_receipts IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasData: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_stores WHERE default_locale IS NOT NULL)
        OR EXISTS (SELECT 1 FROM ecommerce_store_content_revisions)
        OR EXISTS (SELECT 1 FROM ecommerce_categories)
        OR EXISTS (SELECT 1 FROM ecommerce_admin_receipts) AS "hasData"
    `);
    if (state?.hasData !== false) throw new Error('ecommerce:draft_rollback_would_lose_data');
    await runner.query(`
      DROP TABLE ecommerce_admin_receipts, ecommerce_categories, ecommerce_store_content_revisions;
      ALTER TABLE ecommerce_stores
        DROP CONSTRAINT ck_ecommerce_stores_metadata,
        DROP CONSTRAINT ck_ecommerce_stores_state,
        DROP COLUMN state,
        DROP COLUMN version,
        DROP COLUMN default_locale,
        DROP COLUMN base_currency,
        DROP COLUMN time_zone,
        DROP COLUMN template_key,
        DROP COLUMN template_version,
        DROP COLUMN created_by,
        DROP COLUMN updated_by;
    `);
  }
}
