import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceNotifications1794530000000 implements MigrationInterface {
  name = 'CreateEcommerceNotifications1794530000000';

  private grants(expand: boolean) {
    return `
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK(capability IN
        ('store:read','store:manage','catalog:write','catalog:publish','inventory:read',
         'orders:read','orders:read_private','orders:fulfill','orders:cancel','payments:read',
         'returns:manage','inventory:restock','refunds:manage','refunds:reconcile',
         'finance:read','settlements:import','settlements:resolve','finance:export'
         ${expand ? ",'notifications:read','notifications:resend','fiscal:read','fiscal:register'" : ''}));
    `;
  }

  async up(runner: QueryRunner) {
    await runner.query(this.grants(true));
    await runner.query(`
      CREATE TYPE ecommerce_mail_status AS ENUM('queued','sending','submitted','uncertain','delivered','failed','bounced');
      CREATE TABLE ecommerce_notifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        kind text NOT NULL CHECK(kind IN ('order_confirmed','payment_review','dispatched','ready_for_pickup',
          'delivered','cancelled','refund_confirmed')),
        source_event_id uuid NOT NULL, occurred_at timestamptz NOT NULL,
        recipient_key bytea NOT NULL CHECK(octet_length(recipient_key) IN (0,32)),
        status ecommerce_mail_status NOT NULL DEFAULT 'queued', reason varchar(48), version bigint NOT NULL DEFAULT 1,
        attempts integer NOT NULL DEFAULT 0, observations integer NOT NULL DEFAULT 0, delivered_at timestamptz,
        job_id uuid NOT NULL DEFAULT gen_random_uuid(), next_observation_at timestamptz DEFAULT clock_timestamp(),
        CHECK((status='delivered')=(delivered_at IS NOT NULL)),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id),
        UNIQUE(business_id,store_id,order_id,source_event_id,kind,recipient_key)
      );
      CREATE INDEX ecommerce_notice_history ON ecommerce_notifications(business_id,store_id,order_id,occurred_at DESC,id DESC);
      CREATE INDEX ecommerce_notice_due ON ecommerce_notifications(next_observation_at,id) WHERE next_observation_at IS NOT NULL;
      CREATE INDEX ecommerce_notice_suppression ON ecommerce_notifications(business_id,store_id,recipient_key) WHERE status='bounced';

      CREATE TABLE ecommerce_notification_jobs (
        id uuid PRIMARY KEY, notification_id uuid NOT NULL REFERENCES ecommerce_notifications(id),
        status ecommerce_mail_status NOT NULL DEFAULT 'queued', reason varchar(48),
        actor_id bigint, resend_reason varchar(500), created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(), account_id uuid,
        sender varchar(254), reply_to varchar(254), bounce varchar(254), locale text CHECK(locale IN ('es','en')),
        template text, brand text, access_expires_at timestamptz, message_digest char(64), observation_digest char(64),
        CHECK((actor_id IS NULL)=(resend_reason IS NULL)), UNIQUE(notification_id,id)
      );
      ALTER TABLE ecommerce_notifications ADD CONSTRAINT ecommerce_current_notice_job
        FOREIGN KEY(id,job_id) REFERENCES ecommerce_notification_jobs(notification_id,id) DEFERRABLE INITIALLY DEFERRED;

      -- Only future facts enter the queue. A missing historical contact must never block the order.
      CREATE FUNCTION ecommerce_queue_notification() RETURNS trigger LANGUAGE plpgsql AS $queue$
      DECLARE
        oid_order uuid; source uuid; event_kind text; happened timestamptz;
      BEGIN
        IF TG_TABLE_NAME='ecommerce_order_notices' THEN
          SELECT order_id,id,CASE WHEN kind='collected' THEN 'delivered' ELSE kind END,occurred_at
            INTO oid_order,source,event_kind,happened FROM ecommerce_order_events
            WHERE order_id=NEW.order_id AND version=NEW.version;
        ELSIF TG_TABLE_NAME='ecommerce_fintoc_effects' THEN
          SELECT order_id,effect_id,'order_confirmed',NEW.created_at INTO oid_order,source,event_kind,happened
            FROM ecommerce_fintoc_dispatches WHERE effect_id=NEW.effect_id;
        ELSE
          oid_order:=NEW.order_id; source:=NEW.effect_id; event_kind:='payment_review'; happened:=clock_timestamp();
        END IF;
        WITH queued AS (
          INSERT INTO ecommerce_notifications(business_id,store_id,order_id,kind,source_event_id,occurred_at,recipient_key)
            SELECT business_id,store_id,id,event_kind,source,happened,coalesce(contact_email_digest,''::bytea)
            FROM ecommerce_orders WHERE id=oid_order ON CONFLICT DO NOTHING RETURNING id,job_id
        ) INSERT INTO ecommerce_notification_jobs(id,notification_id) SELECT job_id,id FROM queued;
        RETURN NEW;
      END $queue$;
      CREATE TRIGGER ecommerce_queue_transition AFTER INSERT ON ecommerce_order_notices FOR EACH ROW
        WHEN (NEW.kind IN ('dispatched','delivered','collected','ready_for_pickup','cancelled','refund_confirmed'))
        EXECUTE FUNCTION ecommerce_queue_notification();
      CREATE TRIGGER ecommerce_queue_confirmation AFTER INSERT ON ecommerce_fintoc_effects FOR EACH ROW
        WHEN (NEW.kind='order_notice') EXECUTE FUNCTION ecommerce_queue_notification();
      CREATE TRIGGER ecommerce_queue_review AFTER UPDATE OF status ON ecommerce_fintoc_dispatches FOR EACH ROW
        WHEN (NEW.status='review' AND OLD.status<>'review') EXECUTE FUNCTION ecommerce_queue_notification();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_notifications, ecommerce_store_grants IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_notifications) OR EXISTS(SELECT FROM ecommerce_store_grants
          WHERE capability IN ('notifications:read','notifications:resend','fiscal:read','fiscal:register')) THEN
          RAISE EXCEPTION 'ecommerce:notification_rollback_would_lose_evidence';
        END IF;
      END $$;
      DROP TRIGGER ecommerce_queue_transition ON ecommerce_order_notices;
      DROP TRIGGER ecommerce_queue_confirmation ON ecommerce_fintoc_effects;
      DROP TRIGGER ecommerce_queue_review ON ecommerce_fintoc_dispatches;
      DROP FUNCTION ecommerce_queue_notification();
      DROP TABLE ecommerce_notifications,ecommerce_notification_jobs;
      DROP TYPE ecommerce_mail_status;
    `);
    await runner.query(this.grants(false));
  }
}
