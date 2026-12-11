import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceProductCategories1794280000000 implements MigrationInterface {
  name = 'CreateEcommerceProductCategories1794280000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_product_category_sets (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        product_id bigint NOT NULL,
        version bigint NOT NULL CHECK (version > 0),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (business_id, store_id, product_id),
        FOREIGN KEY (business_id, store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (business_id, product_id)
          REFERENCES products (business_id, id) ON DELETE CASCADE
      )
    `);
    await runner.query(`
      CREATE INDEX idx_ecommerce_product_category_sets_product
        ON ecommerce_product_category_sets (business_id, product_id)
    `);
    await runner.query(`
      CREATE TABLE ecommerce_product_category_members (
        business_id uuid NOT NULL,
        store_id uuid NOT NULL,
        product_id bigint NOT NULL,
        category_id uuid NOT NULL,
        PRIMARY KEY (business_id, store_id, product_id, category_id),
        FOREIGN KEY (business_id, store_id, product_id)
          REFERENCES ecommerce_product_category_sets (business_id, store_id, product_id) ON DELETE CASCADE,
        FOREIGN KEY (business_id, store_id, category_id)
          REFERENCES ecommerce_categories (business_id, store_id, id) ON DELETE RESTRICT
      )
    `);
    await runner.query(`
      CREATE INDEX idx_ecommerce_product_category_members_category
        ON ecommerce_product_category_members (business_id, store_id, category_id, product_id)
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE ecommerce_product_category_sets, ecommerce_product_category_members
      IN ACCESS EXCLUSIVE MODE
    `);
    const [result]: { present: boolean }[] = await runner.query(`
      SELECT EXISTS (SELECT 1 FROM ecommerce_product_category_sets) AS present
    `);
    if (result?.present !== false) throw new Error('ecommerce:rollback_would_lose_assignments');
    await runner.query('DROP TABLE ecommerce_product_category_members, ecommerce_product_category_sets');
  }
}
