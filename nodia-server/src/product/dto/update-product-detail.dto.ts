import { PickType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PRODUCT_GALLERY_LIMIT } from '../../product-image/product-gallery.js';
import { UpdateProductDto } from './update-product.dto.js';

export class ProductDetailChangesDto extends PickType(UpdateProductDto, [
  'alias',
  'allow_zero_stock_sales',
  'barcode',
  'code',
  'is_offer_enabled',
  'is_publish',
  'measurement_unit',
  'offer_price',
  'price_update_target_expected_version',
  'provider_id',
  'sale_price',
  'stock',
  'track_stock',
] as const) {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  is_active?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cost_price?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cost_price_tax?: number;
}

export class UpdateProductDetailDto {
  @IsUUID('4')
  request_key: string;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_publication_version?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => ProductDetailChangesDto)
  changes?: ProductDetailChangesDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(PRODUCT_GALLERY_LIMIT)
  @IsUUID('all', { each: true })
  image_ids?: string[];
}
