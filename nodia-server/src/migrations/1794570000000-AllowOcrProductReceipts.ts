import type { MigrationInterface, QueryRunner } from 'typeorm';

const table = 'business_cash_mutation_requests';
const constraint = 'ck_business_cash_mutation_requests_operation';
const existingOperations = "'category_create','category_update','movement_create','movement_update',"
  + "'invoice_create','invoice_update','invoice_ocr_confirm'";

export class AllowOcrProductReceipts1794570000000 implements MigrationInterface {
  name = 'AllowOcrProductReceipts1794570000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE ${table}
        DROP CONSTRAINT ${constraint},
        ADD CONSTRAINT ${constraint} CHECK (operation IN (${existingOperations},'ocr_product_save'));
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    // Restore the previous write constraint while retaining committed recovery receipts.
    await runner.query(`
      ALTER TABLE ${table}
        DROP CONSTRAINT ${constraint},
        ADD CONSTRAINT ${constraint} CHECK (operation IN (${existingOperations})) NOT VALID;
    `);
  }
}
