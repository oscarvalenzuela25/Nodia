import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceEditorialPublications1794330000000 implements MigrationInterface {
  name = 'CreateEcommerceEditorialPublications1794330000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ecommerce_store_grants
        DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability
          CHECK (capability IN ('store:read', 'store:manage', 'catalog:write', 'catalog:publish'));

      ALTER TABLE ecommerce_stores
        ADD COLUMN catalog_revision bigint NOT NULL DEFAULT 0,
        ADD CONSTRAINT ck_ecommerce_stores_catalog_revision CHECK (catalog_revision >= 0);

      CREATE UNIQUE INDEX uq_product_images_business_id_id ON product_images (business_id, id);

      CREATE TABLE ecommerce_listing_media (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        source_type varchar(16) NOT NULL,
        private_object_key varchar(255) UNIQUE,
        product_image_id uuid,
        input_mime_type varchar(80),
        input_byte_size integer,
        sha256 char(64),
        mime_type varchar(80),
        byte_size integer,
        width integer,
        height integer,
        alt_text varchar(180),
        state varchar(16) NOT NULL DEFAULT 'pending',
        expires_at timestamptz NOT NULL,
        actor_id bigint NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
        lease_token uuid,
        lease_until timestamptz,
        retry_after timestamptz NOT NULL DEFAULT clock_timestamp(),
        error_code varchar(64),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_listing_media_scope UNIQUE (business_id, store_id, listing_id, id),
        CONSTRAINT fk_ecommerce_listing_media_listing FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_listing_media_product_image FOREIGN KEY (business_id, product_image_id)
          REFERENCES product_images (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_listing_media_source CHECK (
          (source_type = 'owned_upload' AND private_object_key IS NOT NULL AND product_image_id IS NULL
            AND input_mime_type IS NOT NULL AND input_byte_size IS NOT NULL AND input_byte_size > 0)
          OR
          (source_type = 'product_image' AND private_object_key IS NULL AND product_image_id IS NOT NULL
            AND input_mime_type IS NULL AND input_byte_size IS NULL)
        ),
        CONSTRAINT ck_ecommerce_listing_media_state CHECK (state IN ('pending', 'uploaded', 'ready', 'rejected', 'retired')),
        CONSTRAINT ck_ecommerce_listing_media_metadata CHECK (
          num_nonnulls(sha256, mime_type, byte_size, width, height) IN (0, 5)
          AND (state <> 'ready' OR sha256 IS NOT NULL)
          AND sha256 ~ '^[0-9a-f]{64}$' AND byte_size > 0 AND width > 0 AND height > 0
        ),
        CONSTRAINT ck_ecommerce_listing_media_lease CHECK ((lease_token IS NULL) = (lease_until IS NULL))
      );
      CREATE INDEX idx_ecommerce_listing_media_product_image
        ON ecommerce_listing_media (business_id, product_image_id) WHERE product_image_id IS NOT NULL;
      CREATE INDEX idx_ecommerce_listing_media_preparation
        ON ecommerce_listing_media (retry_after, id) WHERE state IN ('pending', 'uploaded');
      CREATE INDEX idx_ecommerce_listing_media_expiry ON ecommerce_listing_media (expires_at, id);

      CREATE TABLE ecommerce_listing_media_positions (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        media_id uuid NOT NULL,
        position smallint NOT NULL,
        alt_text varchar(180) NOT NULL,
        PRIMARY KEY (listing_id, position),
        CONSTRAINT uq_ecommerce_listing_media_positions_media UNIQUE (listing_id, media_id),
        CONSTRAINT fk_ecommerce_listing_media_positions_media FOREIGN KEY (business_id, store_id, listing_id, media_id)
          REFERENCES ecommerce_listing_media (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_listing_media_positions_order CHECK (position BETWEEN 1 AND 10),
        CONSTRAINT ck_ecommerce_listing_media_positions_alt CHECK (alt_text ~ '[^[:space:]]' AND alt_text !~ '[[:cntrl:]]')
      );

      CREATE TABLE ecommerce_media_derivatives (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        media_id uuid NOT NULL,
        rendition varchar(40) NOT NULL,
        object_key varchar(255) NOT NULL UNIQUE,
        sha256 char(64) NOT NULL,
        mime_type varchar(80) NOT NULL,
        byte_size integer NOT NULL,
        width integer NOT NULL,
        height integer NOT NULL,
        state varchar(16) NOT NULL DEFAULT 'pending',
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_media_derivatives_scope UNIQUE (business_id, store_id, listing_id, id, rendition),
        CONSTRAINT uq_ecommerce_media_derivatives_content UNIQUE (media_id, rendition, sha256),
        CONSTRAINT fk_ecommerce_media_derivatives_media FOREIGN KEY (business_id, store_id, listing_id, media_id)
          REFERENCES ecommerce_listing_media (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_media_derivatives_metadata CHECK (
          sha256 ~ '^[0-9a-f]{64}$' AND byte_size > 0 AND width > 0 AND height > 0
        ),
        CONSTRAINT ck_ecommerce_media_derivatives_state CHECK (state IN ('pending', 'ready', 'retiring', 'retired'))
      );

      CREATE TABLE ecommerce_catalog_publications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        listing_version bigint NOT NULL,
        revision bigint NOT NULL,
        public_slug varchar(96) NOT NULL,
        snapshot_schema smallint NOT NULL,
        snapshot jsonb NOT NULL,
        created_by bigint NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_catalog_publications_scope UNIQUE (business_id, store_id, listing_id, id),
        CONSTRAINT uq_ecommerce_catalog_publications_slug_scope UNIQUE (business_id, store_id, listing_id, id, public_slug),
        CONSTRAINT uq_ecommerce_catalog_publications_revision UNIQUE (listing_id, revision),
        CONSTRAINT fk_ecommerce_catalog_publications_listing FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_catalog_publications_version CHECK (
          listing_version > 0 AND revision > 0 AND snapshot_schema > 0
        ),
        CONSTRAINT ck_ecommerce_catalog_publications_slug CHECK (public_slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        CONSTRAINT ck_ecommerce_catalog_publications_snapshot CHECK (jsonb_typeof(snapshot) = 'object')
      );
      ALTER TABLE ecommerce_listings
        ADD COLUMN current_publication_id uuid,
        ADD COLUMN published_slug varchar(96),
        ADD CONSTRAINT fk_ecommerce_listings_current_publication
          FOREIGN KEY (business_id, store_id, id, current_publication_id, published_slug)
          REFERENCES ecommerce_catalog_publications (business_id, store_id, listing_id, id, public_slug) ON DELETE RESTRICT,
        ADD CONSTRAINT ck_ecommerce_listings_publication CHECK (
          (current_publication_id IS NULL) = (published_slug IS NULL)
          AND (archived_at IS NULL OR current_publication_id IS NULL)
        );
      CREATE UNIQUE INDEX uq_ecommerce_listings_published_slug
        ON ecommerce_listings (store_id, published_slug) WHERE published_slug IS NOT NULL;

      CREATE TABLE ecommerce_publication_media (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        publication_id uuid NOT NULL,
        derivative_id uuid NOT NULL,
        position smallint NOT NULL,
        rendition varchar(40) NOT NULL,
        alt_text varchar(180) NOT NULL,
        PRIMARY KEY (publication_id, position, rendition),
        CONSTRAINT fk_ecommerce_publication_media_publication FOREIGN KEY (business_id, store_id, listing_id, publication_id)
          REFERENCES ecommerce_catalog_publications (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_publication_media_derivative
          FOREIGN KEY (business_id, store_id, listing_id, derivative_id, rendition)
          REFERENCES ecommerce_media_derivatives (business_id, store_id, listing_id, id, rendition) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_publication_media_order CHECK (position BETWEEN 1 AND 10),
        CONSTRAINT ck_ecommerce_publication_media_alt CHECK (alt_text ~ '[^[:space:]]' AND alt_text !~ '[[:cntrl:]]')
      );
      CREATE INDEX idx_ecommerce_publication_media_derivative
        ON ecommerce_publication_media (store_id, derivative_id, publication_id);

      CREATE TABLE ecommerce_publication_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        actor_id bigint NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
        listing_version bigint NOT NULL,
        request_key uuid NOT NULL,
        state varchar(12) NOT NULL,
        publication_id uuid,
        catalog_revision bigint,
        error_code varchar(64),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_publication_requests_intent UNIQUE (store_id, actor_id, listing_id, request_key),
        CONSTRAINT fk_ecommerce_publication_requests_listing FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_publication_requests_publication
          FOREIGN KEY (business_id, store_id, listing_id, publication_id)
          REFERENCES ecommerce_catalog_publications (business_id, store_id, listing_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_publication_requests_state CHECK (state IN ('preparing', 'published', 'withdrawn', 'failed')),
        CONSTRAINT ck_ecommerce_publication_requests_result CHECK (
          listing_version > 0 AND catalog_revision >= 0
          AND (state <> 'published' OR publication_id IS NOT NULL)
          AND (state NOT IN ('published', 'withdrawn') OR catalog_revision IS NOT NULL)
        )
      );
      CREATE INDEX idx_ecommerce_publication_requests_listing
        ON ecommerce_publication_requests (store_id, listing_id, created_at, id);

      CREATE TABLE ecommerce_outbox (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        event_type varchar(64) NOT NULL,
        aggregate_id uuid NOT NULL,
        effect_key varchar(128) NOT NULL,
        revision bigint NOT NULL,
        payload jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_outbox_effect UNIQUE (store_id, event_type, effect_key),
        CONSTRAINT fk_ecommerce_outbox_store FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_outbox_revision CHECK (revision > 0),
        CONSTRAINT ck_ecommerce_outbox_payload CHECK (jsonb_typeof(payload) = 'object')
      );
      CREATE INDEX idx_ecommerce_outbox_revision ON ecommerce_outbox (store_id, revision, id);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_stores, ecommerce_store_grants, ecommerce_listings, product_images,
        ecommerce_listing_media, ecommerce_listing_media_positions, ecommerce_media_derivatives,
        ecommerce_catalog_publications, ecommerce_publication_media, ecommerce_publication_requests,
        ecommerce_outbox IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasData: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_listing_media)
        OR EXISTS (SELECT 1 FROM ecommerce_catalog_publications)
        OR EXISTS (SELECT 1 FROM ecommerce_publication_requests)
        OR EXISTS (SELECT 1 FROM ecommerce_outbox)
        OR EXISTS (SELECT 1 FROM ecommerce_stores WHERE catalog_revision <> 0)
        OR EXISTS (SELECT 1 FROM ecommerce_store_grants WHERE capability = 'catalog:publish') AS "hasData"
    `);
    if (state?.hasData !== false) throw new Error('ecommerce:editorial_rollback_would_lose_data');
    await runner.query(`
      ALTER TABLE ecommerce_listings
        DROP CONSTRAINT fk_ecommerce_listings_current_publication,
        DROP COLUMN current_publication_id,
        DROP COLUMN published_slug;

      DROP TABLE ecommerce_outbox, ecommerce_publication_requests, ecommerce_publication_media,
        ecommerce_catalog_publications, ecommerce_media_derivatives, ecommerce_listing_media_positions,
        ecommerce_listing_media;
      DROP INDEX uq_product_images_business_id_id;

      ALTER TABLE ecommerce_stores DROP COLUMN catalog_revision;

      ALTER TABLE ecommerce_store_grants
        DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability
          CHECK (capability IN ('store:read', 'store:manage', 'catalog:write'));
    `);
  }
}
