import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceCarts1794430000000 implements MigrationInterface {
  name = 'CreateEcommerceCarts1794430000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE ecommerce_guest_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        host varchar(253) NOT NULL,
        secret_hash char(64) NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        expires_at timestamptz NOT NULL,
        CHECK (expires_at>created_at AND isfinite(expires_at)),
        UNIQUE (business_id,store_id,id),
        FOREIGN KEY (business_id,store_id) REFERENCES ecommerce_stores(business_id,id)
      );
      CREATE INDEX ecommerce_guest_expiry ON ecommerce_guest_sessions(expires_at,id);

      CREATE TABLE ecommerce_carts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        session_id uuid NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'open' CHECK(status IN ('open','checkout_locked','converted','expired')),
        version bigint NOT NULL CHECK(version>0),
        active_attempt_id uuid,
        last_attempt_id uuid,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        expires_at timestamptz NOT NULL,
        CHECK (expires_at>created_at AND isfinite(expires_at)),
        CHECK ((status='checkout_locked')=(active_attempt_id IS NOT NULL)),
        UNIQUE (business_id,store_id,id),
        UNIQUE (business_id,store_id,session_id,id),
        FOREIGN KEY (business_id,store_id,session_id) REFERENCES ecommerce_guest_sessions(business_id,store_id,id)
      );
      CREATE UNIQUE INDEX ecommerce_one_current_cart ON ecommerce_carts(session_id)
        WHERE status IN ('open','checkout_locked');
      CREATE INDEX ecommerce_cart_history ON ecommerce_carts(session_id,version DESC);
      CREATE INDEX ecommerce_cart_expiry ON ecommerce_carts(expires_at,id) WHERE status='open';

      CREATE TABLE ecommerce_cart_lines (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        cart_id uuid NOT NULL,
        listing_id uuid NOT NULL,
        variant_id uuid NOT NULL,
        product_id bigint NOT NULL,
        quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
        PRIMARY KEY (business_id,store_id,cart_id,variant_id),
        FOREIGN KEY (business_id,store_id,cart_id) REFERENCES ecommerce_carts(business_id,store_id,id) ON DELETE CASCADE,
        FOREIGN KEY (business_id,store_id,listing_id,variant_id,product_id)
          REFERENCES ecommerce_variants(business_id,store_id,listing_id,id,product_id)
      );
      CREATE INDEX ecommerce_cart_variant ON ecommerce_cart_lines(store_id,variant_id);

      CREATE TABLE ecommerce_checkout_quotes (
        id uuid PRIMARY KEY,
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        cart_id uuid NOT NULL,
        cart_version bigint NOT NULL CHECK(cart_version>0),
        status varchar(12) NOT NULL DEFAULT 'open' CHECK(status IN ('open','accepted')),
        accepted_order_id uuid,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        expires_at timestamptz NOT NULL,
        snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
        sealed_address bytea CHECK(octet_length(sealed_address) BETWEEN 29 AND 4096),
        fingerprint char(64) NOT NULL,
        policy_revision_ids jsonb NOT NULL CHECK(jsonb_typeof(policy_revision_ids)='object'),
        delivery_kind text GENERATED ALWAYS AS ('delivery'::text) STORED,
        tax_kind text GENERATED ALWAYS AS ('tax'::text) STORED,
        delivery_revision_id uuid NOT NULL,
        tax_revision_id uuid NOT NULL,
        CHECK ((status='accepted')=(accepted_order_id IS NOT NULL)),
        CHECK (expires_at>created_at AND isfinite(expires_at)),
        UNIQUE (business_id,store_id,id),
        UNIQUE (business_id,store_id,accepted_order_id),
        FOREIGN KEY (business_id,store_id,cart_id) REFERENCES ecommerce_carts(business_id,store_id,id),
        FOREIGN KEY (business_id,store_id,delivery_kind,delivery_revision_id)
          REFERENCES ecommerce_checkout_config_revisions(business_id,store_id,kind,id),
        FOREIGN KEY (business_id,store_id,tax_kind,tax_revision_id)
          REFERENCES ecommerce_checkout_config_revisions(business_id,store_id,kind,id)
      );
      CREATE FUNCTION ecommerce_guard_checkout_quote() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='DELETE' AND OLD.status='open' THEN RETURN OLD; END IF;
        IF TG_OP='UPDATE' AND OLD.status='open' AND NEW.status='accepted'
          AND (to_jsonb(NEW)-ARRAY['status','accepted_order_id','delivery_kind','tax_kind']) =
              (to_jsonb(OLD)-ARRAY['status','accepted_order_id','delivery_kind','tax_kind'])
        THEN RETURN NEW; END IF;
        RAISE EXCEPTION 'ecommerce:quote_immutable';
      END;
      $guard$;
      CREATE TRIGGER ecommerce_quote_immutable BEFORE UPDATE OR DELETE ON ecommerce_checkout_quotes
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_checkout_quote();
      CREATE INDEX ecommerce_quote_expiry ON ecommerce_checkout_quotes(expires_at,id) WHERE status='open';
      CREATE INDEX ecommerce_quote_cart ON ecommerce_checkout_quotes(business_id,store_id,cart_id);

      -- A purged quote leaves a tombstone until the session is collected. No address goes into receipts.
      CREATE TABLE ecommerce_cart_receipts (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        session_id uuid NOT NULL,
        cart_id uuid NOT NULL,
        operation varchar(16) NOT NULL CHECK(operation IN ('cart','quote')),
        request_key uuid NOT NULL,
        digest char(64) NOT NULL,
        result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id,store_id,session_id,operation,request_key),
        FOREIGN KEY (business_id,store_id,session_id,cart_id)
          REFERENCES ecommerce_carts(business_id,store_id,session_id,id) ON DELETE CASCADE
      );
      CREATE TABLE ecommerce_guest_budgets (
        bucket char(64) PRIMARY KEY,
        window_start timestamptz NOT NULL,
        uses integer NOT NULL CHECK(uses>0)
      );
      CREATE INDEX ecommerce_guest_budget_window ON ecommerce_guest_budgets(window_start);
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_guest_sessions,ecommerce_carts,ecommerce_checkout_quotes IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_guest_sessions) THEN
          RAISE EXCEPTION 'ecommerce:cart_rollback_would_lose_data';
        END IF;
      END $$;
      DROP TABLE ecommerce_guest_budgets,ecommerce_cart_receipts,ecommerce_checkout_quotes,
        ecommerce_cart_lines,ecommerce_carts,ecommerce_guest_sessions;
      DROP FUNCTION ecommerce_guard_checkout_quote();
    `);
  }
}
