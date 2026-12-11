import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceCatalogDrafts1794320000000 implements MigrationInterface {
  name = 'CreateEcommerceCatalogDrafts1794320000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ecommerce_store_grants
        DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability
          CHECK (capability IN ('store:read', 'store:manage', 'catalog:write'));

      ALTER TABLE ecommerce_store_audit
        DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource
          CHECK (resource_type IN ('store', 'domain', 'staff', 'listing'));

      CREATE TABLE ecommerce_listings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        slug varchar(96) NOT NULL,
        title varchar(160) NOT NULL,
        summary varchar(360),
        description_markdown text,
        seo_title varchar(70),
        seo_description varchar(160),
        version bigint NOT NULL DEFAULT 1,
        archived_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_listings_scope UNIQUE (business_id, store_id, id),
        CONSTRAINT uq_ecommerce_listings_slug UNIQUE (store_id, slug),
        CONSTRAINT fk_ecommerce_listings_store FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_listings_slug CHECK (slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        CONSTRAINT ck_ecommerce_listings_title CHECK (title ~ '[^[:space:]]'),
        CONSTRAINT ck_ecommerce_listings_description CHECK (
          char_length(description_markdown) <= 12000 AND octet_length(description_markdown) <= 48000
        ),
        CONSTRAINT ck_ecommerce_listings_version CHECK (version > 0)
      );

      CREATE TABLE ecommerce_listing_options (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        name varchar(120) NOT NULL,
        normalized_name varchar(240) NOT NULL,
        position smallint NOT NULL,
        archived_at timestamptz,
        CONSTRAINT uq_ecommerce_listing_options_scope UNIQUE (business_id, store_id, listing_id, id),
        CONSTRAINT fk_ecommerce_listing_options_listing FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_listing_options_names CHECK (
          name ~ '[^[:space:]]' AND normalized_name ~ '[^[:space:]]'
        ),
        CONSTRAINT ck_ecommerce_listing_options_position CHECK (position > 0)
      );

      CREATE UNIQUE INDEX uq_ecommerce_listing_options_name
        ON ecommerce_listing_options (listing_id, normalized_name) WHERE archived_at IS NULL;
      CREATE UNIQUE INDEX uq_ecommerce_listing_options_position
        ON ecommerce_listing_options (listing_id, position) WHERE archived_at IS NULL;

      CREATE TABLE ecommerce_option_values (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        option_id uuid NOT NULL,
        label varchar(120) NOT NULL,
        normalized_value varchar(240) NOT NULL,
        position smallint NOT NULL,
        archived_at timestamptz,
        CONSTRAINT uq_ecommerce_option_values_scope UNIQUE (business_id, store_id, listing_id, option_id, id),
        CONSTRAINT fk_ecommerce_option_values_option FOREIGN KEY (business_id, store_id, listing_id, option_id)
          REFERENCES ecommerce_listing_options (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_option_values_labels CHECK (
          label ~ '[^[:space:]]' AND normalized_value ~ '[^[:space:]]'
        ),
        CONSTRAINT ck_ecommerce_option_values_position CHECK (position > 0)
      );

      CREATE UNIQUE INDEX uq_ecommerce_option_values_label
        ON ecommerce_option_values (option_id, normalized_value) WHERE archived_at IS NULL;
      CREATE UNIQUE INDEX uq_ecommerce_option_values_position
        ON ecommerce_option_values (option_id, position) WHERE archived_at IS NULL;

      CREATE TABLE ecommerce_variants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        product_id bigint NOT NULL,
        combination_key char(64) NOT NULL,
        position smallint NOT NULL,
        is_active boolean NOT NULL DEFAULT true,
        weight_grams integer,
        length_mm integer,
        width_mm integer,
        height_mm integer,
        archived_at timestamptz,
        CONSTRAINT uq_ecommerce_variants_scope UNIQUE (business_id, store_id, listing_id, id),
        CONSTRAINT fk_ecommerce_variants_listing FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_variants_product FOREIGN KEY (business_id, product_id)
          REFERENCES products (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_variants_combination CHECK (combination_key COLLATE "C" ~ '^[0-9a-f]{64}$'),
        CONSTRAINT ck_ecommerce_variants_position CHECK (position > 0),
        CONSTRAINT ck_ecommerce_variants_archive CHECK (archived_at IS NULL OR NOT is_active),
        CONSTRAINT ck_ecommerce_variants_weight CHECK (weight_grams > 0),
        CONSTRAINT ck_ecommerce_variants_dimensions CHECK (
          num_nonnulls(length_mm, width_mm, height_mm) IN (0, 3)
          AND length_mm > 0 AND width_mm > 0 AND height_mm > 0
        )
      );

      CREATE UNIQUE INDEX uq_ecommerce_variants_combination
        ON ecommerce_variants (listing_id, combination_key) WHERE is_active;
      CREATE UNIQUE INDEX uq_ecommerce_variants_product
        ON ecommerce_variants (store_id, product_id) WHERE is_active;
      CREATE INDEX idx_ecommerce_variants_product ON ecommerce_variants (business_id, product_id);
      CREATE INDEX idx_ecommerce_variants_order ON ecommerce_variants (store_id, listing_id, position, id);

      CREATE TABLE ecommerce_variant_values (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        variant_id uuid NOT NULL,
        option_id uuid NOT NULL,
        option_value_id uuid NOT NULL,
        PRIMARY KEY (variant_id, option_id),
        CONSTRAINT fk_ecommerce_variant_values_variant FOREIGN KEY (business_id, store_id, listing_id, variant_id)
          REFERENCES ecommerce_variants (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_variant_values_value
          FOREIGN KEY (business_id, store_id, listing_id, option_id, option_value_id)
          REFERENCES ecommerce_option_values (business_id, store_id, listing_id, option_id, id) ON DELETE RESTRICT
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_listings, ecommerce_listing_options, ecommerce_option_values,
        ecommerce_variants, ecommerce_variant_values, ecommerce_store_grants, ecommerce_store_audit
        IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasData: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_listings)
        OR EXISTS (SELECT 1 FROM ecommerce_store_grants WHERE capability = 'catalog:write')
        OR EXISTS (SELECT 1 FROM ecommerce_store_audit WHERE resource_type = 'listing') AS "hasData"
    `);
    if (state?.hasData !== false) throw new Error('ecommerce:catalog_rollback_would_lose_data');
    await runner.query(`
      DROP TABLE ecommerce_variant_values, ecommerce_variants, ecommerce_option_values,
        ecommerce_listing_options, ecommerce_listings;

      ALTER TABLE ecommerce_store_audit
        DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource
          CHECK (resource_type IN ('store', 'domain', 'staff'));

      ALTER TABLE ecommerce_store_grants
        DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability
          CHECK (capability IN ('store:read', 'store:manage'));
    `);
  }
}
