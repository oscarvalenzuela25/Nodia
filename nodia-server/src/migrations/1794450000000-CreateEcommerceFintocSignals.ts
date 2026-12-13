import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceFintocSignals1794450000000 implements MigrationInterface {
  name = 'CreateEcommerceFintocSignals1794450000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      ALTER TABLE ecommerce_payment_attempts ADD CONSTRAINT ecommerce_attempt_provider_scope
        UNIQUE(business_id,store_id,id,connection_id,credential_generation,environment);

      CREATE TABLE ecommerce_fintoc_checks (
        business_id uuid NOT NULL, store_id uuid NOT NULL, attempt_id uuid PRIMARY KEY,
        connection_id uuid NOT NULL, credential_generation integer NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        session_digest char(64) NOT NULL, sealed_session bytea NOT NULL CHECK(octet_length(sealed_session) BETWEEN 32 AND 160),
        payment_id varchar(131) CHECK(payment_id ~ '^pi_[A-Za-z0-9_-]{1,128}$'),
        payment_type text CHECK(payment_type IN ('card','bank_transfer')),
        CHECK((payment_id IS NULL)=(payment_type IS NULL)),
        deadline timestamptz NOT NULL, remaining integer NOT NULL CHECK(remaining>=0),
        generation integer NOT NULL DEFAULT 0 CHECK(generation>=0), lease_until timestamptz,
        due_at timestamptz DEFAULT clock_timestamp(), retry_after timestamptz,
        notified boolean NOT NULL DEFAULT false, review varchar(40),
        UNIQUE(connection_id,environment,session_digest), UNIQUE(connection_id,environment,payment_id),
        UNIQUE(attempt_id,connection_id,environment),
        FOREIGN KEY(business_id,store_id,attempt_id,connection_id,credential_generation,environment)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,id,connection_id,credential_generation,environment)
      );
      CREATE INDEX ecommerce_fintoc_due ON ecommerce_fintoc_checks(due_at,attempt_id) WHERE due_at IS NOT NULL;

      CREATE TABLE ecommerce_fintoc_signals (
        attempt_id uuid NOT NULL, connection_id uuid NOT NULL, environment text NOT NULL DEFAULT 'lab',
        event_id varchar(132) NOT NULL CHECK(event_id ~ '^evt_[A-Za-z0-9_-]{1,128}$'),
        event_type text NOT NULL CHECK(event_type IN ('checkout_session.finished','checkout_session.expired',
          'payment_intent.pending','payment_intent.succeeded','payment_intent.failed','payment_intent.rejected','payment_intent.expired')),
        resource_digest char(64) NOT NULL, received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY(connection_id,environment,event_id),
        FOREIGN KEY(attempt_id,connection_id,environment) REFERENCES ecommerce_fintoc_checks(attempt_id,connection_id,environment)
      );
      CREATE INDEX ecommerce_fintoc_events ON ecommerce_fintoc_signals(attempt_id,event_type);

      CREATE TABLE ecommerce_fintoc_reads (
        attempt_id uuid NOT NULL REFERENCES ecommerce_fintoc_checks(attempt_id), generation integer NOT NULL,
        started_at timestamptz NOT NULL DEFAULT clock_timestamp(), finished_at timestamptz,
        result varchar(40), session_status varchar(20), payment_status varchar(20),
        CHECK((finished_at IS NULL)=(result IS NULL)), PRIMARY KEY(attempt_id,generation)
      );
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_fintoc_checks IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_fintoc_checks) THEN
          RAISE EXCEPTION 'ecommerce:fintoc_rollback_would_lose_evidence';
        END IF;
      END $$;
      DROP TABLE ecommerce_fintoc_reads,ecommerce_fintoc_signals,ecommerce_fintoc_checks;
      ALTER TABLE ecommerce_payment_attempts DROP CONSTRAINT ecommerce_attempt_provider_scope;
    `);
  }
}
