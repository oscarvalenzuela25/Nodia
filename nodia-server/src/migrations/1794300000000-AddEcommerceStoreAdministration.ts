import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEcommerceStoreAdministration1794300000000 implements MigrationInterface {
  name = 'AddEcommerceStoreAdministration1794300000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_store_grants (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        user_id bigint NOT NULL,
        capability varchar(50) NOT NULL,
        granted_by bigint NOT NULL,
        granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (store_id,user_id,capability),
        CONSTRAINT ck_ecommerce_store_grants_capability CHECK (capability IN ('store:read', 'store:manage')),
        CONSTRAINT fk_ecommerce_store_grants_store FOREIGN KEY (business_id,store_id)
          REFERENCES ecommerce_stores (business_id,id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_store_grants_collaborator FOREIGN KEY (business_id,user_id)
          REFERENCES business_collaborators (business_id,user_id) ON DELETE CASCADE,
        CONSTRAINT fk_ecommerce_store_grants_actor FOREIGN KEY (granted_by)
          REFERENCES users (id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_store_grants_scope ON ecommerce_store_grants (business_id,user_id,store_id);

      CREATE TABLE ecommerce_store_audit (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        actor_id bigint,
        action varchar(64) NOT NULL,
        resource_type varchar(24) NOT NULL,
        resource_id varchar(64) NOT NULL,
        version bigint NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        changes jsonb NOT NULL,
        CONSTRAINT ck_ecommerce_store_audit_resource CHECK (resource_type IN ('store', 'domain', 'staff')),
        CONSTRAINT ck_ecommerce_store_audit_version CHECK (version > 0),
        CONSTRAINT ck_ecommerce_store_audit_changes CHECK (jsonb_typeof(changes) = 'object'),
        CONSTRAINT fk_ecommerce_store_audit_store FOREIGN KEY (business_id,store_id)
          REFERENCES ecommerce_stores (business_id,id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_store_audit_store ON ecommerce_store_audit (store_id,occurred_at,id);

      CREATE TABLE ecommerce_routing_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        reason varchar(32) NOT NULL,
        hosts varchar(253)[] NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT ck_ecommerce_routing_events_reason CHECK (reason IN ('store_state', 'canonical_changed', 'domain_activated', 'domain_revoked')),
        CONSTRAINT fk_ecommerce_routing_events_store FOREIGN KEY (business_id,store_id)
          REFERENCES ecommerce_stores (business_id,id) ON DELETE RESTRICT
      );
      CREATE INDEX idx_ecommerce_routing_events_store ON ecommerce_routing_events (store_id,occurred_at,id);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_store_grants, ecommerce_store_audit, ecommerce_routing_events IN ACCESS EXCLUSIVE MODE;
    `);
    const [state]: { hasData: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_store_grants)
        OR EXISTS (SELECT 1 FROM ecommerce_store_audit)
        OR EXISTS (SELECT 1 FROM ecommerce_routing_events) AS "hasData"
    `);
    if (state?.hasData !== false) throw new Error('ecommerce:administration_rollback_would_lose_data');
    await runner.query('DROP TABLE ecommerce_routing_events, ecommerce_store_audit, ecommerce_store_grants');
  }
}
