import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceStorefrontContent1794350000000 implements MigrationInterface {
  name = 'CreateEcommerceStorefrontContent1794350000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_storefront_content_history (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        revision bigint NOT NULL CHECK (revision > 0),
        draft_version bigint CHECK (draft_version > 0),
        restored_from_id uuid,
        projection jsonb NOT NULL CHECK (
          jsonb_typeof(projection) = 'object' AND octet_length(projection::text) <= 65536
        ),
        published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (business_id, store_id, id),
        UNIQUE (business_id, store_id, revision),
        FOREIGN KEY (business_id, store_id) REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, store_id, restored_from_id)
          REFERENCES ecommerce_storefront_content_history (business_id, store_id, id) ON DELETE RESTRICT
      );

      INSERT INTO ecommerce_storefront_content_history (business_id, store_id, revision, projection, published_at)
      SELECT business_id, store_id, revision, projection, published_at FROM ecommerce_storefront_publications;

      ALTER TABLE ecommerce_storefront_publications ADD CONSTRAINT fk_ecommerce_storefront_content_revision
        FOREIGN KEY (business_id, store_id, revision)
        REFERENCES ecommerce_storefront_content_history (business_id, store_id, revision) ON DELETE RESTRICT;

      CREATE FUNCTION ecommerce_require_storefront_content() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM ecommerce_storefront_publications publication
          WHERE publication.business_id=NEW.business_id AND publication.store_id=NEW.id
        ) THEN
          RAISE check_violation USING MESSAGE='ecommerce:content_publication_required',
            CONSTRAINT='ck_ecommerce_active_store_publication';
        END IF;
        RETURN NEW;
      END;
      $body$;

      CREATE TRIGGER ecommerce_store_require_storefront_content BEFORE UPDATE OF state ON ecommerce_stores
        FOR EACH ROW WHEN (NEW.state='active' AND NEW.state IS DISTINCT FROM OLD.state)
        EXECUTE FUNCTION ecommerce_require_storefront_content();
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_stores, ecommerce_storefront_publications, ecommerce_storefront_content_history
        IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasNewContent: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_storefront_content_history
       WHERE draft_version IS NOT NULL OR restored_from_id IS NOT NULL) AS "hasNewContent";
    `);
    if (state?.hasNewContent !== false) throw new Error('ecommerce:storefront_content_rollback_would_lose_history');
    await runner.query(`
      DROP TRIGGER ecommerce_store_require_storefront_content ON ecommerce_stores;
      DROP FUNCTION ecommerce_require_storefront_content();
      ALTER TABLE ecommerce_storefront_publications DROP CONSTRAINT fk_ecommerce_storefront_content_revision;
      DROP TABLE ecommerce_storefront_content_history;
    `);
  }
}
