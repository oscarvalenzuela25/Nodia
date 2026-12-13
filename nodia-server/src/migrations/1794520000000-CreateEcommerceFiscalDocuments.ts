import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceFiscalDocuments1794520000000 implements MigrationInterface {
  name = 'CreateEcommerceFiscalDocuments1794520000000';

  async up(runner: QueryRunner) {
    await runner.query(`
      -- A projection from immutable money journals includes earlier captures and
      -- refunds without issuing, delivering or inventing historical documents.
      CREATE VIEW ecommerce_fiscal_obligations AS
      SELECT d.business_id,d.store_id,d.order_id,c.effect_id AS id,c.effect_id AS capture_id,
        NULL::uuid AS refund_id,c.currency,c.amount_minor AS total_minor,c.recorded_at AS occurred_at,
        o.snapshot#>>'{summary,totals,netMinor}' AS net_minor,o.snapshot#>>'{summary,totals,taxMinor}' AS tax_minor,
        o.snapshot->>'fiscalModel' AS model,o.snapshot->>'validationRef' AS revision,
        (d.status='paid' AND o.total_minor=c.amount_minor AND o.currency=c.currency
          AND EXISTS (SELECT FROM ecommerce_fintoc_effects e WHERE e.effect_id=c.effect_id
            AND e.kind='fiscal_review')) AS ready
      FROM ecommerce_fintoc_captures c JOIN ecommerce_fintoc_dispatches d
        ON (c.attempt_id,c.effect_id,c.connection_id,c.environment)
          =(d.attempt_id,d.effect_id,d.connection_id,d.environment)
      JOIN ecommerce_orders o ON (o.business_id,o.store_id,o.id)=(d.business_id,d.store_id,d.order_id)
      WHERE c.environment='lab'
      UNION ALL
      SELECT l.business_id,l.store_id,l.order_id,l.refund_id,c.effect_id,l.refund_id,l.currency,l.amount,l.recorded_at,
        q.breakdown->>'netMinor',q.breakdown->>'taxMinor',o.snapshot->>'fiscalModel',o.snapshot->>'validationRef',
        (r.status='confirmed' AND d.status='paid'
          AND EXISTS (SELECT FROM ecommerce_refund_fiscal_jobs j WHERE j.refund_id=l.refund_id))
      FROM ecommerce_refund_ledger l
      JOIN ecommerce_refunds r ON (r.business_id,r.store_id,r.order_id,r.id)=(l.business_id,l.store_id,l.order_id,l.refund_id)
      JOIN ecommerce_refund_quotes q ON q.id=r.quote_id
      JOIN ecommerce_fintoc_captures c ON (c.attempt_id,c.connection_id,c.environment,c.payment_id)
        =(r.attempt_id,r.connection_id,r.environment,r.payment_id)
      JOIN ecommerce_fintoc_dispatches d ON d.effect_id=c.effect_id
      JOIN ecommerce_orders o ON (o.business_id,o.store_id,o.id)=(l.business_id,l.store_id,l.order_id)
      WHERE c.environment='lab';

      ALTER TABLE ecommerce_fintoc_dispatches ADD CONSTRAINT ecommerce_fiscal_capture_scope
        UNIQUE(business_id,store_id,order_id,effect_id);
      CREATE TABLE ecommerce_fiscal_documents (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL,store_id uuid NOT NULL,
        order_id uuid NOT NULL,order_version bigint NOT NULL CHECK(order_version>0),actor_id bigint NOT NULL,
        environment text NOT NULL DEFAULT 'lab' CHECK(environment='lab'),
        capture_id uuid NOT NULL REFERENCES ecommerce_fintoc_captures(effect_id),
        refund_id uuid UNIQUE REFERENCES ecommerce_refund_ledger(refund_id),base_document_id uuid,
        kind text NOT NULL CHECK(kind IN ('receipt','credit_note','voucher','voucher_reversal')),
        model text NOT NULL CHECK(model IN ('always_receipt','verified_voucher')),
        revision text NOT NULL, issuer_tax_id text NOT NULL CHECK(issuer_tax_id ~ '^LAB-[A-Z0-9_-]{1,48}$'),
        folio text,external_reference text,evidence_reference text NOT NULL,
        source text NOT NULL DEFAULT 'manual' CHECK(source='manual'),
        quality text NOT NULL DEFAULT 'verified_lab' CHECK(quality='verified_lab'),
        evidence_digest char(64) NOT NULL,
        currency text NOT NULL CHECK(currency='CLP'), total_minor bigint NOT NULL CHECK(total_minor>0),
        net_minor bigint NOT NULL CHECK(net_minor>=0),tax_minor bigint NOT NULL CHECK(tax_minor>=0),
        occurred_at timestamptz NOT NULL, due_at timestamptz NOT NULL,issued_at timestamptz NOT NULL,
        delivered_at timestamptz NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CHECK(total_minor=net_minor+tax_minor),
        CHECK(due_at>occurred_at AND issued_at BETWEEN occurred_at AND due_at
          AND delivered_at>=issued_at AND delivered_at<=recorded_at),
        CHECK((model='always_receipt' AND kind IN ('receipt','credit_note') AND folio IS NOT NULL
          AND folio ~ '^[1-9][0-9]{0,9}$' AND external_reference IS NULL)
          OR (model='verified_voucher' AND kind IN ('voucher','voucher_reversal')
            AND folio IS NULL AND external_reference IS NOT NULL)),
        CHECK((kind IN ('credit_note','voucher_reversal') AND refund_id IS NOT NULL AND base_document_id IS NOT NULL)
          OR (kind IN ('receipt','voucher') AND refund_id IS NULL AND base_document_id IS NULL)),
        UNIQUE(environment,issuer_tax_id,kind,folio),
        UNIQUE(environment,issuer_tax_id,kind,external_reference),
        UNIQUE(environment,issuer_tax_id,evidence_reference),
        UNIQUE(business_id,store_id,order_id,capture_id,issuer_tax_id,model,id),
        FOREIGN KEY(business_id,store_id,order_id) REFERENCES ecommerce_orders(business_id,store_id,id),
        FOREIGN KEY(business_id,store_id,order_id,capture_id)
          REFERENCES ecommerce_fintoc_dispatches(business_id,store_id,order_id,effect_id),
        FOREIGN KEY(business_id,store_id,order_id,refund_id,total_minor,currency)
          REFERENCES ecommerce_refunds(business_id,store_id,order_id,id,amount,currency),
        FOREIGN KEY(business_id,store_id,order_id,capture_id,issuer_tax_id,model,base_document_id)
          REFERENCES ecommerce_fiscal_documents(business_id,store_id,order_id,capture_id,issuer_tax_id,model,id)
      );
      CREATE UNIQUE INDEX ecommerce_fiscal_original ON ecommerce_fiscal_documents(capture_id) WHERE refund_id IS NULL;
      CREATE TRIGGER ecommerce_fiscal_document_history BEFORE UPDATE OR DELETE ON ecommerce_fiscal_documents
        FOR EACH ROW EXECUTE FUNCTION ecommerce_guard_order_history();
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query(`
      LOCK TABLE ecommerce_fiscal_documents IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS (SELECT FROM ecommerce_fiscal_documents)
          THEN RAISE EXCEPTION 'ecommerce:fiscal_rollback_would_lose_evidence'; END IF;
      END $guard$;
      DROP TABLE ecommerce_fiscal_documents;
      ALTER TABLE ecommerce_fintoc_dispatches DROP CONSTRAINT ecommerce_fiscal_capture_scope;
      DROP VIEW ecommerce_fiscal_obligations;
    `);
  }
}
