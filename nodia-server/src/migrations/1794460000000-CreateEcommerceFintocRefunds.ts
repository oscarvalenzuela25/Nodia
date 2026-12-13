import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceFintocRefunds1794460000000 implements MigrationInterface {
  name = 'CreateEcommerceFintocRefunds1794460000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE ecommerce_fintoc_refunds (
        business_id uuid NOT NULL, store_id uuid NOT NULL, attempt_id uuid NOT NULL,
        connection_id uuid NOT NULL, credential_generation integer NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        operation_id uuid NOT NULL, reference char(64) NOT NULL UNIQUE,
        payment_id varchar(131) NOT NULL CHECK(payment_id ~ '^pi_[A-Za-z0-9_-]{1,128}$'),
        method text NOT NULL CHECK(method IN ('card','bank_transfer')),
        amount bigint NOT NULL CHECK(amount>0), currency text NOT NULL DEFAULT 'CLP' CHECK(currency='CLP'),
        provider_id varchar(132) CHECK(provider_id ~ '^ref_[A-Za-z0-9_-]{1,128}$'),
        state text NOT NULL CHECK(state IN ('submitting','pending','uncertain','succeeded','failed','canceled')),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(), lease_until timestamptz,
        generation integer NOT NULL DEFAULT 1 CHECK(generation>0),
        CHECK(state NOT IN ('pending','succeeded','failed','canceled') OR provider_id IS NOT NULL),
        PRIMARY KEY(connection_id,operation_id), UNIQUE(connection_id,environment,provider_id),
        FOREIGN KEY(business_id,store_id,attempt_id,connection_id,credential_generation,environment)
          REFERENCES ecommerce_payment_attempts(business_id,store_id,id,connection_id,credential_generation,environment)
      );
      CREATE INDEX ecommerce_fintoc_refund_attempt ON ecommerce_fintoc_refunds(attempt_id);
      CREATE TABLE ecommerce_fintoc_refund_reads (
        connection_id uuid NOT NULL, operation_id uuid NOT NULL, generation integer NOT NULL,
        started_at timestamptz NOT NULL DEFAULT clock_timestamp(), finished_at timestamptz,
        operation text NOT NULL CHECK(operation IN ('submit','observe')),
        result text CHECK(result IN ('pending','uncertain','succeeded','failed','canceled','interrupted')),
        PRIMARY KEY(connection_id,operation_id,generation),
        FOREIGN KEY(connection_id,operation_id) REFERENCES ecommerce_fintoc_refunds(connection_id,operation_id)
      );
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_fintoc_refunds IN ACCESS EXCLUSIVE MODE;
      DO $$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_fintoc_refunds) THEN
          RAISE EXCEPTION 'ecommerce:fintoc_refund_rollback_would_lose_evidence';
        END IF;
      END $$;
      DROP TABLE ecommerce_fintoc_refund_reads,ecommerce_fintoc_refunds;
    `);
  }
}
