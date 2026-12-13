import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceSettlements1794510000000 implements MigrationInterface {
  name = 'CreateEcommerceSettlements1794510000000';

  private constraints(expand: boolean) {
    return `
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK(capability IN
        ('store:read','store:manage','catalog:write','catalog:publish','inventory:read',
         'orders:read','orders:read_private','orders:fulfill','orders:cancel','payments:read',
         'returns:manage','inventory:restock','refunds:manage','refunds:reconcile'
         ${expand ? ",'finance:read','settlements:import','settlements:resolve','finance:export'" : ''}));
      ALTER TABLE ecommerce_store_audit DROP CONSTRAINT ck_ecommerce_store_audit_resource,
        ADD CONSTRAINT ck_ecommerce_store_audit_resource CHECK(resource_type IN
          ('store','domain','staff','listing','collection','order'${expand ? ",'settlement'" : ''}));
    `;
  }

  async up(runner: QueryRunner) {
    await runner.query(this.constraints(true));
    await runner.query(`
      CREATE TABLE ecommerce_settlement_imports (
        id uuid PRIMARY KEY, business_id uuid NOT NULL,store_id uuid NOT NULL,connection_id uuid NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),credential_generation integer NOT NULL,
        actor_id bigint NOT NULL, format_version varchar(32) NOT NULL, detected_version text,
        file_hash char(64) NOT NULL, file_bytes integer NOT NULL CHECK(file_bytes BETWEEN 1 AND 1048576),
        source text NOT NULL DEFAULT 'lab_csv' CHECK(source='lab_csv'),
        version bigint NOT NULL DEFAULT 1, status text NOT NULL DEFAULT 'queued'
          CHECK(status IN ('queued','parsing','applied','applied_with_issues','failed')),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(), lease_until timestamptz, finished_at timestamptz,
        window_from timestamptz,window_to timestamptz, headers text[],counts jsonb,error text,
        currencies text[],expires_at timestamptz NOT NULL DEFAULT clock_timestamp()+interval '24 hours',
        UNIQUE(business_id,store_id,connection_id,environment,id),
        FOREIGN KEY(business_id,store_id) REFERENCES ecommerce_stores(business_id,id)
      );
      CREATE UNIQUE INDEX ecommerce_settlement_file ON ecommerce_settlement_imports
        (business_id,store_id,connection_id,environment,file_hash) WHERE status<>'failed';
      CREATE INDEX ecommerce_settlement_queue ON ecommerce_settlement_imports(created_at,id)
        WHERE status IN ('queued','parsing');
      CREATE INDEX ecommerce_settlement_import_page ON ecommerce_settlement_imports(business_id,store_id,created_at DESC,id DESC);
      CREATE TABLE ecommerce_settlement_sources (
        import_id uuid PRIMARY KEY REFERENCES ecommerce_settlement_imports(id),
        sealed bytea NOT NULL, expires_at timestamptz NOT NULL
      );
      CREATE INDEX ecommerce_settlement_retention ON ecommerce_settlement_sources(expires_at);
      CREATE TABLE ecommerce_settlement_entries (
        id uuid PRIMARY KEY, business_id uuid NOT NULL,store_id uuid NOT NULL,connection_id uuid NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'), import_id uuid NOT NULL,
        fingerprint char(64) NOT NULL, entry_key text NOT NULL,batch_id text NOT NULL,
        kind text NOT NULL CHECK(kind IN ('capture','refund','reversal','adjustment','payout')),
        provider_id text, currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
        amount bigint NOT NULL CHECK(kind='adjustment' OR amount>0),
        fee bigint CHECK(fee>=0), withholding bigint CHECK(withholding>=0), net bigint,
        occurred_at timestamptz NOT NULL,posted_at timestamptz NOT NULL,order_id uuid,
        match_kind text NOT NULL CHECK(match_kind IN
          ('matched','unmatched_provider','amount_mismatch','currency_mismatch','unverified')),
        UNIQUE(business_id,store_id,connection_id,environment,entry_key),
        UNIQUE(business_id,store_id,connection_id,environment,fingerprint),
        UNIQUE(business_id,store_id,connection_id,environment,id),
        FOREIGN KEY(business_id,store_id,connection_id,environment,import_id)
          REFERENCES ecommerce_settlement_imports(business_id,store_id,connection_id,environment,id),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id)
      );
      CREATE UNIQUE INDEX ecommerce_settlement_remote ON ecommerce_settlement_entries
        (business_id,store_id,connection_id,environment,kind,provider_id)
        WHERE provider_id IS NOT NULL AND kind IN ('capture','refund','reversal');
      CREATE UNIQUE INDEX ecommerce_settlement_payout ON ecommerce_settlement_entries
        (business_id,store_id,connection_id,environment,batch_id) WHERE kind='payout';
      CREATE INDEX ecommerce_settlement_batch ON ecommerce_settlement_entries
        (business_id,store_id,connection_id,environment,batch_id);
      CREATE INDEX ecommerce_settlement_posted ON ecommerce_settlement_entries(business_id,store_id,posted_at,id);
      CREATE INDEX ecommerce_settlement_order ON ecommerce_settlement_entries(business_id,store_id,order_id,kind,provider_id);
      CREATE INDEX ecommerce_settlement_import ON ecommerce_settlement_entries(import_id);
      CREATE FUNCTION ecommerce_guard_settlement_fact() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='UPDATE' AND (OLD.order_id IS NULL OR OLD.order_id=NEW.order_id)
          AND (to_jsonb(OLD)-ARRAY['order_id','match_kind'])=(to_jsonb(NEW)-ARRAY['order_id','match_kind'])
        THEN RETURN NEW; END IF;
        RAISE EXCEPTION 'ecommerce:immutable_settlement_fact';
      END $guard$;
      CREATE TRIGGER ecommerce_settlement_fact BEFORE UPDATE OR DELETE ON ecommerce_settlement_entries
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_settlement_fact();
      CREATE TABLE ecommerce_settlement_rows (
        import_id uuid NOT NULL REFERENCES ecommerce_settlement_imports(id), line integer NOT NULL,
        fingerprint char(64) NOT NULL,entry_id uuid REFERENCES ecommerce_settlement_entries(id),
        match_kind text NOT NULL,error text,observed jsonb,PRIMARY KEY(import_id,line)
      );
      CREATE TRIGGER ecommerce_settlement_row_history BEFORE UPDATE OR DELETE ON ecommerce_settlement_rows
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      CREATE TABLE ecommerce_reconciliation_cases (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL,store_id uuid NOT NULL,
        connection_id uuid NOT NULL,environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        import_id uuid NOT NULL,line integer,entry_id uuid,order_id uuid,
        case_kind text NOT NULL CHECK(case_kind IN
          ('unmatched_provider','unmatched_local','amount_mismatch','currency_mismatch','unverified','duplicate')),
        kind text,provider_id text,expected_amount numeric,expected_currency text,observed_amount bigint,observed_currency text,
        version bigint NOT NULL DEFAULT 1,status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved')),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),last_observation text,
        FOREIGN KEY(business_id,store_id,connection_id,environment,import_id)
          REFERENCES ecommerce_settlement_imports(business_id,store_id,connection_id,environment,id),
        FOREIGN KEY(business_id,store_id,connection_id,environment,entry_id)
          REFERENCES ecommerce_settlement_entries(business_id,store_id,connection_id,environment,id),
        FOREIGN KEY(import_id,line) REFERENCES ecommerce_settlement_rows(import_id,line),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id),
        UNIQUE(import_id,line)
      );
      CREATE UNIQUE INDEX ecommerce_reconciliation_missing ON ecommerce_reconciliation_cases
        (business_id,store_id,connection_id,environment,kind,provider_id) WHERE case_kind='unmatched_local';
      CREATE INDEX ecommerce_reconciliation_page ON ecommerce_reconciliation_cases(business_id,store_id,created_at DESC,id DESC);
      CREATE INDEX ecommerce_reconciliation_order ON ecommerce_reconciliation_cases(business_id,store_id,order_id);
      CREATE TABLE ecommerce_reconciliation_decisions (
        case_id uuid NOT NULL REFERENCES ecommerce_reconciliation_cases(id), version bigint NOT NULL,actor_id bigint NOT NULL,
        decision text NOT NULL CHECK(decision IN ('reobserve','verified_match','external_resolution')),
        observation text NOT NULL,reason varchar(500) NOT NULL,evidence_reference varchar(128),
        observed_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(case_id,version),
        CHECK(decision='reobserve' OR evidence_reference IS NOT NULL)
      );
      CREATE TRIGGER ecommerce_reconciliation_history BEFORE UPDATE OR DELETE ON ecommerce_reconciliation_decisions
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      CREATE INDEX ecommerce_capture_recorded ON ecommerce_fintoc_captures(recorded_at,attempt_id);
      CREATE INDEX ecommerce_refund_recorded ON ecommerce_refund_ledger(business_id,store_id,recorded_at,refund_id);
      CREATE INDEX ecommerce_financial_attempts ON ecommerce_payment_attempts(business_id,store_id,created_at,id);
      CREATE INDEX ecommerce_financial_refunds ON ecommerce_refunds(business_id,store_id,created_at,id);
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_settlement_imports,ecommerce_store_grants,ecommerce_store_audit IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT FROM ecommerce_settlement_imports)
          OR EXISTS(SELECT FROM ecommerce_store_audit WHERE resource_type='settlement')
          OR EXISTS(SELECT FROM ecommerce_store_grants WHERE capability IN
            ('finance:read','settlements:import','settlements:resolve','finance:export'))
        THEN RAISE EXCEPTION 'ecommerce:settlement_rollback_would_lose_evidence'; END IF;
      END $guard$;
      DROP TABLE ecommerce_reconciliation_decisions,ecommerce_reconciliation_cases,ecommerce_settlement_rows,
        ecommerce_settlement_entries,ecommerce_settlement_sources,ecommerce_settlement_imports;
      DROP FUNCTION ecommerce_guard_settlement_fact();
      DROP INDEX ecommerce_capture_recorded,ecommerce_refund_recorded,ecommerce_financial_attempts,ecommerce_financial_refunds;
    `);
    await runner.query(this.constraints(false));
  }
}
