import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceCatalogOrganization1794400000000 implements MigrationInterface {
  name = 'CreateEcommerceCatalogOrganization1794400000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ecommerce_store_audit DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource
          CHECK (resource_type IN ('store', 'domain', 'staff', 'listing', 'collection'));

      CREATE TABLE ecommerce_collections (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        slug varchar(96) NOT NULL CHECK (slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        title varchar(160) NOT NULL CHECK (title ~ '[^[:space:]]'),
        description varchar(4000),
        version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
        published_version bigint CHECK (published_version > 0 AND published_version <= version),
        archived_at timestamptz CHECK (archived_at IS NULL OR published_version IS NULL),
        UNIQUE (business_id, store_id, id),
        CONSTRAINT uq_ecommerce_collections_draft_slug UNIQUE (store_id, slug),
        FOREIGN KEY (business_id, store_id) REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_collections_store ON ecommerce_collections (store_id, id);

      CREATE TABLE ecommerce_collection_members (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        collection_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        position smallint NOT NULL CHECK (position BETWEEN 1 AND 200),
        PRIMARY KEY (collection_id, listing_id),
        UNIQUE (collection_id, position),
        FOREIGN KEY (business_id, store_id, collection_id)
          REFERENCES ecommerce_collections (business_id, store_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_collection_members_listing
        ON ecommerce_collection_members (store_id, listing_id, collection_id);

      CREATE TABLE ecommerce_collection_revisions (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        collection_id uuid NOT NULL,
        version bigint NOT NULL CHECK (version > 0),
        slug varchar(96) NOT NULL,
        title varchar(160) NOT NULL,
        description varchar(4000),
        published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id, store_id, collection_id, version),
        FOREIGN KEY (business_id, store_id, collection_id)
          REFERENCES ecommerce_collections (business_id, store_id, id) ON DELETE RESTRICT
      );
      ALTER TABLE ecommerce_collections ADD FOREIGN KEY (business_id, store_id, id, published_version)
        REFERENCES ecommerce_collection_revisions (business_id, store_id, collection_id, version) ON DELETE RESTRICT;

      CREATE TABLE ecommerce_collection_revision_members (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        collection_id uuid NOT NULL,
        version bigint NOT NULL,
        listing_id uuid NOT NULL,
        position smallint NOT NULL CHECK (position BETWEEN 1 AND 200),
        PRIMARY KEY (collection_id, version, listing_id),
        UNIQUE (collection_id, version, position),
        FOREIGN KEY (business_id, store_id, collection_id, version)
          REFERENCES ecommerce_collection_revisions (business_id, store_id, collection_id, version) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_collection_revision_members_listing
        ON ecommerce_collection_revision_members (store_id, listing_id, collection_id, version);

      CREATE TABLE ecommerce_public_collection_aliases (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        collection_id uuid NOT NULL,
        slug varchar(96) NOT NULL CHECK (slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        PRIMARY KEY (store_id, slug),
        FOREIGN KEY (business_id, store_id, collection_id)
          REFERENCES ecommerce_collections (business_id, store_id, id) ON DELETE RESTRICT
      );
      CREATE VIEW ecommerce_public_collections AS
        SELECT revision.business_id, revision.store_id, revision.collection_id, revision.slug, revision.title,
          revision.description
        FROM ecommerce_collections collection
        JOIN ecommerce_collection_revisions revision ON revision.business_id=collection.business_id
          AND revision.store_id=collection.store_id AND revision.collection_id=collection.id
          AND revision.version=collection.published_version
        WHERE collection.archived_at IS NULL;
      CREATE VIEW ecommerce_public_collection_members AS
        SELECT member.business_id, member.store_id, member.collection_id, member.listing_id, member.position
        FROM ecommerce_collections collection
        JOIN ecommerce_collection_revision_members member ON member.business_id=collection.business_id
          AND member.store_id=collection.store_id AND member.collection_id=collection.id
          AND member.version=collection.published_version
        WHERE collection.archived_at IS NULL;

      CREATE TABLE ecommerce_attribute_state (
        business_id uuid NOT NULL,
        store_id uuid PRIMARY KEY,
        draft_version bigint NOT NULL CHECK (draft_version > 0),
        published_version bigint CHECK (published_version > 0 AND published_version <= draft_version),
        FOREIGN KEY (business_id, store_id) REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT
      );
      CREATE TABLE ecommerce_attribute_definitions (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        id uuid NOT NULL,
        key varchar(64) NOT NULL CHECK (key COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        label varchar(120) NOT NULL CHECK (label ~ '[^[:space:]]'),
        kind varchar(8) NOT NULL CHECK (kind IN ('term', 'quantity')),
        scope varchar(8) NOT NULL CHECK (scope IN ('listing', 'variant')),
        position smallint NOT NULL CHECK (position BETWEEN 1 AND 24),
        is_visible boolean NOT NULL,
        is_filterable boolean NOT NULL CHECK (NOT is_filterable OR is_visible),
        PRIMARY KEY (business_id, store_id, id),
        CONSTRAINT uq_ecommerce_attribute_key UNIQUE (store_id, key) DEFERRABLE INITIALLY DEFERRED,
        FOREIGN KEY (business_id, store_id) REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT
      );
      CREATE TABLE ecommerce_attribute_terms (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        id uuid NOT NULL,
        key varchar(64) NOT NULL CHECK (key COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        label varchar(120) NOT NULL CHECK (label ~ '[^[:space:]]'),
        position smallint NOT NULL CHECK (position BETWEEN 1 AND 64),
        PRIMARY KEY (business_id, store_id, definition_id, id),
        CONSTRAINT uq_ecommerce_attribute_term_key UNIQUE (store_id, definition_id, key) DEFERRABLE INITIALLY DEFERRED,
        FOREIGN KEY (business_id, store_id, definition_id)
          REFERENCES ecommerce_attribute_definitions (business_id, store_id, id) ON DELETE CASCADE
      );
      CREATE TABLE ecommerce_attribute_values (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        variant_id uuid,
        term_id uuid,
        amount varchar(14),
        unit varchar(2),
        quantity_key varchar(64),
        quantity_label varchar(80),
        UNIQUE NULLS NOT DISTINCT (store_id, listing_id, definition_id, variant_id),
        FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, listing_id, variant_id)
          REFERENCES ecommerce_variants (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, definition_id)
          REFERENCES ecommerce_attribute_definitions (business_id, store_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, definition_id, term_id)
          REFERENCES ecommerce_attribute_terms (business_id, store_id, definition_id, id) ON DELETE RESTRICT,
        CHECK ((term_id IS NOT NULL AND num_nonnulls(amount, unit, quantity_key, quantity_label) = 0)
          OR (term_id IS NULL AND num_nonnulls(amount, unit, quantity_key, quantity_label) = 4
            AND unit IN ('g','kg','mL','L','un')))
      );
      CREATE INDEX idx_ecommerce_attribute_values_terms
        ON ecommerce_attribute_values (business_id, store_id, definition_id, term_id);
      CREATE TABLE ecommerce_attribute_option_mappings (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        option_id uuid NOT NULL,
        value_id uuid NOT NULL,
        term_id uuid NOT NULL,
        PRIMARY KEY (store_id, listing_id, definition_id, value_id),
        FOREIGN KEY (business_id, store_id, listing_id, option_id, value_id)
          REFERENCES ecommerce_option_values (business_id, store_id, listing_id, option_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, definition_id, term_id)
          REFERENCES ecommerce_attribute_terms (business_id, store_id, definition_id, id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_attribute_mappings_terms
        ON ecommerce_attribute_option_mappings (business_id, store_id, definition_id, term_id);

      CREATE TABLE ecommerce_public_attribute_definitions (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        key varchar(64) NOT NULL,
        label varchar(120) NOT NULL,
        kind varchar(8) NOT NULL CHECK (kind IN ('term','quantity')),
        scope varchar(8) NOT NULL,
        position smallint NOT NULL,
        is_filterable boolean NOT NULL,
        PRIMARY KEY (business_id, store_id, definition_id),
        UNIQUE (store_id, key),
        FOREIGN KEY (business_id, store_id) REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT
      );
      CREATE TABLE ecommerce_attribute_public_assignments (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        variant_id uuid,
        value_key varchar(64) NOT NULL,
        label varchar(120) NOT NULL,
        UNIQUE NULLS NOT DISTINCT (store_id, listing_id, definition_id, variant_id),
        FOREIGN KEY (business_id, store_id, definition_id)
          REFERENCES ecommerce_public_attribute_definitions (business_id, store_id, definition_id) ON DELETE CASCADE,
        FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, listing_id, variant_id)
          REFERENCES ecommerce_variants (business_id, store_id, listing_id, id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_attribute_public_assignments_lookup
        ON ecommerce_attribute_public_assignments (store_id, definition_id, value_key);
      CREATE TABLE ecommerce_attribute_public_mappings (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        definition_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        option_id uuid NOT NULL,
        value_id uuid NOT NULL,
        value_key varchar(64) NOT NULL,
        label varchar(120) NOT NULL,
        PRIMARY KEY (store_id, listing_id, definition_id, value_id),
        FOREIGN KEY (business_id, store_id, definition_id)
          REFERENCES ecommerce_public_attribute_definitions (business_id, store_id, definition_id) ON DELETE CASCADE,
        FOREIGN KEY (business_id, store_id, listing_id, option_id, value_id)
          REFERENCES ecommerce_option_values (business_id, store_id, listing_id, option_id, id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_attribute_public_mappings_lookup
        ON ecommerce_attribute_public_mappings (store_id, definition_id, value_key);

      CREATE VIEW ecommerce_public_attribute_values AS
        SELECT entry.business_id, entry.store_id, entry.definition_id, entry.listing_id, entry.variant_id,
          entry.value_key, entry.label
        FROM ecommerce_attribute_public_assignments entry
        JOIN ecommerce_public_listings listing ON listing.business_id=entry.business_id AND listing.store_id=entry.store_id
          AND listing.listing_id=entry.listing_id
        WHERE entry.variant_id IS NULL OR EXISTS (
          SELECT 1 FROM ecommerce_public_variants variant WHERE variant.business_id=entry.business_id
            AND variant.store_id=entry.store_id AND variant.listing_id=entry.listing_id
            AND variant.publication_id=listing.publication_id AND variant.variant_id=entry.variant_id
        )
        UNION ALL
        SELECT map.business_id, map.store_id, map.definition_id, map.listing_id, variant.variant_id,
          map.value_key, map.label
        FROM ecommerce_attribute_public_mappings map
        JOIN ecommerce_public_variants variant ON variant.business_id=map.business_id AND variant.store_id=map.store_id
          AND variant.listing_id=map.listing_id
        JOIN ecommerce_catalog_publications publication ON publication.business_id=variant.business_id
          AND publication.store_id=variant.store_id AND publication.listing_id=variant.listing_id
          AND publication.id=variant.publication_id
        JOIN LATERAL jsonb_array_elements(publication.snapshot->'variants') frozen(value)
          ON frozen.value->>'id'=variant.variant_id::text
        WHERE (frozen.value->'values') @> jsonb_build_array(
          jsonb_build_object('optionId', map.option_id, 'valueId', map.value_id)
        );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_collections, ecommerce_attribute_state IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasData: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_collections)
        OR EXISTS (SELECT 1 FROM ecommerce_attribute_state) AS "hasData"
    `);
    if (state?.hasData !== false) throw new Error('ecommerce:organization_rollback_would_lose_data');
    await runner.query(`
      DROP VIEW ecommerce_public_attribute_values, ecommerce_public_collection_members, ecommerce_public_collections;
      DROP TABLE ecommerce_attribute_public_mappings, ecommerce_attribute_public_assignments,
        ecommerce_public_attribute_definitions, ecommerce_attribute_option_mappings, ecommerce_attribute_values,
        ecommerce_attribute_terms, ecommerce_attribute_definitions, ecommerce_attribute_state,
        ecommerce_public_collection_aliases, ecommerce_collection_revision_members,
        ecommerce_collection_members, ecommerce_collection_revisions, ecommerce_collections;
      ALTER TABLE ecommerce_store_audit DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource CHECK (resource_type IN ('store', 'domain', 'staff', 'listing'));
    `);
  }
}
