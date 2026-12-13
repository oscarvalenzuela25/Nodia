import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceReturns1794490000000 implements MigrationInterface {
  name = 'CreateEcommerceReturns1794490000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE ecommerce_returns (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        order_version bigint NOT NULL CHECK(order_version>0),
        state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','partially_received','received','closed')),
        reason_kind text NOT NULL CHECK(reason_kind IN ('withdrawal','warranty','commercial','cancellation')),
        reason varchar(500) NOT NULL CHECK(btrim(reason)<>''),
        actor_id bigint NOT NULL, actor_role text NOT NULL,
        requested_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'
          AND snapshot ?& ARRAY['sessionId','orderNumber','locationId','policyRevisionIds']),
        closed_at timestamptz, closed_by bigint, closure_role text, closure_reason varchar(500),
        CHECK(requested_at<=created_at AND isfinite(requested_at)),
        CHECK((state='closed' AND closed_at IS NOT NULL AND closed_at>=created_at AND closed_by IS NOT NULL
          AND closure_role IS NOT NULL AND closure_reason IS NOT NULL AND btrim(closure_reason)<>'') OR
          (state<>'closed' AND closed_at IS NULL AND closed_by IS NULL AND closure_role IS NULL AND closure_reason IS NULL)),
        UNIQUE(business_id,store_id,order_id,id),
        UNIQUE(order_id,order_version),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id)
      );
      CREATE INDEX ecommerce_returns_order ON ecommerce_returns(business_id,store_id,order_id,created_at DESC,id DESC);

      CREATE TABLE ecommerce_return_lines (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        return_id uuid NOT NULL, order_line_id uuid NOT NULL,
        quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99),
        received integer NOT NULL DEFAULT 0 CHECK(received>=0),
        rejected integer NOT NULL DEFAULT 0 CHECK(rejected>=0),
        restocked integer NOT NULL DEFAULT 0 CHECK(restocked>=0),
        written_off integer NOT NULL DEFAULT 0 CHECK(written_off>=0),
        inspection_pending integer NOT NULL DEFAULT 0 CHECK(inspection_pending>=0),
        CHECK(received+rejected<=quantity),
        CHECK(received=restocked+written_off+inspection_pending),
        UNIQUE(return_id,order_line_id), UNIQUE(business_id,store_id,order_id,return_id,id),
        FOREIGN KEY(business_id,store_id,order_id,return_id) REFERENCES ecommerce_returns(business_id,store_id,order_id,id),
        FOREIGN KEY(business_id,store_id,order_id,order_line_id) REFERENCES ecommerce_order_lines(business_id,store_id,order_id,id)
      );
      CREATE INDEX ecommerce_return_commitments ON ecommerce_return_lines(business_id,store_id,order_id,order_line_id);

      CREATE TABLE ecommerce_receipt_dispositions (
        id uuid PRIMARY KEY,
        business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        return_id uuid NOT NULL, return_line_id uuid NOT NULL,
        order_version bigint NOT NULL CHECK(order_version>0),
        actor_id bigint NOT NULL, actor_role text NOT NULL,
        occurred_at timestamptz NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        operation text NOT NULL CHECK(operation IN ('receive','resolve_inspection','reject_remaining')),
        quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99),
        disposition text NOT NULL CHECK(disposition IN ('restock','write_off','inspection_pending','rejected')),
        inventory_blocked boolean NOT NULL, observed_unit text NOT NULL,
        reason varchar(500), effect_id uuid UNIQUE,
        CHECK(occurred_at<=recorded_at AND isfinite(occurred_at)),
        CHECK((operation='receive')=(reason IS NULL)),
        CHECK((disposition='rejected')=(operation='reject_remaining')),
        CHECK(disposition<>'inspection_pending' OR operation='receive'),
        CHECK(NOT inventory_blocked OR disposition='inspection_pending'),
        CHECK((disposition='restock')=(effect_id IS NOT NULL) AND (effect_id IS NULL OR effect_id=id)),
        UNIQUE(order_id,order_version,return_line_id),
        FOREIGN KEY(business_id,store_id,order_id,return_id,return_line_id)
          REFERENCES ecommerce_return_lines(business_id,store_id,order_id,return_id,id),
        FOREIGN KEY(store_id,effect_id) REFERENCES ecommerce_inventory_effects(store_id,receipt_disposition_id)
      );
      CREATE INDEX ecommerce_receipt_history ON ecommerce_receipt_dispositions(return_id,occurred_at DESC);
      CREATE TRIGGER ecommerce_receipt_history_guard BEFORE UPDATE OR DELETE ON ecommerce_receipt_dispositions
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();

      CREATE FUNCTION ecommerce_guard_return() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='UPDATE' AND TG_TABLE_NAME='ecommerce_returns' THEN
          IF OLD.state<>'closed' AND (to_jsonb(OLD)-ARRAY['state','closed_at','closed_by','closure_role','closure_reason'])
            =(to_jsonb(NEW)-ARRAY['state','closed_at','closed_by','closure_role','closure_reason'])
          THEN RETURN NEW; END IF;
        ELSIF TG_OP='UPDATE' THEN
          IF NEW.received>=OLD.received AND NEW.rejected>=OLD.rejected AND NEW.restocked>=OLD.restocked
            AND NEW.written_off>=OLD.written_off
            AND (to_jsonb(OLD)-ARRAY['received','rejected','restocked','written_off','inspection_pending'])
              =(to_jsonb(NEW)-ARRAY['received','rejected','restocked','written_off','inspection_pending'])
            AND EXISTS (SELECT FROM ecommerce_returns WHERE id=NEW.return_id AND state<>'closed')
          THEN RETURN NEW; END IF;
        END IF;
        RAISE EXCEPTION 'ecommerce:return_immutable';
      END $guard$;
      CREATE TRIGGER ecommerce_returns_guard BEFORE UPDATE OR DELETE ON ecommerce_returns
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_return();
      CREATE TRIGGER ecommerce_return_lines_guard BEFORE UPDATE OR DELETE ON ecommerce_return_lines
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_return();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_returns IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT FROM ecommerce_returns)
          THEN RAISE EXCEPTION 'ecommerce:return_rollback_would_lose_evidence'; END IF;
      END $guard$;
      DROP TABLE ecommerce_receipt_dispositions,ecommerce_return_lines,ecommerce_returns;
      DROP FUNCTION ecommerce_guard_return();
    `);
  }
}
