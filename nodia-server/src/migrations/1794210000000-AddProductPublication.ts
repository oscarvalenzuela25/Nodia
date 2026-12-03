import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductPublication1794210000000 implements MigrationInterface {
  name = 'AddProductPublication1794210000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE products
        ADD COLUMN is_publish boolean NOT NULL DEFAULT false,
        ADD COLUMN publication_version integer NOT NULL DEFAULT 1 CHECK (publication_version > 0);
      ALTER TABLE product_logs ADD COLUMN is_publish boolean;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE products, product_logs IN ACCESS EXCLUSIVE MODE');
    const [row]: { unsafe: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM products WHERE is_publish OR publication_version > 1)
        OR EXISTS (SELECT 1 FROM product_logs WHERE event_type <> 'create' AND changed_fields ? 'is_publish')
        AS unsafe
    `);
    if (row?.unsafe !== false)
      throw new Error('product:publication_rollback_would_lose_data');
    await runner.query(`
      ALTER TABLE product_logs DROP COLUMN is_publish;
      ALTER TABLE products DROP COLUMN publication_version, DROP COLUMN is_publish;
    `);
  }
}
