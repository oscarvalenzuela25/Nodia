import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceInventory1794410000000 implements MigrationInterface {
  name = 'CreateEcommerceInventory1794410000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK (capability IN
          ('store:read','store:manage','catalog:write','catalog:publish','inventory:read'));

      CREATE TABLE ecommerce_inventory_locations (
        id uuid PRIMARY KEY,
        business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
        code varchar(40) NOT NULL CHECK (btrim(code)<>''),
        name varchar(160) NOT NULL CHECK (btrim(name)<>''),
        is_active boolean NOT NULL DEFAULT true,
        UNIQUE (business_id,id), UNIQUE (business_id,code)
      );
      CREATE UNIQUE INDEX ecommerce_inventory_one_active_location
        ON ecommerce_inventory_locations (business_id) WHERE is_active;

      CREATE TABLE ecommerce_inventory_positions (
        business_id uuid NOT NULL,
        location_id uuid NOT NULL,
        product_id bigint NOT NULL,
        measurement_unit varchar(16) NOT NULL CHECK (measurement_unit IN ('unit','bundle','kg','g')),
        enrollment_state varchar(12) NOT NULL DEFAULT 'shadow'
          CHECK (enrollment_state IN ('shadow','enabled','suspended')),
        opening_millis bigint NOT NULL CHECK (opening_millis BETWEEN 0 AND 2147483647000),
        enrolled_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id,location_id,product_id),
        UNIQUE (business_id,product_id),
        FOREIGN KEY (business_id,location_id) REFERENCES ecommerce_inventory_locations(business_id,id),
        FOREIGN KEY (business_id,product_id) REFERENCES products(business_id,id)
      );

      CREATE TABLE ecommerce_inventory_reservations (
        id uuid PRIMARY KEY,
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        location_id uuid NOT NULL,
        checkout_attempt_id uuid NOT NULL,
        order_id uuid NOT NULL,
        purpose varchar(16) NOT NULL CHECK (purpose IN ('initial','late_payment')),
        state varchar(12) NOT NULL DEFAULT 'held' CHECK (state IN ('held','converted','released','expired')),
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL,
        closed_at timestamptz,
        resolution varchar(50),
        CHECK (expires_at>created_at AND isfinite(expires_at)),
        CHECK ((state='held')=(closed_at IS NULL) AND (state='held')=(resolution IS NULL)),
        UNIQUE (business_id,store_id,id),
        UNIQUE (business_id,store_id,location_id,id),
        UNIQUE (store_id,checkout_attempt_id,purpose),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id),
        FOREIGN KEY (business_id,location_id) REFERENCES ecommerce_inventory_locations(business_id,id)
      );
      CREATE INDEX ecommerce_inventory_expiry ON ecommerce_inventory_reservations (expires_at,id) WHERE state='held';
      CREATE INDEX ecommerce_inventory_order ON ecommerce_inventory_reservations (store_id,order_id);

      CREATE TABLE ecommerce_inventory_reservation_lines (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        location_id uuid NOT NULL,
        reservation_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        variant_id uuid NOT NULL,
        product_id bigint NOT NULL,
        quantity_millis bigint NOT NULL CHECK (quantity_millis BETWEEN 1000 AND 2147483647000 AND quantity_millis%1000=0),
        PRIMARY KEY (reservation_id,product_id),
        FOREIGN KEY (business_id,store_id,location_id,reservation_id)
          REFERENCES ecommerce_inventory_reservations(business_id,store_id,location_id,id),
        FOREIGN KEY (business_id,location_id,product_id)
          REFERENCES ecommerce_inventory_positions(business_id,location_id,product_id),
        FOREIGN KEY (business_id,store_id,listing_id,variant_id,product_id)
          REFERENCES ecommerce_variants(business_id,store_id,listing_id,id,product_id)
      );
      CREATE INDEX ecommerce_inventory_lines_sku
        ON ecommerce_inventory_reservation_lines(business_id,location_id,product_id,reservation_id);
      CREATE INDEX ecommerce_inventory_lines_variant
        ON ecommerce_inventory_reservation_lines(store_id,variant_id,reservation_id);

      CREATE TABLE ecommerce_inventory_movements (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        location_id uuid NOT NULL,
        product_id bigint NOT NULL,
        store_id uuid,
        kind varchar(24) NOT NULL CHECK (kind IN
          ('opening','pos_sale','ocr_adjust','manual_adjust','checkout_capture','restock')),
        delta_millis bigint NOT NULL,
        before_millis bigint NOT NULL CHECK (before_millis BETWEEN 0 AND 2147483647000),
        after_millis bigint NOT NULL CHECK (after_millis BETWEEN 0 AND 2147483647000),
        origin_type varchar(24) NOT NULL,
        origin_id uuid NOT NULL,
        effect_id uuid NOT NULL,
        actor_id bigint,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CHECK (after_millis=before_millis+delta_millis),
        CHECK (kind<>'opening' OR before_millis=0),
        CHECK (kind NOT IN ('restock','checkout_capture') OR store_id IS NOT NULL),
        CHECK (kind<>'checkout_capture' OR delta_millis<0),
        CHECK (kind<>'restock' OR delta_millis>0),
        UNIQUE (business_id,kind,effect_id,product_id),
        FOREIGN KEY (business_id,location_id,product_id)
          REFERENCES ecommerce_inventory_positions(business_id,location_id,product_id),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id)
      );
      CREATE UNIQUE INDEX ecommerce_inventory_opening
        ON ecommerce_inventory_movements(business_id,location_id,product_id) WHERE kind='opening';
      CREATE INDEX ecommerce_inventory_order_movements
        ON ecommerce_inventory_movements(store_id,origin_id,product_id) WHERE origin_type='order';
      CREATE INDEX ecommerce_inventory_history
        ON ecommerce_inventory_movements(business_id,location_id,product_id,occurred_at,id);

      CREATE TABLE ecommerce_inventory_effects (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        operation varchar(24) NOT NULL CHECK (operation IN ('reserve','convert','release','expire','restock','repair_opening')),
        effect_id uuid NOT NULL,
        command_digest char(64) NOT NULL,
        receipt_disposition_id uuid,
        result jsonb NOT NULL CHECK (jsonb_typeof(result)='object'),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id,operation,effect_id),
        CHECK ((operation='restock')=(receipt_disposition_id IS NOT NULL)),
        UNIQUE (store_id,receipt_disposition_id),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id)
      );
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_inventory_locations,ecommerce_inventory_effects,ecommerce_store_grants
        IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_inventory_locations)
          OR EXISTS (SELECT FROM ecommerce_inventory_effects)
          OR EXISTS (SELECT FROM ecommerce_store_grants WHERE capability='inventory:read')
        THEN RAISE EXCEPTION 'ecommerce:inventory_rollback_would_lose_data'; END IF;
      END $$;
      DROP TABLE ecommerce_inventory_effects,ecommerce_inventory_movements,
        ecommerce_inventory_reservation_lines,ecommerce_inventory_reservations,
        ecommerce_inventory_positions,ecommerce_inventory_locations;
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK (capability IN
          ('store:read','store:manage','catalog:write','catalog:publish'));
    `);
  }
}
