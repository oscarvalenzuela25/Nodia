import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceOrders1794440000000 implements MigrationInterface {
  name = 'CreateEcommerceOrders1794440000000';

  // Replace only the acceptance transition. All presented fields remain immutable.
  private quoteGuard(retireAddress: boolean) {
    return `
      CREATE OR REPLACE FUNCTION ecommerce_guard_checkout_quote() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='DELETE' AND OLD.status='open' THEN RETURN OLD; END IF;
        IF TG_OP='UPDATE' AND OLD.status='open' AND NEW.status='accepted'
          AND (to_jsonb(NEW)-ARRAY['status','accepted_order_id','delivery_kind','tax_kind']) =
              (to_jsonb(OLD)-ARRAY['status','accepted_order_id','delivery_kind','tax_kind'])
        THEN
          ${retireAddress ? 'NEW.sealed_address := NULL;' : ''}
          RETURN NEW;
        END IF;
        RAISE EXCEPTION 'ecommerce:quote_immutable';
      END;
      $guard$;`;
  }

  async up(runner: QueryRunner) {
    await runner.query(this.quoteGuard(true));
    await runner.query(`
      CREATE TABLE ecommerce_order_sequences (
        business_id uuid NOT NULL, store_id uuid PRIMARY KEY,
        last_number bigint NOT NULL CHECK(last_number>0),
        FOREIGN KEY(business_id,store_id) REFERENCES ecommerce_stores(business_id,id)
      );
      ALTER TABLE ecommerce_checkout_quotes ADD CONSTRAINT ecommerce_quote_cart_version
        UNIQUE(business_id,store_id,cart_id,cart_version,id,accepted_order_id);
      CREATE TABLE ecommerce_orders (
        id uuid PRIMARY KEY, business_id uuid NOT NULL, store_id uuid NOT NULL,
        order_number bigint NOT NULL CHECK(order_number>0),
        cart_id uuid NOT NULL, session_id uuid NOT NULL, quote_id uuid UNIQUE NOT NULL, cart_version bigint NOT NULL,
        status text NOT NULL CHECK(status IN ('pending_payment','confirmed','cancelled','attention_required')),
        canonical_host varchar(253) NOT NULL, guest_expires_at timestamptz NOT NULL,
        location_id uuid NOT NULL, total_minor bigint NOT NULL CHECK(total_minor>0),
        currency text NOT NULL CHECK(currency='CLP'),
        snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
        sealed_customer bytea NOT NULL CHECK(octet_length(sealed_customer) BETWEEN 29 AND 16384),
        accepted_at timestamptz NOT NULL, quote_fingerprint char(64) NOT NULL,
        version bigint NOT NULL DEFAULT 1 CHECK(version>0),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE(store_id,order_number), UNIQUE(business_id,store_id,id),
        UNIQUE(business_id,store_id,id,quote_id), UNIQUE(business_id,store_id,id,cart_id,session_id),
        FOREIGN KEY(business_id,location_id) REFERENCES ecommerce_inventory_locations(business_id,id),
        FOREIGN KEY(business_id,store_id,session_id,cart_id)
          REFERENCES ecommerce_carts(business_id,store_id,session_id,id),
        FOREIGN KEY(business_id,store_id,cart_id,cart_version,quote_id,id)
          REFERENCES ecommerce_checkout_quotes(business_id,store_id,cart_id,cart_version,id,accepted_order_id)
          DEFERRABLE INITIALLY DEFERRED
      );
      ALTER TABLE ecommerce_checkout_quotes ADD CONSTRAINT ecommerce_quote_order
        FOREIGN KEY(business_id,store_id,accepted_order_id,id) REFERENCES ecommerce_orders(business_id,store_id,id,quote_id);
      CREATE TABLE ecommerce_order_lines (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, store_id uuid NOT NULL,
        order_id uuid NOT NULL, product_id bigint NOT NULL, listing_id uuid NOT NULL, variant_id uuid NOT NULL,
        quantity_millis bigint NOT NULL CHECK(quantity_millis BETWEEN 1000 AND 99000 AND quantity_millis%1000=0),
        snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
        UNIQUE(order_id,variant_id), UNIQUE(business_id,store_id,order_id,id),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id),
        FOREIGN KEY(business_id,store_id,listing_id,variant_id,product_id)
          REFERENCES ecommerce_variants(business_id,store_id,listing_id,id,product_id)
      );
      CREATE FUNCTION ecommerce_guard_order_history() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='UPDATE' AND TG_TABLE_NAME='ecommerce_orders' AND
           (to_jsonb(NEW)-ARRAY['status','version'])=(to_jsonb(OLD)-ARRAY['status','version'])
        THEN RETURN NEW; END IF;
        RAISE EXCEPTION 'ecommerce:order_immutable';
      END;
      $guard$;
      CREATE TRIGGER ecommerce_order_history BEFORE UPDATE OR DELETE ON ecommerce_orders
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      CREATE TRIGGER ecommerce_order_line_history BEFORE UPDATE OR DELETE ON ecommerce_order_lines
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      ALTER TABLE ecommerce_inventory_reservations ADD CONSTRAINT ecommerce_checkout_hold
        UNIQUE(business_id,store_id,id,checkout_attempt_id,order_id,purpose);
      CREATE TABLE ecommerce_payment_attempts (
        id uuid PRIMARY KEY, business_id uuid NOT NULL, store_id uuid NOT NULL,
        order_id uuid NOT NULL, cart_id uuid NOT NULL, session_id uuid NOT NULL,
        connection_id uuid NOT NULL, credential_generation integer NOT NULL CHECK(credential_generation>0),
        mode text NOT NULL CHECK(mode='synthetic'), environment text NOT NULL CHECK(environment='lab'),
        external_reference varchar(26) NOT NULL, session_reference uuid NOT NULL UNIQUE,
        status text NOT NULL CHECK(status IN ('queued','ready','launched','uncertain','confirmed','failed','expired','attention_required')),
        initial_purpose text GENERATED ALWAYS AS ('initial'::text) STORED,
        reservation_id uuid UNIQUE NOT NULL, reservation_expires_at timestamptz NOT NULL,
        launch_deadline timestamptz NOT NULL, observe_until timestamptz NOT NULL,
        next_observation_at timestamptz, observation_remaining integer NOT NULL DEFAULT 12 CHECK(observation_remaining>=0),
        launch_issued_at timestamptz, conflict boolean NOT NULL DEFAULT false,
        sealed_token bytea CHECK(octet_length(sealed_token) BETWEEN 29 AND 1024), destination text,
        policy jsonb NOT NULL CHECK(jsonb_typeof(policy)='object'),
        version bigint NOT NULL DEFAULT 1 CHECK(version>0),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CHECK(status NOT IN ('ready','launched') OR (sealed_token IS NOT NULL AND destination IS NOT NULL)),
        CHECK(status<>'launched' OR launch_issued_at IS NOT NULL),
        UNIQUE(connection_id,environment,external_reference), UNIQUE(business_id,store_id,id,order_id),
        UNIQUE(business_id,store_id,cart_id,id), UNIQUE(business_id,store_id,session_id,id),
        UNIQUE(business_id,store_id,id),
        FOREIGN KEY(business_id,store_id,order_id,cart_id,session_id)
          REFERENCES ecommerce_orders(business_id,store_id,id,cart_id,session_id),
        FOREIGN KEY(business_id,store_id,reservation_id,id,order_id,initial_purpose)
          REFERENCES ecommerce_inventory_reservations(business_id,store_id,id,checkout_attempt_id,order_id,purpose)
          DEFERRABLE INITIALLY DEFERRED
      );
      CREATE INDEX ecommerce_attempt_history ON ecommerce_payment_attempts(cart_id,id);
      CREATE UNIQUE INDEX ecommerce_one_live_attempt ON ecommerce_payment_attempts(cart_id)
        WHERE status IN ('queued','ready','launched','uncertain','attention_required');
      CREATE INDEX ecommerce_launch_expiry ON ecommerce_payment_attempts(launch_deadline,id) WHERE status IN ('queued','ready');
      CREATE INDEX ecommerce_attempt_exhausted ON ecommerce_payment_attempts(id)
        WHERE status IN ('launched','uncertain') AND observation_remaining=0;
      CREATE INDEX ecommerce_observation_expiry ON ecommerce_payment_attempts(observe_until,id)
        WHERE status IN ('launched','uncertain');
      ALTER TABLE ecommerce_inventory_reservations ADD CONSTRAINT ecommerce_hold_attempt
        FOREIGN KEY(business_id,store_id,checkout_attempt_id,order_id)
        REFERENCES ecommerce_payment_attempts(business_id,store_id,id,order_id);
      ALTER TABLE ecommerce_carts ADD CONSTRAINT ecommerce_cart_active_attempt
        FOREIGN KEY(business_id,store_id,id,active_attempt_id) REFERENCES ecommerce_payment_attempts(business_id,store_id,cart_id,id),
        ADD CONSTRAINT ecommerce_cart_last_attempt
        FOREIGN KEY(business_id,store_id,id,last_attempt_id) REFERENCES ecommerce_payment_attempts(business_id,store_id,cart_id,id);
      CREATE TABLE ecommerce_checkout_receipts (
        business_id uuid NOT NULL, store_id uuid NOT NULL, session_id uuid NOT NULL, request_key uuid NOT NULL,
        attempt_id uuid NOT NULL UNIQUE, command_digest char(64) NOT NULL, result jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY(business_id,store_id,session_id,request_key),
        FOREIGN KEY(business_id,store_id,session_id,attempt_id)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,session_id,id)
      );
      CREATE TABLE ecommerce_payment_outbox (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, store_id uuid NOT NULL,
        attempt_id uuid UNIQUE NOT NULL, kind text NOT NULL DEFAULT 'create_session' CHECK(kind='create_session'),
        payload_version smallint NOT NULL DEFAULT 1 CHECK(payload_version=1),
        status text NOT NULL DEFAULT 'ready' CHECK(status IN ('ready','leased','completed','cancelled','uncertain')),
        generation integer NOT NULL DEFAULT 0 CHECK(generation>=0), lease_until timestamptz,
        available_at timestamptz NOT NULL DEFAULT clock_timestamp(), dispatched_at timestamptz, finished_at timestamptz,
        CHECK((status='leased')=(lease_until IS NOT NULL)),
        FOREIGN KEY(business_id,store_id,attempt_id) REFERENCES ecommerce_payment_attempts(business_id,store_id,id)
      );
      CREATE INDEX ecommerce_payment_jobs ON ecommerce_payment_outbox(available_at,id) WHERE status='ready';
      CREATE INDEX ecommerce_payment_leases ON ecommerce_payment_outbox(lease_until,id) WHERE status='leased';
      CREATE TABLE ecommerce_payment_job_attempts (
        outbox_id uuid NOT NULL REFERENCES ecommerce_payment_outbox(id), generation integer NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        started_at timestamptz NOT NULL DEFAULT clock_timestamp(), finished_at timestamptz, result text,
        PRIMARY KEY(outbox_id,generation)
      );
      CREATE TABLE ecommerce_order_access (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, store_id uuid NOT NULL,
        order_id uuid NOT NULL, token_hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL,
        redeemed_at timestamptz, session_hash text UNIQUE, session_host text, session_expires_at timestamptz,
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id)
      );
      CREATE INDEX ecommerce_access_order ON ecommerce_order_access(order_id);
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_orders IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_orders) THEN RAISE EXCEPTION 'ecommerce:orders_not_empty'; END IF;
      END $$;
      DROP TABLE ecommerce_order_access,ecommerce_checkout_receipts,ecommerce_payment_job_attempts,ecommerce_payment_outbox;
      ALTER TABLE ecommerce_carts DROP CONSTRAINT ecommerce_cart_last_attempt, DROP CONSTRAINT ecommerce_cart_active_attempt;
      ALTER TABLE ecommerce_inventory_reservations DROP CONSTRAINT ecommerce_hold_attempt;
      DROP TABLE ecommerce_payment_attempts;
      ALTER TABLE ecommerce_inventory_reservations DROP CONSTRAINT ecommerce_checkout_hold;
      ALTER TABLE ecommerce_checkout_quotes DROP CONSTRAINT ecommerce_quote_order;
      DROP TABLE ecommerce_order_lines,ecommerce_orders,ecommerce_order_sequences;
      DROP FUNCTION ecommerce_guard_order_history();
      ALTER TABLE ecommerce_checkout_quotes DROP CONSTRAINT ecommerce_quote_cart_version;
      ${this.quoteGuard(false)}
    `);
  }
}
