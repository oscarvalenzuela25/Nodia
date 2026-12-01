import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto.js';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';
import type { OcrPriceDivision } from '../product-ocr-price-division.js';
import { IsOcrPriceDivision } from './product-price-update-validation.js';

export class UpdateProductDto extends PartialType(CreateProductDto, { skipNullProperties: false }) {
  @ValidateIf((_object, value) => value !== undefined)
  @IsOcrPriceDivision()
  ocr_price_division?: OcrPriceDivision | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  expected_version?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  price_update_target_expected_version?: number;
}
