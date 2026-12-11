import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceCatalogTransfers1794360000000 implements MigrationInterface {
  name = 'CreateEcommerceCatalogTransfers1794360000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_catalog_imports (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        format varchar(24) NOT NULL CHECK (format IN ('nodia_catalog_v1','shopify_products_v1')),
        source_account_key varchar(96) NOT NULL,
        source_object_key varchar(255) UNIQUE,
        source_sha256 char(64) NOT NULL CHECK (source_sha256 ~ '^[0-9a-f]{64}$'),
        source_bytes integer NOT NULL CHECK (source_bytes BETWEEN 1 AND 10485760),
        mapping_version smallint NOT NULL DEFAULT 1 CHECK (mapping_version > 0),
        review_version bigint NOT NULL DEFAULT 1 CHECK (review_version > 0),
        review_digest char(64) CHECK (review_digest ~ '^[0-9a-f]{64}$'),
        status varchar(24) NOT NULL CHECK (status IN (
          'validating','review','applying','completed','blocked_authority','failed','expired'
        )),
        actor_id bigint NOT NULL,
        session_id uuid NOT NULL,
        confirmation_id uuid,
        confirmed_by bigint,
        confirmed_session_id uuid,
        warnings jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(warnings)='array'),
        failure_code varchar(64),
        validation_attempts smallint NOT NULL DEFAULT 0 CHECK (validation_attempts >= 0),
        available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (business_id,store_id,id),
        CHECK (status <> 'applying' OR
          (review_digest IS NOT NULL AND confirmation_id IS NOT NULL
           AND confirmed_by IS NOT NULL AND confirmed_session_id IS NOT NULL)),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_catalog_import_store ON ecommerce_catalog_imports(store_id,created_at DESC,id);
      CREATE INDEX idx_ecommerce_catalog_import_work ON ecommerce_catalog_imports(available_at,id)
        WHERE status IN ('validating','applying');
      CREATE INDEX idx_ecommerce_catalog_import_cleanup ON ecommerce_catalog_imports(expires_at,id)
        WHERE source_object_key IS NOT NULL;

      CREATE TABLE ecommerce_catalog_import_groups (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        import_id uuid NOT NULL,
        group_key varchar(192) COLLATE "C" NOT NULL,
        source_lines integer[] NOT NULL CHECK (cardinality(source_lines) BETWEEN 1 AND 10000),
        proposal jsonb NOT NULL CHECK (jsonb_typeof(proposal)='object'),
        state varchar(24) NOT NULL CHECK (state IN ('valid','error','selected','committed','conflict')),
        listing_id uuid,
        result jsonb CHECK (jsonb_typeof(result)='object'),
        PRIMARY KEY (import_id,group_key),
        FOREIGN KEY (business_id,store_id,import_id)
          REFERENCES ecommerce_catalog_imports(business_id,store_id,id) ON DELETE CASCADE,
        FOREIGN KEY (business_id,store_id,listing_id)
          REFERENCES ecommerce_listings(business_id,store_id,id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_catalog_import_group_state
        ON ecommerce_catalog_import_groups(import_id,state,group_key);

      CREATE TABLE ecommerce_catalog_external_links (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        source_system varchar(24) NOT NULL CHECK (source_system IN ('nodia_catalog_v1','shopify_products_v1')),
        source_account_key varchar(96) NOT NULL,
        record_kind varchar(16) NOT NULL CHECK (record_kind IN ('listing','variant')),
        external_key varchar(192) NOT NULL,
        listing_id uuid NOT NULL,
        variant_id uuid,
        last_import_id uuid NOT NULL,
        PRIMARY KEY (store_id,source_system,source_account_key,record_kind,external_key),
        CHECK ((record_kind='variant')=(variant_id IS NOT NULL)),
        FOREIGN KEY (business_id,store_id,last_import_id)
          REFERENCES ecommerce_catalog_imports(business_id,store_id,id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id,store_id,listing_id)
          REFERENCES ecommerce_listings(business_id,store_id,id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id,store_id,listing_id,variant_id)
          REFERENCES ecommerce_variants(business_id,store_id,listing_id,id) ON DELETE RESTRICT
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_catalog_imports, ecommerce_catalog_import_groups, ecommerce_catalog_external_links
        IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasHistory: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_catalog_imports) AS "hasHistory"
    `);
    if (state?.hasHistory !== false) throw new Error('ecommerce:catalog_transfer_rollback_would_lose_history');
    await runner.query('DROP TABLE ecommerce_catalog_external_links, ecommerce_catalog_import_groups, ecommerce_catalog_imports');
  }
}
