import type { MigrationInterface, QueryRunner } from 'typeorm';

export class LinkProductPriceUpdateRules1794170000000 implements MigrationInterface {
  name = 'LinkProductPriceUpdateRules1794170000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE products
        ADD COLUMN price_update_rule jsonb,
        ADD COLUMN price_update_divisor double precision NOT NULL DEFAULT 1,
        ADD COLUMN price_update_target_product_id bigint
          GENERATED ALWAYS AS ((price_update_rule->>'target_product_id')::bigint) STORED,
        ADD CONSTRAINT fk_products_price_update_target
          FOREIGN KEY (business_id, price_update_target_product_id)
          REFERENCES products(business_id, id) ON DELETE RESTRICT,
        ADD CONSTRAINT ck_products_price_update_target
          CHECK (price_update_rule IS NULL OR (
            price_update_target_product_id IS NOT NULL AND price_update_target_product_id <> id
          )),
        ADD CONSTRAINT ck_products_price_update_divisor
          CHECK (price_update_divisor > 0 AND price_update_divisor < 'Infinity'::double precision);
      CREATE INDEX idx_products_price_update_target ON products(business_id, price_update_target_product_id)
        WHERE price_update_target_product_id IS NOT NULL;
      ALTER TABLE product_logs
        ADD COLUMN price_update_rule jsonb,
        ADD COLUMN price_update_divisor double precision;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE products, product_logs IN ACCESS EXCLUSIVE MODE');
    const [row]: { unsafe: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM products WHERE price_update_rule IS NOT NULL OR price_update_divisor <> 1)
        OR EXISTS (SELECT 1 FROM product_logs WHERE price_update_rule IS NOT NULL OR price_update_divisor <> 1)
        AS unsafe
    `);
    if (row?.unsafe !== false)
      throw new Error('product:price_update_rule_rollback_would_lose_data');
    await runner.query(`
      ALTER TABLE product_logs DROP COLUMN price_update_rule, DROP COLUMN price_update_divisor;
      DROP INDEX idx_products_price_update_target;
      ALTER TABLE products
        DROP CONSTRAINT fk_products_price_update_target,
        DROP CONSTRAINT ck_products_price_update_target,
        DROP CONSTRAINT ck_products_price_update_divisor,
        DROP COLUMN price_update_target_product_id,
        DROP COLUMN price_update_rule,
        DROP COLUMN price_update_divisor;
    `);
  }
}
