import { ConflictException } from '@nestjs/common';

export function rethrowProductUpdateError(error: unknown): never {
  const driver = error && typeof error === 'object' && 'driverError' in error ? error.driverError : error;
  if (driver && typeof driver === 'object' && 'code' in driver && driver.code === '23503' &&
      'constraint' in driver && driver.constraint === 'fk_ecommerce_variants_product') {
    throw new ConflictException('product:business_locked');
  }
  throw error;
}
