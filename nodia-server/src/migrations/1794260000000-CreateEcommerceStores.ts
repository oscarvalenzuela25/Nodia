import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceStores1794260000000 implements MigrationInterface {
  name = 'CreateEcommerceStores1794260000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_stores (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL,
        display_name varchar(120) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT pk_ecommerce_stores PRIMARY KEY (id),
        CONSTRAINT fk_ecommerce_stores_business FOREIGN KEY (business_id)
          REFERENCES businesses (id) ON DELETE RESTRICT,
        CONSTRAINT uq_ecommerce_stores_business UNIQUE (business_id),
        CONSTRAINT uq_ecommerce_stores_business_id UNIQUE (business_id, id),
        CONSTRAINT ck_ecommerce_stores_display_name
          CHECK (display_name ~ '[^[:space:]]')
      )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE ecommerce_stores IN ACCESS EXCLUSIVE MODE');
    const [row]: { hasStores: boolean }[] = await runner.query(
      'SELECT EXISTS (SELECT 1 FROM ecommerce_stores) AS "hasStores"',
    );
    if (row?.hasStores !== false)
      throw new Error('ecommerce:store_rollback_would_lose_data');
    await runner.query('DROP TABLE ecommerce_stores');
  }
}
