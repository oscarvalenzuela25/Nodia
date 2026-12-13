import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceReferenceBusiness1794380000000 implements MigrationInterface {
  name = 'CreateEcommerceReferenceBusiness1794380000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE ecommerce_reference_businesses (
        id smallint NOT NULL DEFAULT 1,
        business_id uuid NOT NULL,
        owner_id bigint NOT NULL,
        active_store_id uuid,
        version bigint NOT NULL DEFAULT 1,
        CONSTRAINT pk_ecommerce_reference_businesses PRIMARY KEY (id),
        CONSTRAINT ck_ecommerce_reference_businesses_singleton CHECK (id = 1),
        CONSTRAINT uq_ecommerce_reference_businesses_business UNIQUE (business_id),
        CONSTRAINT ck_ecommerce_reference_businesses_version CHECK (version > 0),
        CONSTRAINT fk_ecommerce_reference_businesses_business FOREIGN KEY (business_id)
          REFERENCES businesses (id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_reference_businesses_owner FOREIGN KEY (owner_id)
          REFERENCES users (id) ON DELETE RESTRICT,
        CONSTRAINT fk_ecommerce_reference_businesses_active_store FOREIGN KEY (business_id, active_store_id)
          REFERENCES ecommerce_stores (business_id, id) ON DELETE RESTRICT
      )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE ecommerce_reference_businesses IN ACCESS EXCLUSIVE MODE');
    const [row]: Array<{ exists: boolean }> = await runner.query(
      'SELECT EXISTS (SELECT 1 FROM ecommerce_reference_businesses)',
    );
    if (row?.exists !== false) {
      throw new Error('ecommerce:reference_business_rollback_would_remove_protection');
    }
    await runner.query('DROP TABLE ecommerce_reference_businesses');
  }
}
