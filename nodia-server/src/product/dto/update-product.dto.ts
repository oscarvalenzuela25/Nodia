import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto.js';
import { IsBoolean, IsInt, Max, Min, ValidateBy, ValidateIf } from 'class-validator';
import { invalidOcrStockMultiplier, isOcrStockMultiplier } from '../product-ocr-stock-multiplier.js';
import type { OcrPriceDivision } from '../product-ocr-price-division.js';
import { IsOcrPriceDivision } from './product-price-update-validation.js';

export class UpdateProductDto extends PartialType(OmitType(CreateProductDto, ['is_publish'] as const), { skipNullProperties: false }) {
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  is_publish?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_publication_version?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsOcrPriceDivision()
  ocr_price_division?: OcrPriceDivision | null;

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @ValidateBy({
    name: 'isOcrStockMultiplier',
    validator: { validate: isOcrStockMultiplier, defaultMessage: () => invalidOcrStockMultiplier },
  })
  ocr_stock_multiplier?: number | null;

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
