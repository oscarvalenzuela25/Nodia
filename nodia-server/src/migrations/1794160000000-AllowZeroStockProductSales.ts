import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowZeroStockProductSales1794160000000 implements MigrationInterface {
  name = 'AllowZeroStockProductSales1794160000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE products
        ALTER COLUMN track_stock SET DEFAULT true,
        ADD COLUMN allow_zero_stock_sales boolean NOT NULL DEFAULT false;
      ALTER TABLE product_logs ADD COLUMN allow_zero_stock_sales boolean;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE products, product_logs IN ACCESS EXCLUSIVE MODE');
    const [row]: { unsafe: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM products WHERE allow_zero_stock_sales)
        OR EXISTS (SELECT 1 FROM product_logs WHERE allow_zero_stock_sales) AS unsafe
    `);
    if (row?.unsafe !== false)
      throw new Error('product:zero_stock_sales_rollback_would_lose_data');
    await runner.query(`
      ALTER TABLE product_logs DROP COLUMN allow_zero_stock_sales;
      ALTER TABLE products
        DROP COLUMN allow_zero_stock_sales,
        ALTER COLUMN track_stock SET DEFAULT false;
    `);
  }
}
