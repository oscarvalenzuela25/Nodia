import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RememberProductOcrStockMultiplier1794240000000 implements MigrationInterface {
  name = 'RememberProductOcrStockMultiplier1794240000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE products, product_logs IN ACCESS EXCLUSIVE MODE');
    for (const table of ['products', 'product_logs']) {
      await runner.query(`
        ALTER TABLE ${table}
          ADD COLUMN ocr_stock_multiplier double precision,
          ADD CONSTRAINT ck_${table}_ocr_stock_multiplier CHECK (
            ocr_stock_multiplier > 0
            AND ocr_stock_multiplier < 'Infinity'::double precision
            AND ocr_stock_multiplier <> 1
          )
      `);
    }
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE products, product_logs IN ACCESS EXCLUSIVE MODE');
    const [row]: { unsafe: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM products WHERE ocr_stock_multiplier IS NOT NULL)
        OR EXISTS (SELECT 1 FROM product_logs WHERE ocr_stock_multiplier IS NOT NULL)
        AS unsafe
    `);
    if (row?.unsafe !== false)
      throw new Error('product:ocr_stock_multiplier_rollback_would_lose_data');
    await runner.query(`
      ALTER TABLE product_logs DROP COLUMN ocr_stock_multiplier;
      ALTER TABLE products DROP COLUMN ocr_stock_multiplier;
    `);
  }
}
