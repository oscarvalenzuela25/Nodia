import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommercePublicCatalog1794340000000 implements MigrationInterface {
  name = 'CreateEcommercePublicCatalog1794340000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_store_catalog_state (
        store_id uuid PRIMARY KEY,
        business_id uuid NOT NULL,
        catalog_revision bigint NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_ecommerce_store_catalog_state_scope UNIQUE (business_id, store_id),
        CONSTRAINT fk_ecommerce_store_catalog_state_store FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_store_catalog_state_revision CHECK (catalog_revision >= 0)
      );
      INSERT INTO ecommerce_store_catalog_state (business_id, store_id, catalog_revision)
      SELECT business_id, id, catalog_revision FROM ecommerce_stores;

      -- Product writers lock SKUs, while editorial writers lock Store before SKUs.
      -- Recording a change must not reacquire the Store row through an outbox FK.
      ALTER TABLE ecommerce_outbox
        DROP CONSTRAINT fk_ecommerce_outbox_store,
        ADD CONSTRAINT fk_ecommerce_outbox_catalog_state FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_store_catalog_state (business_id, store_id) ON DELETE RESTRICT,
        ADD COLUMN processed_at timestamptz;
      CREATE INDEX idx_ecommerce_outbox_pending
        ON ecommerce_outbox (store_id, revision, id) WHERE processed_at IS NULL;

      CREATE TABLE ecommerce_public_listings (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        publication_id uuid NOT NULL,
        slug varchar(96) NOT NULL,
        title varchar(160) NOT NULL,
        title_sort text COLLATE "C" NOT NULL,
        published_at timestamptz NOT NULL,
        search_vector tsvector NOT NULL,
        PRIMARY KEY (store_id, listing_id),
        CONSTRAINT uq_ecommerce_public_listings_scope UNIQUE (business_id, store_id, listing_id, publication_id),
        CONSTRAINT uq_ecommerce_public_listings_slug UNIQUE (store_id, slug),
        CONSTRAINT fk_ecommerce_public_listings_publication
          FOREIGN KEY (business_id, store_id, listing_id, publication_id, slug)
          REFERENCES ecommerce_catalog_publications (business_id, store_id, listing_id, id, public_slug) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_public_listings_title CHECK (title ~ '[^[:space:]]')
      );
      CREATE INDEX idx_ecommerce_public_listings_title ON ecommerce_public_listings (store_id, title_sort, listing_id);
      CREATE INDEX idx_ecommerce_public_listings_recent ON ecommerce_public_listings (store_id, published_at DESC, listing_id);
      CREATE INDEX idx_ecommerce_public_listings_search ON ecommerce_public_listings USING gin (search_vector);

      ALTER TABLE ecommerce_variants ADD CONSTRAINT uq_ecommerce_variants_public_source
        UNIQUE (business_id, store_id, listing_id, id, product_id);
      CREATE TABLE ecommerce_public_variants (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        publication_id uuid NOT NULL,
        variant_id uuid NOT NULL,
        product_id bigint NOT NULL,
        position smallint NOT NULL,
        PRIMARY KEY (store_id, listing_id, variant_id),
        CONSTRAINT fk_ecommerce_public_variants_listing
          FOREIGN KEY (business_id, store_id, listing_id, publication_id)
          REFERENCES ecommerce_public_listings (business_id, store_id, listing_id, publication_id) ON DELETE CASCADE,
        CONSTRAINT fk_ecommerce_public_variants_source
          FOREIGN KEY (business_id, store_id, listing_id, variant_id, product_id)
          REFERENCES ecommerce_variants (business_id, store_id, listing_id, id, product_id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_public_variants_product FOREIGN KEY (business_id, product_id)
          REFERENCES products (business_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_public_variants_position CHECK (position BETWEEN 1 AND 100)
      );
      CREATE INDEX idx_ecommerce_public_variants_product ON ecommerce_public_variants (business_id, product_id, store_id, listing_id);
      CREATE INDEX idx_ecommerce_public_variants_order ON ecommerce_public_variants (store_id, listing_id, position, variant_id);

      CREATE TABLE ecommerce_catalog_slug_aliases (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        resource_type varchar(8) NOT NULL,
        slug varchar(120) NOT NULL,
        resource_id uuid NOT NULL,
        listing_id uuid GENERATED ALWAYS AS (CASE WHEN resource_type = 'listing' THEN resource_id END) STORED,
        category_id uuid GENERATED ALWAYS AS (CASE WHEN resource_type = 'category' THEN resource_id END) STORED,
        PRIMARY KEY (store_id, resource_type, slug),
        CONSTRAINT fk_ecommerce_catalog_alias_listing FOREIGN KEY (business_id, store_id, listing_id)
          REFERENCES ecommerce_listings (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_catalog_alias_category FOREIGN KEY (business_id, store_id, category_id)
          REFERENCES ecommerce_categories (business_id, store_id, id) ON DELETE RESTRICT,
        CONSTRAINT ck_ecommerce_catalog_alias_type CHECK (resource_type IN ('listing', 'category')),
        CONSTRAINT ck_ecommerce_catalog_alias_slug CHECK (slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
      );
      CREATE INDEX idx_ecommerce_catalog_alias_resource
        ON ecommerce_catalog_slug_aliases (store_id, resource_type, resource_id);

      -- F1-04 allowed a historical URL to be used again. Preserve its current
      -- destination when there is one, otherwise keep the last publication.
      INSERT INTO ecommerce_catalog_slug_aliases (business_id, store_id, resource_type, slug, resource_id)
      SELECT DISTINCT ON (publication.store_id, publication.public_slug)
        publication.business_id, publication.store_id, 'listing', publication.public_slug, publication.listing_id
      FROM ecommerce_catalog_publications publication
      JOIN ecommerce_listings listing ON listing.business_id=publication.business_id
        AND listing.store_id=publication.store_id AND listing.id=publication.listing_id
      ORDER BY publication.store_id, publication.public_slug,
        (listing.current_publication_id IS NOT DISTINCT FROM publication.id) DESC,
        publication.created_at DESC, publication.id DESC;
      INSERT INTO ecommerce_catalog_slug_aliases (business_id, store_id, resource_type, slug, resource_id)
      SELECT business_id, store_id, 'category', slug, id FROM ecommerce_categories;

      CREATE FUNCTION ecommerce_fold_catalog_text(value text) RETURNS text
      LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $sql$
        SELECT lower(translate(normalize(value, NFC),
          'ÁÀÂÄÃÅÉÈÊËÍÌÎÏÓÒÔÖÕÚÙÛÜÑÇÝŸáàâäãåéèêëíìîïóòôöõúùûüñçýÿ',
          'AAAAAAEEEEIIIIOOOOOUUUUNCYYaaaaaaeeeeiiiiooooouuuuncyy'));
      $sql$;

      CREATE FUNCTION ecommerce_rebuild_public_listing(scope_business uuid, scope_store uuid, target_listing uuid)
      RETURNS void LANGUAGE plpgsql AS $sql$
      BEGIN
        DELETE FROM ecommerce_public_listings
        WHERE business_id=scope_business AND store_id=scope_store AND listing_id=target_listing;

        INSERT INTO ecommerce_public_listings
          (business_id, store_id, listing_id, publication_id, slug, title, title_sort, published_at, search_vector)
        SELECT listing.business_id, listing.store_id, listing.id, publication.id, publication.public_slug,
          publication.snapshot->>'title', ecommerce_fold_catalog_text(publication.snapshot->>'title'),
          publication.created_at,
          setweight(to_tsvector('simple', ecommerce_fold_catalog_text(publication.snapshot->>'title')), 'A')
          || setweight(to_tsvector('simple', ecommerce_fold_catalog_text(COALESCE(publication.snapshot->>'summary', ''))), 'B')
          || setweight(to_tsvector('simple', ecommerce_fold_catalog_text(
            concat_ws(' ', publication.snapshot->>'seoTitle', publication.snapshot->>'seoDescription'))), 'C')
        FROM ecommerce_listings listing
        JOIN ecommerce_catalog_publications publication ON publication.business_id=listing.business_id
          AND publication.store_id=listing.store_id AND publication.listing_id=listing.id
          AND publication.id=listing.current_publication_id
        WHERE listing.business_id=scope_business AND listing.store_id=scope_store AND listing.id=target_listing
          AND listing.archived_at IS NULL;

        INSERT INTO ecommerce_public_variants
          (business_id, store_id, listing_id, publication_id, variant_id, product_id, position)
        SELECT projection.business_id, projection.store_id, projection.listing_id, projection.publication_id,
          (variant.value->>'id')::uuid, (variant.value->>'productId')::bigint, variant.position::smallint
        FROM ecommerce_public_listings projection
        JOIN ecommerce_catalog_publications publication ON publication.business_id=projection.business_id
          AND publication.store_id=projection.store_id AND publication.listing_id=projection.listing_id
          AND publication.id=projection.publication_id
        CROSS JOIN LATERAL jsonb_array_elements(publication.snapshot->'variants') WITH ORDINALITY AS variant(value, position)
        WHERE projection.business_id=scope_business AND projection.store_id=scope_store AND projection.listing_id=target_listing;
      END;
      $sql$;

      SELECT ecommerce_rebuild_public_listing(business_id, store_id, id)
      FROM ecommerce_listings WHERE current_publication_id IS NOT NULL;

      CREATE FUNCTION ecommerce_advance_catalog_revision(scope_business uuid, scope_store uuid)
      RETURNS bigint LANGUAGE plpgsql AS $sql$
      DECLARE advanced bigint;
      BEGIN
        UPDATE ecommerce_store_catalog_state state SET
          catalog_revision=state.catalog_revision+1, updated_at=clock_timestamp()
        WHERE state.business_id=scope_business AND state.store_id=scope_store
        RETURNING state.catalog_revision INTO STRICT advanced;
        RETURN advanced;
      END;
      $sql$;

      CREATE FUNCTION ecommerce_record_catalog_change(
        scope_business uuid, scope_store uuid, event_name text, target uuid, effect text, intent jsonb
      ) RETURNS bigint LANGUAGE plpgsql AS $sql$
      DECLARE advanced bigint;
      BEGIN
        advanced := ecommerce_advance_catalog_revision(scope_business, scope_store);
        INSERT INTO ecommerce_outbox (business_id, store_id, event_type, aggregate_id, effect_key, revision, payload)
        VALUES (scope_business, scope_store, event_name, target, effect, advanced,
          jsonb_build_object('schemaVersion', 1) || intent);
        RETURN advanced;
      END;
      $sql$;

      CREATE FUNCTION ecommerce_init_catalog_state() RETURNS trigger LANGUAGE plpgsql AS $sql$
      BEGIN
        INSERT INTO ecommerce_store_catalog_state (business_id, store_id, catalog_revision)
        VALUES (NEW.business_id, NEW.id, NEW.catalog_revision);
        RETURN NEW;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_store_init_catalog_state AFTER INSERT ON ecommerce_stores
        FOR EACH ROW EXECUTE FUNCTION ecommerce_init_catalog_state();

      CREATE FUNCTION ecommerce_sync_catalog_revision() RETURNS trigger LANGUAGE plpgsql AS $sql$
      BEGIN
        -- The F1-04 writer increments this legacy column and reads RETURNING.
        -- Use the shared sequence so it can overlap with Product/OCR updates.
        NEW.catalog_revision := ecommerce_advance_catalog_revision(NEW.business_id, NEW.id);
        RETURN NEW;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_store_sync_catalog_revision BEFORE UPDATE OF catalog_revision ON ecommerce_stores
        FOR EACH ROW WHEN (NEW.catalog_revision > OLD.catalog_revision) EXECUTE FUNCTION ecommerce_sync_catalog_revision();

      CREATE FUNCTION ecommerce_bind_catalog_slug(
        scope_business uuid, scope_store uuid, kind text, slug_value text, target uuid
      ) RETURNS void LANGUAGE plpgsql AS $sql$
      BEGIN
        INSERT INTO ecommerce_catalog_slug_aliases (business_id, store_id, resource_type, slug, resource_id)
        VALUES (scope_business, scope_store, kind, slug_value, target)
        ON CONFLICT (store_id, resource_type, slug) DO NOTHING;
        IF NOT EXISTS (
          SELECT 1 FROM ecommerce_catalog_slug_aliases alias
          WHERE alias.business_id=scope_business AND alias.store_id=scope_store
            AND alias.resource_type=kind AND alias.slug=slug_value AND alias.resource_id=target
        ) THEN
          RAISE unique_violation USING MESSAGE = 'Public catalog slug is already assigned',
            CONSTRAINT = CASE kind WHEN 'listing' THEN 'uq_ecommerce_listings_published_slug' ELSE 'uq_ecommerce_categories_slug' END;
        END IF;
      END;
      $sql$;

      CREATE FUNCTION ecommerce_project_listing_publication() RETURNS trigger LANGUAGE plpgsql AS $sql$
      BEGIN
        IF NEW.current_publication_id IS NOT NULL THEN
          PERFORM ecommerce_bind_catalog_slug(NEW.business_id, NEW.store_id, 'listing', NEW.published_slug, NEW.id);
        END IF;
        PERFORM ecommerce_rebuild_public_listing(NEW.business_id, NEW.store_id, NEW.id);
        RETURN NEW;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_listing_project_publication AFTER UPDATE OF current_publication_id ON ecommerce_listings
        FOR EACH ROW WHEN (NEW.current_publication_id IS DISTINCT FROM OLD.current_publication_id)
        EXECUTE FUNCTION ecommerce_project_listing_publication();

      CREATE FUNCTION ecommerce_track_catalog_category() RETURNS trigger LANGUAGE plpgsql AS $sql$
      DECLARE old_slug text;
      DECLARE new_slug text;
      BEGIN
        IF TG_OP = 'UPDATE' AND OLD.is_active THEN old_slug := OLD.slug; END IF;
        IF NEW.is_active THEN
          new_slug := NEW.slug;
          PERFORM ecommerce_bind_catalog_slug(NEW.business_id, NEW.store_id, 'category', new_slug, NEW.id);
        END IF;
        IF old_slug IS NOT NULL OR new_slug IS NOT NULL THEN
          PERFORM ecommerce_record_catalog_change(NEW.business_id, NEW.store_id, 'catalog.category_changed',
            NEW.id, 'category:' || NEW.id::text || ':' || gen_random_uuid()::text,
            jsonb_build_object('slug', new_slug, 'previousSlug', old_slug));
        END IF;
        RETURN NEW;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_category_track_created AFTER INSERT ON ecommerce_categories
        FOR EACH ROW EXECUTE FUNCTION ecommerce_track_catalog_category();
      CREATE TRIGGER ecommerce_category_track_updated AFTER UPDATE OF name, slug, is_active ON ecommerce_categories
        FOR EACH ROW WHEN (ROW(NEW.name, NEW.slug, NEW.is_active) IS DISTINCT FROM ROW(OLD.name, OLD.slug, OLD.is_active))
        EXECUTE FUNCTION ecommerce_track_catalog_category();
    `);

    await runner.query(`
      CREATE FUNCTION ecommerce_catalog_listing_slugs(scope_business uuid, scope_store uuid, target_product bigint)
      RETURNS text[] LANGUAGE sql STABLE AS $sql$
        SELECT ARRAY(
          SELECT DISTINCT listing.slug::text
          FROM ecommerce_public_variants variant
          JOIN ecommerce_public_listings listing ON listing.business_id=variant.business_id
            AND listing.store_id=variant.store_id AND listing.listing_id=variant.listing_id
            AND listing.publication_id=variant.publication_id
          WHERE variant.business_id=scope_business AND variant.store_id=scope_store AND variant.product_id=target_product
          ORDER BY 1 LIMIT 49
        );
      $sql$;

      CREATE FUNCTION ecommerce_record_catalog_listing_changes(
        scope_business uuid, scope_store uuid, event_name text, scopes text[]
      ) RETURNS void LANGUAGE plpgsql AS $sql$
      DECLARE effect text := 'tx:' || pg_current_xact_id()::text;
      DECLARE existing_id uuid;
      DECLARE existing_hints jsonb;
      DECLARE merged text[] := scopes;
      BEGIN
        IF cardinality(scopes) = 0 THEN RETURN; END IF;
        SELECT id, payload->'listingSlugs' INTO existing_id, existing_hints FROM ecommerce_outbox
        WHERE business_id=scope_business AND store_id=scope_store AND event_type=event_name AND effect_key=effect;
        IF existing_id IS NULL THEN
          PERFORM ecommerce_record_catalog_change(scope_business, scope_store, event_name, scope_store, effect,
            CASE WHEN cardinality(scopes) > 48 THEN '{}'::jsonb ELSE jsonb_build_object('listingSlugs', scopes) END);
        ELSIF existing_hints IS NOT NULL THEN
          SELECT ARRAY(
            SELECT slug FROM unnest(scopes) AS incoming(slug)
            UNION SELECT jsonb_array_elements_text(existing_hints)
            ORDER BY 1 LIMIT 49
          ) INTO merged;
          UPDATE ecommerce_outbox SET payload = CASE WHEN cardinality(merged) > 48 THEN payload - 'listingSlugs'
            ELSE jsonb_set(payload, '{listingSlugs}', to_jsonb(merged)) END
          WHERE id=existing_id;
        END IF;
      END;
      $sql$;

      CREATE FUNCTION ecommerce_track_catalog_product() RETURNS trigger LANGUAGE plpgsql AS $sql$
      DECLARE target_store uuid;
      BEGIN
        FOR target_store IN
          SELECT DISTINCT variant.store_id FROM ecommerce_public_variants variant
          WHERE variant.business_id=NEW.business_id AND variant.product_id=NEW.id ORDER BY variant.store_id
        LOOP
          PERFORM ecommerce_record_catalog_listing_changes(NEW.business_id, target_store,
            'catalog.product_visibility_or_price_changed',
            ecommerce_catalog_listing_slugs(NEW.business_id, target_store, NEW.id));
        END LOOP;
        RETURN NEW;
      END;
      $sql$;
      -- The catalog revision is locked after Product/OCR/POS have taken their SKU
      -- locks. Stock movements within one availability class add no work.
      CREATE CONSTRAINT TRIGGER ecommerce_product_track_catalog AFTER UPDATE ON products
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
        WHEN (
          (OLD.is_active AND OLD.is_publish OR NEW.is_active AND NEW.is_publish)
          AND (
            ROW(OLD.is_active, OLD.is_publish) IS DISTINCT FROM ROW(NEW.is_active, NEW.is_publish)
            OR (CASE WHEN OLD.is_offer_enabled THEN OLD.offer_price ELSE OLD.sale_price END)
              IS DISTINCT FROM (CASE WHEN NEW.is_offer_enabled THEN NEW.offer_price ELSE NEW.sale_price END)
            OR (CASE WHEN OLD.track_stock THEN OLD.stock > 0 END)
              IS DISTINCT FROM (CASE WHEN NEW.track_stock THEN NEW.stock > 0 END)
          )
        )
        EXECUTE FUNCTION ecommerce_track_catalog_product();

      CREATE FUNCTION ecommerce_track_catalog_membership() RETURNS trigger LANGUAGE plpgsql AS $sql$
      DECLARE membership ecommerce_product_category_members%ROWTYPE;
      BEGIN
        IF TG_OP='DELETE' THEN membership := OLD; ELSE membership := NEW; END IF;
        IF EXISTS (
          SELECT 1 FROM ecommerce_categories category
          WHERE category.business_id=membership.business_id AND category.store_id=membership.store_id
            AND category.id=membership.category_id AND category.is_active
        ) THEN
          PERFORM ecommerce_record_catalog_listing_changes(membership.business_id, membership.store_id,
            'catalog.category_members_changed',
            ecommerce_catalog_listing_slugs(membership.business_id, membership.store_id, membership.product_id));
        END IF;
        RETURN NULL;
      END;
      $sql$;
      CREATE CONSTRAINT TRIGGER ecommerce_category_member_track_catalog
        AFTER INSERT OR DELETE ON ecommerce_product_category_members
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ecommerce_track_catalog_membership();

      CREATE FUNCTION ecommerce_track_catalog_settings() RETURNS trigger LANGUAGE plpgsql AS $sql$
      BEGIN
        PERFORM ecommerce_record_catalog_change(NEW.business_id, NEW.id, 'catalog.storefront_changed', NEW.id,
          'settings:' || gen_random_uuid()::text, '{}'::jsonb);
        RETURN NEW;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_store_track_catalog_settings AFTER UPDATE OF display_name, default_locale, base_currency,
        time_zone, template_key, template_version ON ecommerce_stores
        FOR EACH ROW WHEN (
          ROW(NEW.display_name, NEW.default_locale, NEW.base_currency, NEW.time_zone, NEW.template_key, NEW.template_version)
          IS DISTINCT FROM ROW(OLD.display_name, OLD.default_locale, OLD.base_currency, OLD.time_zone, OLD.template_key, OLD.template_version)
        ) EXECUTE FUNCTION ecommerce_track_catalog_settings();

      CREATE FUNCTION ecommerce_track_storefront_release() RETURNS trigger LANGUAGE plpgsql AS $sql$
      DECLARE manifest ecommerce_storefront_publications%ROWTYPE;
      BEGIN
        IF TG_OP='UPDATE' AND ROW(NEW.revision, NEW.projection) IS NOT DISTINCT FROM ROW(OLD.revision, OLD.projection) THEN
          RETURN NEW;
        END IF;
        IF TG_OP='DELETE' THEN manifest := OLD; ELSE manifest := NEW; END IF;
        PERFORM ecommerce_record_catalog_change(manifest.business_id, manifest.store_id, 'catalog.storefront_changed',
          manifest.store_id, 'content:' || gen_random_uuid()::text, '{}'::jsonb);
        RETURN NULL;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_storefront_track_catalog_release
        AFTER INSERT OR UPDATE OF revision, projection OR DELETE ON ecommerce_storefront_publications
        FOR EACH ROW EXECUTE FUNCTION ecommerce_track_storefront_release();

      CREATE FUNCTION ecommerce_track_catalog_routing() RETURNS trigger LANGUAGE plpgsql AS $sql$
      BEGIN
        PERFORM ecommerce_record_catalog_change(NEW.business_id, NEW.store_id, 'catalog.routing_changed',
          NEW.store_id, 'routing:' || NEW.id::text, '{}'::jsonb);
        RETURN NEW;
      END;
      $sql$;
      CREATE TRIGGER ecommerce_routing_track_catalog AFTER INSERT ON ecommerce_routing_events
        FOR EACH ROW EXECUTE FUNCTION ecommerce_track_catalog_routing();

      CREATE FUNCTION ecommerce_rebuild_public_catalog(scope_business uuid, scope_store uuid, request_key uuid)
      RETURNS bigint LANGUAGE plpgsql AS $sql$
      DECLARE effect text := 'rebuild:' || request_key::text;
      DECLARE target_listing uuid;
      DECLARE previous_revision bigint;
      BEGIN
        PERFORM 1 FROM ecommerce_stores WHERE business_id=scope_business AND id=scope_store FOR UPDATE;
        IF NOT FOUND THEN RAISE no_data_found; END IF;
        SELECT revision INTO previous_revision FROM ecommerce_outbox
        WHERE business_id=scope_business AND store_id=scope_store AND event_type='catalog.rebuilt' AND effect_key=effect;
        IF FOUND THEN RETURN previous_revision; END IF;

        DELETE FROM ecommerce_public_listings WHERE business_id=scope_business AND store_id=scope_store;
        FOR target_listing IN
          SELECT id FROM ecommerce_listings WHERE business_id=scope_business AND store_id=scope_store
            AND current_publication_id IS NOT NULL ORDER BY id
        LOOP
          PERFORM ecommerce_rebuild_public_listing(scope_business, scope_store, target_listing);
        END LOOP;
        RETURN ecommerce_record_catalog_change(scope_business, scope_store, 'catalog.rebuilt', scope_store, effect, '{}'::jsonb);
      END;
      $sql$;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE products, ecommerce_stores, ecommerce_storefront_publications, ecommerce_routing_events,
        ecommerce_categories, ecommerce_product_category_members, ecommerce_listings, ecommerce_outbox,
        ecommerce_store_catalog_state, ecommerce_catalog_slug_aliases, ecommerce_public_listings,
        ecommerce_public_variants IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasHistoricalCategories: boolean }[] = await runner.query(`
      SELECT EXISTS (
        SELECT 1 FROM ecommerce_catalog_slug_aliases alias JOIN ecommerce_categories category
          ON category.business_id=alias.business_id AND category.store_id=alias.store_id AND category.id=alias.category_id
        WHERE alias.slug<>category.slug
      ) AS "hasHistoricalCategories";
    `);
    if (state?.hasHistoricalCategories !== false) throw new Error('ecommerce:catalog_rollback_would_lose_category_urls');
    await runner.query(`
      DROP TRIGGER ecommerce_routing_track_catalog ON ecommerce_routing_events;
      DROP TRIGGER ecommerce_storefront_track_catalog_release ON ecommerce_storefront_publications;
      DROP TRIGGER ecommerce_store_track_catalog_settings ON ecommerce_stores;
      DROP TRIGGER ecommerce_category_member_track_catalog ON ecommerce_product_category_members;
      DROP TRIGGER ecommerce_product_track_catalog ON products;
      DROP TRIGGER ecommerce_category_track_updated ON ecommerce_categories;
      DROP TRIGGER ecommerce_category_track_created ON ecommerce_categories;
      DROP TRIGGER ecommerce_listing_project_publication ON ecommerce_listings;
      DROP TRIGGER ecommerce_store_sync_catalog_revision ON ecommerce_stores;
      DROP TRIGGER ecommerce_store_init_catalog_state ON ecommerce_stores;

      -- Preserve the revision reached by this release for the earlier writer.
      UPDATE ecommerce_stores store SET catalog_revision=state.catalog_revision
      FROM ecommerce_store_catalog_state state
      WHERE store.business_id=state.business_id AND store.id=state.store_id
        AND store.catalog_revision<>state.catalog_revision;

      DROP FUNCTION ecommerce_rebuild_public_catalog(uuid, uuid, uuid), ecommerce_track_catalog_routing(),
        ecommerce_track_storefront_release(), ecommerce_track_catalog_settings(), ecommerce_track_catalog_membership(),
        ecommerce_track_catalog_product(), ecommerce_record_catalog_listing_changes(uuid, uuid, text, text[]),
        ecommerce_catalog_listing_slugs(uuid, uuid, bigint), ecommerce_track_catalog_category(),
        ecommerce_project_listing_publication(), ecommerce_bind_catalog_slug(uuid, uuid, text, text, uuid),
        ecommerce_sync_catalog_revision(), ecommerce_init_catalog_state(),
        ecommerce_record_catalog_change(uuid, uuid, text, uuid, text, jsonb), ecommerce_advance_catalog_revision(uuid, uuid),
        ecommerce_rebuild_public_listing(uuid, uuid, uuid), ecommerce_fold_catalog_text(text);

      DROP INDEX idx_ecommerce_outbox_pending;
      ALTER TABLE ecommerce_outbox
        DROP CONSTRAINT fk_ecommerce_outbox_catalog_state,
        ADD CONSTRAINT fk_ecommerce_outbox_store FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        DROP COLUMN processed_at;
      DROP TABLE ecommerce_catalog_slug_aliases, ecommerce_public_variants, ecommerce_public_listings, ecommerce_store_catalog_state;
      ALTER TABLE ecommerce_variants DROP CONSTRAINT uq_ecommerce_variants_public_source;
    `);
  }
}
