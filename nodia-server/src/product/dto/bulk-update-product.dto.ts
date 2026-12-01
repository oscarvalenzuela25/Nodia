import { Type } from 'class-transformer';
import { OmitType } from '@nestjs/mapped-types';
import {
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsString,
  ValidateNested,
} from 'class-validator';
import { UpdateProductDto } from './update-product.dto.js';

export class BulkUpdateProductItemDto extends OmitType(UpdateProductDto, ['ocr_price_division'] as const) {
  @IsNotEmpty()
  @IsString()
  id: string;
}

export class BulkUpdateProductDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BulkUpdateProductItemDto)
  items: BulkUpdateProductItemDto[];
}
