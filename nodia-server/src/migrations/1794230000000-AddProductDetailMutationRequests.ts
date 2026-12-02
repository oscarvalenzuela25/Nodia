import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductDetailMutationRequests1794230000000 implements MigrationInterface {
  name = 'AddProductDetailMutationRequests1794230000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE product_detail_mutation_requests (
        business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        actor_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        request_key uuid NOT NULL,
        request_hash char(64) NOT NULL,
        version integer NOT NULL CHECK (version > 0),
        publication_version integer NOT NULL CHECK (publication_version > 0),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id, product_id, actor_id, request_key)
      );
      CREATE INDEX idx_product_detail_requests_product ON product_detail_mutation_requests (product_id);
      CREATE INDEX idx_product_detail_requests_actor ON product_detail_mutation_requests (actor_id);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      'LOCK TABLE product_detail_mutation_requests IN ACCESS EXCLUSIVE MODE',
    );
    const [row]: { present: boolean }[] = await runner.query(
      'SELECT EXISTS (SELECT 1 FROM product_detail_mutation_requests) AS present',
    );
    if (row?.present !== false)
      throw new Error('product:detail_rollback_would_lose_receipts');
    await runner.query('DROP TABLE product_detail_mutation_requests');
  }
}
