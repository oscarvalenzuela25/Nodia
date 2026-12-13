import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceFulfillments1794480000000 implements MigrationInterface {
  name = 'CreateEcommerceFulfillments1794480000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK(capability IN
        ('store:read','store:manage','catalog:write','catalog:publish','inventory:read',
         'orders:read','orders:read_private','orders:fulfill','orders:cancel','payments:read'));
      ALTER TABLE ecommerce_store_audit DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource CHECK(resource_type IN
          ('store','domain','staff','listing','collection','order'));
      ALTER TABLE ecommerce_orders DROP CONSTRAINT ecommerce_orders_status_check,
        ADD CONSTRAINT ecommerce_orders_status_check CHECK(status IN
          ('pending_payment','confirmed','closed','cancellation_pending','cancelled','attention_required')),
        ADD COLUMN contact_email_key bytea CHECK(octet_length(contact_email_key)=32),
        ADD COLUMN contact_email_digest bytea CHECK(octet_length(contact_email_digest)=32);
      CREATE INDEX ecommerce_order_key ON ecommerce_orders(business_id,store_id,contact_email_key);
      CREATE INDEX ecommerce_order_unindexed ON ecommerce_orders(business_id,store_id)
        WHERE contact_email_digest IS NULL OR contact_email_key IS NULL;
      CREATE INDEX ecommerce_order_page ON ecommerce_orders(business_id,store_id,created_at DESC,id DESC);
      CREATE INDEX ecommerce_order_state_page ON ecommerce_orders(business_id,store_id,status,created_at DESC,id DESC);
      CREATE INDEX ecommerce_order_email_page ON ecommerce_orders(business_id,store_id,contact_email_digest,created_at DESC,id DESC)
        WHERE contact_email_digest IS NOT NULL;
      CREATE UNIQUE INDEX ecommerce_attempt_order ON ecommerce_payment_attempts(business_id,store_id,order_id);

      CREATE TABLE ecommerce_fulfillments (
        business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid PRIMARY KEY, location_id uuid NOT NULL,
        kind text NOT NULL CHECK(kind IN ('shipping','pickup')), delivery_option_id uuid NOT NULL, pickup_point_id uuid,
        promise jsonb NOT NULL CHECK(jsonb_typeof(promise)='object' AND promise ?& ARRAY['startsAt','endsAt','timeZone']),
        state text NOT NULL CHECK(state IN ('unfulfilled','preparing','dispatched','delivered','ready_for_pickup','collected','cancelled')),
        carrier varchar(80), tracking_code varchar(80), tracking_url varchar(512),
        source text NOT NULL CHECK(source IN ('checkout','backfill')), updated_at timestamptz NOT NULL,
        CHECK((kind='pickup')=(pickup_point_id IS NOT NULL)),
        CHECK((kind='shipping' AND state NOT IN ('ready_for_pickup','collected')) OR
              (kind='pickup' AND state NOT IN ('dispatched','delivered'))),
        CHECK((state IN ('dispatched','delivered') AND carrier IS NOT NULL AND tracking_code IS NOT NULL) OR
          (state NOT IN ('dispatched','delivered') AND carrier IS NULL AND tracking_code IS NULL AND tracking_url IS NULL)),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id),
        FOREIGN KEY(business_id,location_id) REFERENCES ecommerce_inventory_locations(business_id,id)
      );
      CREATE INDEX ecommerce_fulfillment_state ON ecommerce_fulfillments(business_id,store_id,state,order_id);
      CREATE FUNCTION ecommerce_seed_fulfillment(o ecommerce_orders, origin text) RETURNS void LANGUAGE sql AS $seed$
        INSERT INTO ecommerce_fulfillments(business_id,store_id,order_id,location_id,kind,delivery_option_id,
          pickup_point_id,promise,state,source,updated_at)
        SELECT o.business_id,o.store_id,o.id,o.location_id,d->>'kind',(d->>'deliveryOptionId')::uuid,
          (d->>'pickupPointId')::uuid,d->'promise',
          CASE WHEN o.status='cancelled' THEN 'cancelled' ELSE 'unfulfilled' END,origin,o.created_at
        FROM (SELECT o.snapshot#>'{summary,delivery}' AS d) x
      $seed$;
      SELECT ecommerce_seed_fulfillment(o,'backfill') FROM ecommerce_orders o;
      CREATE FUNCTION ecommerce_fulfillment_on_order() RETURNS trigger LANGUAGE plpgsql AS $seed$
      BEGIN
        PERFORM ecommerce_seed_fulfillment(NEW,'checkout');
        RETURN NEW;
      END $seed$;
      CREATE TRIGGER ecommerce_seed_order AFTER INSERT ON ecommerce_orders
        FOR EACH ROW EXECUTE FUNCTION ecommerce_fulfillment_on_order();

      CREATE FUNCTION ecommerce_guard_fulfillment() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='UPDATE' AND (NEW.business_id,NEW.store_id,NEW.order_id,NEW.location_id,NEW.kind,NEW.delivery_option_id,
          NEW.pickup_point_id,NEW.promise,NEW.source) IS NOT DISTINCT FROM
          (OLD.business_id,OLD.store_id,OLD.order_id,OLD.location_id,OLD.kind,OLD.delivery_option_id,
          OLD.pickup_point_id,OLD.promise,OLD.source)
          AND ((OLD.state='unfulfilled' AND NEW.state IN ('preparing','cancelled'))
            OR (OLD.state='preparing' AND NEW.state IN ('dispatched','ready_for_pickup','cancelled'))
            OR (OLD.state='ready_for_pickup' AND NEW.state IN ('collected','cancelled'))
            OR (OLD.state='dispatched' AND NEW.state='delivered' AND
              (OLD.carrier,OLD.tracking_code,OLD.tracking_url) IS NOT DISTINCT FROM (NEW.carrier,NEW.tracking_code,NEW.tracking_url)))
        THEN RETURN NEW; END IF;
        RAISE EXCEPTION 'ecommerce:invalid_fulfillment_change';
      END $guard$;
      CREATE TRIGGER ecommerce_fulfillment_guard BEFORE UPDATE OR DELETE ON ecommerce_fulfillments
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_fulfillment();

      CREATE TABLE ecommerce_order_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        version bigint NOT NULL CHECK(version>0), kind text NOT NULL CHECK(kind IN
          ('preparing','dispatched','delivered','ready_for_pickup','collected','cancellation_pending','cancelled')),
        actor_id bigint, actor_role text NOT NULL, occurred_at timestamptz NOT NULL,
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), details jsonb NOT NULL DEFAULT '{}'::jsonb,
        CHECK(occurred_at<=recorded_at AND jsonb_typeof(details)='object'),
        CHECK((actor_id IS NULL)=(actor_role='system')),
        UNIQUE(business_id,store_id,order_id,version,kind), UNIQUE(order_id,version),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id)
      );
      CREATE TRIGGER ecommerce_event_history BEFORE UPDATE OR DELETE ON ecommerce_order_events
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      CREATE TABLE ecommerce_order_notices (
        business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL, version bigint NOT NULL, kind text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(order_id,version),
        FOREIGN KEY(business_id,store_id,order_id,version,kind)
          REFERENCES ecommerce_order_events(business_id,store_id,order_id,version,kind)
      );
      CREATE FUNCTION ecommerce_enqueue_order_notice() RETURNS trigger LANGUAGE plpgsql AS $notice$
      BEGIN
        INSERT INTO ecommerce_order_notices(business_id,store_id,order_id,version,kind)
          VALUES(NEW.business_id,NEW.store_id,NEW.order_id,NEW.version,NEW.kind);
        RETURN NEW;
      END $notice$;
      CREATE TRIGGER ecommerce_event_notice AFTER INSERT ON ecommerce_order_events
        FOR EACH ROW EXECUTE FUNCTION ecommerce_enqueue_order_notice();

      -- Asynchronous negative settlement shares the timeline with manual cancellation.
      CREATE FUNCTION ecommerce_finish_cancelled_order() RETURNS trigger LANGUAGE plpgsql AS $cancel$
      BEGIN
        UPDATE ecommerce_fulfillments SET state='cancelled',updated_at=clock_timestamp()
          WHERE order_id=NEW.id AND state<>'cancelled';
        IF FOUND OR OLD.status='cancellation_pending' THEN
          INSERT INTO ecommerce_order_events(business_id,store_id,order_id,version,kind,actor_role,occurred_at)
            VALUES(NEW.business_id,NEW.store_id,NEW.id,NEW.version,'cancelled','system',clock_timestamp());
        END IF;
        RETURN NEW;
      END $cancel$;
      CREATE TRIGGER ecommerce_cancelled_order AFTER UPDATE OF status ON ecommerce_orders FOR EACH ROW
        WHEN (NEW.status='cancelled' AND OLD.status<>'cancelled') EXECUTE FUNCTION ecommerce_finish_cancelled_order();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_orders,ecommerce_fulfillments,ecommerce_order_events,ecommerce_store_grants IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT FROM ecommerce_order_events)
         OR EXISTS(SELECT FROM ecommerce_orders WHERE contact_email_digest IS NOT NULL OR contact_email_key IS NOT NULL OR status IN ('closed','cancellation_pending'))
         OR EXISTS(SELECT FROM ecommerce_store_audit WHERE resource_type='order')
         OR EXISTS(SELECT FROM ecommerce_store_grants WHERE capability LIKE 'orders:%' OR capability='payments:read')
        THEN RAISE EXCEPTION 'ecommerce:fulfillment_rollback_would_lose_evidence'; END IF;
      END $guard$;
      DROP TRIGGER ecommerce_cancelled_order ON ecommerce_orders;
      DROP TRIGGER ecommerce_seed_order ON ecommerce_orders;
      DROP TABLE ecommerce_order_notices,ecommerce_order_events,ecommerce_fulfillments;
      DROP FUNCTION ecommerce_finish_cancelled_order(),ecommerce_enqueue_order_notice(),ecommerce_guard_fulfillment(),
        ecommerce_fulfillment_on_order(),ecommerce_seed_fulfillment(ecommerce_orders,text);
      DROP INDEX ecommerce_order_key,ecommerce_order_unindexed,ecommerce_attempt_order,ecommerce_order_page,ecommerce_order_state_page,ecommerce_order_email_page;
      ALTER TABLE ecommerce_orders DROP COLUMN contact_email_key, DROP COLUMN contact_email_digest, DROP CONSTRAINT ecommerce_orders_status_check,
        ADD CONSTRAINT ecommerce_orders_status_check CHECK(status IN ('pending_payment','confirmed','cancelled','attention_required'));
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK(capability IN
          ('store:read','store:manage','catalog:write','catalog:publish','inventory:read'));
      ALTER TABLE ecommerce_store_audit DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource CHECK(resource_type IN ('store','domain','staff','listing','collection'));
    `);
  }
}
