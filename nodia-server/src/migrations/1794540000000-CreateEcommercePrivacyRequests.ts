import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommercePrivacyRequests1794540000000 implements MigrationInterface {
  name = 'CreateEcommercePrivacyRequests1794540000000';

  private expandPolicy(enabled: boolean) {
    return `
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK(capability IN
          ('store:read','store:manage','catalog:write','catalog:publish','inventory:read',
           'orders:read','orders:read_private','orders:fulfill','orders:cancel','payments:read',
           'returns:manage','inventory:restock','refunds:manage','refunds:reconcile',
           'finance:read','settlements:import','settlements:resolve','finance:export',
           'notifications:read','notifications:resend','fiscal:read','fiscal:register'${enabled ? ",'privacy:manage'" : ''}));
      ALTER TABLE ecommerce_store_audit DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource CHECK(resource_type IN
          ('store','domain','staff','listing','collection','order','settlement'${enabled ? ",'privacy_request'" : ''}));
    `;
  }

  async up(runner: QueryRunner) {
    await runner.query(this.expandPolicy(true));
    await runner.query(`
      CREATE TABLE ecommerce_privacy_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL, store_id uuid NOT NULL,
        subject_reference uuid NOT NULL, responsible_id bigint NOT NULL,
        kind text NOT NULL CHECK(kind IN ('access','correction','restriction','deletion','pseudonymization')),
        state text NOT NULL DEFAULT 'received'
          CHECK(state IN ('received','verified','in_review','decision_recorded','closed')),
        decision text CHECK(decision IN ('proceed','retain','decline')),
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), due_at timestamptz NOT NULL,
        version bigint NOT NULL DEFAULT 1 CHECK(version BETWEEN 1 AND 5),
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        CHECK((state IN ('decision_recorded','closed')) = (decision IS NOT NULL)),
        CHECK(state <> 'closed' OR decision IN ('retain','decline')),
        CHECK((state,version) IN (('received',1),('verified',2),('in_review',3),('decision_recorded',4),('closed',5))),
        UNIQUE(business_id,store_id,subject_reference),
        UNIQUE(business_id,store_id,id),
        FOREIGN KEY(business_id,store_id) REFERENCES ecommerce_stores(business_id,id)
      );
      CREATE INDEX ecommerce_privacy_requests_page ON ecommerce_privacy_requests(business_id,store_id,recorded_at DESC,id DESC);
      CREATE INDEX ecommerce_privacy_requests_state_page
        ON ecommerce_privacy_requests(business_id,store_id,state,recorded_at DESC,id DESC);
      CREATE INDEX ecommerce_privacy_requests_kind_page
        ON ecommerce_privacy_requests(business_id,store_id,kind,recorded_at DESC,id DESC);
      CREATE TABLE ecommerce_privacy_request_events (
        business_id uuid NOT NULL, store_id uuid NOT NULL, request_id uuid NOT NULL, version bigint NOT NULL,
        actor_id bigint NOT NULL, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        action text NOT NULL, reason text, method text, decision text, evidence_reference uuid,
        PRIMARY KEY(request_id,version),
        CHECK((action,version) IN (('register',1),('verify',2),('review',3),('decide',4),('close',5))),
        CHECK((action='register') = (reason IS NULL) AND (action='register') = (evidence_reference IS NULL)),
        CHECK((action='verify') = (method IS NOT NULL) AND method IN ('confirmed_channel','verified_support_record')
          OR (action<>'verify' AND method IS NULL)),
        CHECK((action='decide') = (decision IS NOT NULL)),
        CHECK(action='register' OR (action,reason) IN (('verify','identity_attested'),
          ('review','scope_review'),('close','decision_communicated')) OR
          (action='decide' AND (decision,reason) IN
           (('proceed','scope_confirmed'),('retain','retention_basis'),('decline','outside_scope')))),
        FOREIGN KEY(business_id,store_id,request_id) REFERENCES ecommerce_privacy_requests(business_id,store_id,id)
      );
      CREATE TRIGGER ecommerce_privacy_event_history BEFORE UPDATE OR DELETE ON ecommerce_privacy_request_events
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_store_grants,ecommerce_store_audit,ecommerce_privacy_requests,ecommerce_privacy_request_events
        IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM ecommerce_privacy_requests)
          OR EXISTS (SELECT 1 FROM ecommerce_store_grants WHERE capability='privacy:manage')
          OR EXISTS (SELECT 1 FROM ecommerce_store_audit WHERE resource_type='privacy_request') THEN
          RAISE EXCEPTION 'ecommerce:privacy_rollback_would_lose_evidence';
        END IF;
      END $$;
      DROP TABLE ecommerce_privacy_request_events,ecommerce_privacy_requests;
    `);
    await runner.query(this.expandPolicy(false));
  }
}
