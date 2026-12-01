import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RememberProductOcrPriceDivision1794180000000 implements MigrationInterface {
  name = 'RememberProductOcrPriceDivision1794180000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE products ADD COLUMN ocr_price_division jsonb;
      ALTER TABLE product_logs ADD COLUMN ocr_price_division jsonb;
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE products, product_logs IN ACCESS EXCLUSIVE MODE');
    const [row]: { unsafe: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM products WHERE ocr_price_division IS NOT NULL)
        OR EXISTS (SELECT 1 FROM product_logs WHERE ocr_price_division IS NOT NULL)
        AS unsafe
    `);
    if (row?.unsafe !== false)
      throw new Error('product:ocr_price_division_rollback_would_lose_data');
    await runner.query(`
      ALTER TABLE product_logs DROP COLUMN ocr_price_division;
      ALTER TABLE products DROP COLUMN ocr_price_division;
    `);
  }
}
