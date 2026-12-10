import { ConflictException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { rethrowProductUpdateError } from './product-persistence-error.js';

describe('catalog persistence conflicts', () => {
  it('reports a product linked to Ecommerce as locked to its business', () => {
    const error = { driverError: { code: '23503', constraint: 'fk_ecommerce_variants_product' } };
    expect(() => rethrowProductUpdateError(error)).toThrow(
      new ConflictException('product:business_locked'),
    );
  });

  it('leaves unrelated references alone', () => {
    const error = Object.assign(new Error('unrelated reference'), { code: '23503', constraint: 'other_fk' });
    expect(() => rethrowProductUpdateError(error)).toThrow(error);
  });
});
