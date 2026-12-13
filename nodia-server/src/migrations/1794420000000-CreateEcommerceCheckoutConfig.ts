import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceCheckoutConfig1794420000000 implements MigrationInterface {
  name = 'CreateEcommerceCheckoutConfig1794420000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE ecommerce_checkout_config_revisions (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        kind varchar(8) NOT NULL CHECK (kind IN ('delivery','tax')),
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        version bigint NOT NULL CHECK (version > 0),
        location_id uuid,
        snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
        published_by bigint NOT NULL,
        published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (business_id,store_id,id),
        UNIQUE (business_id,store_id,kind,id),
        UNIQUE (business_id,store_id,kind,version),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id),
        FOREIGN KEY (business_id,location_id) REFERENCES ecommerce_inventory_locations(business_id,id),
        CHECK ((kind='delivery')=(location_id IS NOT NULL)),
        CHECK (snapshot->>'locationId' IS NOT DISTINCT FROM location_id::text)
      );

      CREATE TABLE ecommerce_checkout_configs (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        kind varchar(8) NOT NULL CHECK (kind IN ('delivery','tax')),
        version bigint NOT NULL CHECK (version > 0),
        location_id uuid,
        draft jsonb NOT NULL CHECK (jsonb_typeof(draft)='object'),
        published_revision_id uuid,
        updated_by bigint NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id,store_id,kind),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id),
        FOREIGN KEY (business_id,location_id) REFERENCES ecommerce_inventory_locations(business_id,id),
        CHECK ((kind='delivery')=(location_id IS NOT NULL)),
        CHECK (draft->>'locationId' IS NOT DISTINCT FROM location_id::text),
        FOREIGN KEY (business_id,store_id,kind,published_revision_id)
          REFERENCES ecommerce_checkout_config_revisions(business_id,store_id,kind,id)
      );

      CREATE FUNCTION ecommerce_reject_checkout_config_revision_change() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'ecommerce:checkout_config_revision_immutable';
        END $$;
      CREATE TRIGGER ecommerce_checkout_config_revision_immutable
        BEFORE UPDATE OR DELETE ON ecommerce_checkout_config_revisions
        FOR EACH ROW EXECUTE FUNCTION ecommerce_reject_checkout_config_revision_change();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_checkout_configs,ecommerce_checkout_config_revisions IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_checkout_configs) OR EXISTS (SELECT FROM ecommerce_checkout_config_revisions)
        THEN RAISE EXCEPTION 'ecommerce:checkout_config_rollback_would_lose_data'; END IF;
      END $$;
      DROP TABLE ecommerce_checkout_configs,ecommerce_checkout_config_revisions;
      DROP FUNCTION ecommerce_reject_checkout_config_revision_change();
    `);
  }
}
