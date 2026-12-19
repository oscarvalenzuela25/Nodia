import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInvoiceOcrDrafts1794560000000 implements MigrationInterface {
  name = 'CreateInvoiceOcrDrafts1794560000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE invoice_ocr_drafts (
        id uuid PRIMARY KEY,
        business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        actor_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name varchar(100) NOT NULL CHECK (length(btrim(name)) > 0),
        version integer NOT NULL DEFAULT 1 CHECK (version > 0),
        snapshot jsonb NOT NULL CHECK (
          jsonb_typeof(snapshot) = 'object' AND snapshot->>'schema_version' = '1'
        ),
        provider_name text GENERATED ALWAYS AS (snapshot #>> '{provider,name}') STORED,
        folio text GENERATED ALWAYS AS (snapshot->>'invoice_code') STORED NOT NULL,
        product_count integer GENERATED ALWAYS AS (jsonb_array_length(snapshot->'rows')) STORED NOT NULL,
        file_name varchar(255) NOT NULL,
        mime_type varchar(32) NOT NULL CHECK (
          mime_type IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')
        ),
        extension varchar(4) NOT NULL CHECK (extension IN ('pdf', 'png', 'jpg', 'webp')),
        sha256 char(64) NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE INDEX invoice_ocr_drafts_owner_order_idx
        ON invoice_ocr_drafts (business_id, actor_id, updated_at DESC, id DESC);
      CREATE TABLE invoice_ocr_draft_files (
        draft_id uuid PRIMARY KEY REFERENCES invoice_ocr_drafts(id) ON DELETE CASCADE,
        content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 10485760)
      );
      CREATE TABLE invoice_ocr_draft_requests (
        business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        actor_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        request_key uuid NOT NULL,
        request_hash char(64) NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
        draft_id uuid NOT NULL,
        result_version integer NOT NULL CHECK (result_version > 0),
        PRIMARY KEY (business_id, actor_id, request_key)
      );
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      DROP TABLE invoice_ocr_draft_requests;
      DROP TABLE invoice_ocr_draft_files;
      DROP TABLE invoice_ocr_drafts;
    `);
  }
}
