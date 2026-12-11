import {
  BadRequestException,
  ValidationPipe,
  type ArgumentMetadata,
  type ValidationPipeOptions,
} from '@nestjs/common';
import { ecommerceValidationError } from '../ecommerce/ecommerce-validation.js';

/** Keep rental and Ecommerce errors stable without changing other module contracts. */
export class RentalValidationPipe extends ValidationPipe {
  private readonly ecommerce: ValidationPipe;

  constructor(options?: ValidationPipeOptions) {
    super(options);
    this.ecommerce = new ValidationPipe({ ...options, exceptionFactory: ecommerceValidationError });
  }

  override async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<unknown> {
    if (/Ecommerce|CategoryAssignment/.test(metadata.metatype?.name ?? '')) {
      return this.ecommerce.transform(value, metadata);
    }
    try {
      return await super.transform(value, metadata);
    } catch (error) {
      if (
        metadata.metatype?.name.includes('Rental') &&
        error instanceof BadRequestException
      )
        throw new BadRequestException('rental:invalid_input');
      throw error;
    }
  }
}
