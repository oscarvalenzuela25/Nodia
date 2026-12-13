import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceRefunds1794500000000 implements MigrationInterface {
  name = 'CreateEcommerceRefunds1794500000000';

  private constraints(expand: boolean) {
    return `
      ALTER TABLE ecommerce_store_grants DROP CONSTRAINT ck_ecommerce_store_grants_capability,
        ADD CONSTRAINT ck_ecommerce_store_grants_capability CHECK(capability IN
        ('store:read','store:manage','catalog:write','catalog:publish','inventory:read',
         'orders:read','orders:read_private','orders:fulfill','orders:cancel','payments:read'
         ${expand ? ",'returns:manage','inventory:restock','refunds:manage','refunds:reconcile'" : ''}));
      ALTER TABLE ecommerce_order_events DROP CONSTRAINT ecommerce_order_events_kind_check,
        ADD CONSTRAINT ecommerce_order_events_kind_check CHECK(kind IN
          ('preparing','dispatched','delivered','ready_for_pickup','collected','cancellation_pending','cancelled'
          ${expand ? ",'return_opened','return_received','return_resolved','refund_requested','refund_pending','refund_confirmed','refund_failed','refund_uncertain'" : ''}));
    `;
  }

  async up(runner: QueryRunner) {
    await runner.query(this.constraints(true));
    await runner.query(`
      ALTER TABLE ecommerce_fintoc_refund_reads ADD COLUMN observed_amount bigint,
        ADD COLUMN observed_provider_id varchar(132);
      CREATE TABLE ecommerce_refund_quotes (
        id uuid PRIMARY KEY, business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        actor_id bigint NOT NULL, order_version bigint NOT NULL CHECK(order_version>0),
        return_id uuid, reason varchar(500) NOT NULL, include_shipping boolean NOT NULL,
        amount bigint NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency='CLP'),
        breakdown jsonb NOT NULL CHECK(jsonb_typeof(breakdown)='object'), fingerprint char(64) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(), expires_at timestamptz NOT NULL,
        UNIQUE(business_id,store_id,order_id,id,amount,currency),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id),
        FOREIGN KEY(business_id,store_id,order_id,return_id) REFERENCES ecommerce_returns(business_id,store_id,order_id,id)
      );
      CREATE INDEX ecommerce_refund_quote_scope ON ecommerce_refund_quotes(business_id,store_id,order_id);
      CREATE TRIGGER ecommerce_refund_quote_history BEFORE UPDATE OR DELETE ON ecommerce_refund_quotes
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();

      CREATE TABLE ecommerce_refunds (
        id uuid PRIMARY KEY, business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        attempt_id uuid NOT NULL, connection_id uuid NOT NULL, credential_generation integer NOT NULL,
        quote_id uuid NOT NULL UNIQUE, environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        payment_id varchar(131) NOT NULL, method text NOT NULL CHECK(method IN ('card','bank_transfer')),
        amount bigint NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency='CLP'),
        reference char(64) NOT NULL UNIQUE, status text NOT NULL DEFAULT 'requested'
          CHECK(status IN ('requested','submitting','pending','uncertain','confirmed','failed')),
        version bigint NOT NULL DEFAULT 1 CHECK(version>0),
        provider_refund_id varchar(132), observed_amount bigint, incident varchar(80),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(), updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CHECK(status NOT IN ('confirmed','failed') OR
          (provider_refund_id IS NOT NULL AND observed_amount IS NOT NULL AND observed_amount=amount)),
        UNIQUE(business_id,store_id,id), UNIQUE(business_id,store_id,order_id,id,amount,currency),
        UNIQUE(connection_id,environment,provider_refund_id),
        FOREIGN KEY(business_id,store_id,order_id,quote_id,amount,currency)
          REFERENCES ecommerce_refund_quotes(business_id,store_id,order_id,id,amount,currency),
        FOREIGN KEY(business_id,store_id,attempt_id,order_id)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,id,order_id),
        FOREIGN KEY(business_id,store_id,attempt_id,connection_id,credential_generation,environment)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,id,connection_id,credential_generation,environment),
        FOREIGN KEY(connection_id,environment,payment_id)
          REFERENCES ecommerce_fintoc_captures(connection_id,environment,payment_id)
      );
      CREATE INDEX ecommerce_refund_order ON ecommerce_refunds(business_id,store_id,order_id,created_at,id);
      CREATE INDEX ecommerce_refund_attempt ON ecommerce_refunds(attempt_id);
      CREATE FUNCTION ecommerce_guard_refund() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF TG_OP='UPDATE' AND OLD.status NOT IN ('confirmed','failed')
          AND NEW.version BETWEEN OLD.version AND OLD.version+1
          AND ((OLD.status='requested' AND NEW.status='submitting') OR
            (OLD.status<>'requested' AND NEW.status IN ('pending','uncertain','confirmed','failed')))
          AND (OLD.provider_refund_id IS NULL OR OLD.provider_refund_id=NEW.provider_refund_id)
          AND (to_jsonb(NEW)-ARRAY['status','version','provider_refund_id','observed_amount','incident','updated_at'])
            =(to_jsonb(OLD)-ARRAY['status','version','provider_refund_id','observed_amount','incident','updated_at'])
        THEN RETURN NEW; END IF;
        RAISE EXCEPTION 'ecommerce:refund_immutable';
      END $guard$;
      CREATE TRIGGER ecommerce_refund_history BEFORE UPDATE OR DELETE ON ecommerce_refunds
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_refund();

      CREATE TABLE ecommerce_refund_jobs (
        refund_id uuid PRIMARY KEY, business_id uuid NOT NULL, store_id uuid NOT NULL,
        next_observation_at timestamptz DEFAULT clock_timestamp(), generation integer NOT NULL DEFAULT 0,
        lease_until timestamptz, recovery boolean NOT NULL DEFAULT false,
        FOREIGN KEY(business_id,store_id,refund_id) REFERENCES ecommerce_refunds(business_id,store_id,id)
      );
      CREATE INDEX ecommerce_refund_due ON ecommerce_refund_jobs(next_observation_at,refund_id)
        WHERE next_observation_at IS NOT NULL;
      CREATE INDEX ecommerce_refund_scope_due ON ecommerce_refund_jobs(business_id,store_id,next_observation_at);
      CREATE TABLE ecommerce_refund_observations (
        id uuid PRIMARY KEY, refund_id uuid NOT NULL REFERENCES ecommerce_refunds(id), version bigint NOT NULL,
        actor_id bigint NOT NULL, reason varchar(500) NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE(refund_id,version)
      );
      CREATE TRIGGER ecommerce_observation_history BEFORE UPDATE OR DELETE ON ecommerce_refund_observations
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      CREATE TABLE ecommerce_refund_ledger (
        refund_id uuid PRIMARY KEY, business_id uuid NOT NULL, store_id uuid NOT NULL, order_id uuid NOT NULL,
        amount bigint NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency='CLP'),
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        FOREIGN KEY(business_id,store_id,order_id,refund_id,amount,currency)
          REFERENCES ecommerce_refunds(business_id,store_id,order_id,id,amount,currency)
      );
      CREATE INDEX ecommerce_refund_ledger_order ON ecommerce_refund_ledger(business_id,store_id,order_id);
      CREATE TRIGGER ecommerce_refund_ledger_history BEFORE UPDATE OR DELETE ON ecommerce_refund_ledger
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
      CREATE TABLE ecommerce_refund_fiscal_jobs (
        refund_id uuid PRIMARY KEY REFERENCES ecommerce_refund_ledger(refund_id),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_refund_quotes,ecommerce_returns,ecommerce_store_grants IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT FROM ecommerce_refund_quotes) OR EXISTS(SELECT FROM ecommerce_returns)
          OR EXISTS(SELECT FROM ecommerce_store_grants WHERE capability IN ('returns:manage','inventory:restock','refunds:manage','refunds:reconcile'))
          OR EXISTS(SELECT FROM ecommerce_fintoc_refund_reads WHERE observed_amount IS NOT NULL OR observed_provider_id IS NOT NULL)
        THEN RAISE EXCEPTION 'ecommerce:refund_rollback_would_lose_evidence'; END IF;
      END $guard$;
      DROP TABLE ecommerce_refund_fiscal_jobs,ecommerce_refund_ledger,ecommerce_refund_observations,
        ecommerce_refund_jobs,ecommerce_refunds,ecommerce_refund_quotes;
      DROP FUNCTION ecommerce_guard_refund();
      ALTER TABLE ecommerce_fintoc_refund_reads DROP COLUMN observed_amount, DROP COLUMN observed_provider_id;
    `);
    await runner.query(this.constraints(false));
  }
}
