import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceFintocSettlement1794470000000 implements MigrationInterface {
  name = 'CreateEcommerceFintocSettlement1794470000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE ecommerce_fintoc_dispatches (
        business_id uuid NOT NULL, store_id uuid NOT NULL, attempt_id uuid PRIMARY KEY, order_id uuid NOT NULL UNIQUE,
        connection_id uuid NOT NULL, credential_generation integer NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        effect_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
        request_digest char(64) NOT NULL, creation_key char(64) NOT NULL UNIQUE, api_version text NOT NULL,
        status text NOT NULL CHECK(status IN ('creating','watching','paid','declined','expired','review')),
        incident varchar(64), started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        deadline timestamptz NOT NULL, applied_generation integer NOT NULL DEFAULT 0,
        CHECK((status='review')=(incident IS NOT NULL)),
        FOREIGN KEY(business_id,store_id,attempt_id,connection_id,credential_generation,environment)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,id,connection_id,credential_generation,environment),
        FOREIGN KEY(business_id,store_id,attempt_id,order_id)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,id,order_id),
        UNIQUE(attempt_id,effect_id,connection_id,environment)
      );
      CREATE INDEX ecommerce_fintoc_creating ON ecommerce_fintoc_dispatches(deadline) WHERE status='creating';

      CREATE TABLE ecommerce_fintoc_captures (
        attempt_id uuid PRIMARY KEY, effect_id uuid UNIQUE NOT NULL, connection_id uuid NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        payment_id varchar(131) NOT NULL, payment_type text NOT NULL CHECK(payment_type IN ('card','bank_transfer')),
        amount_minor bigint NOT NULL CHECK(amount_minor>0), currency text NOT NULL CHECK(currency='CLP'),
        generation integer NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE(connection_id,environment,payment_id),
        FOREIGN KEY(attempt_id,generation) REFERENCES ecommerce_fintoc_reads(attempt_id,generation),
        FOREIGN KEY(attempt_id,effect_id,connection_id,environment)
          REFERENCES ecommerce_fintoc_dispatches(attempt_id,effect_id,connection_id,environment)
      );
      CREATE FUNCTION ecommerce_guard_fintoc_capture() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        RAISE EXCEPTION 'ecommerce:immutable_fintoc_capture';
      END;
      $guard$;
      CREATE TRIGGER ecommerce_fintoc_capture_history BEFORE UPDATE OR DELETE ON ecommerce_fintoc_captures
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_fintoc_capture();

      CREATE TABLE ecommerce_fintoc_effects (
        effect_id uuid NOT NULL REFERENCES ecommerce_fintoc_captures(effect_id),
        kind text NOT NULL CHECK(kind IN ('order_notice','fiscal_review','refund_review')),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY(effect_id,kind)
      );
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_fintoc_dispatches IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_fintoc_dispatches) THEN
          RAISE EXCEPTION 'ecommerce:fintoc_settlement_rollback_would_lose_evidence';
        END IF;
      END $$;
      DROP TABLE ecommerce_fintoc_effects,ecommerce_fintoc_captures,ecommerce_fintoc_dispatches;
      DROP FUNCTION ecommerce_guard_fintoc_capture();
    `);
  }
}
