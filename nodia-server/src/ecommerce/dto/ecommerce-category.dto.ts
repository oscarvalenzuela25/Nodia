import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean, IsIn, IsInt, IsNotEmpty, IsString, Matches, Max,
  MaxLength, Min, ValidateIf,
} from 'class-validator';
import { positiveVersionPattern } from './ecommerce-content.dto.js';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

const categoryStatuses = ['active', 'inactive', 'all'] as const;
const categorySlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const singleLineText = /^[^\p{Cc}\p{Cs}]+$/u;
const cleanText = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.normalize('NFC').trim() : value,
);

export class ListEcommerceCategoriesDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ enum: categoryStatuses, default: 'active' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(categoryStatuses)
  status?: (typeof categoryStatuses)[number];

  @ApiPropertyOptional({ maxLength: 120 })
  @ValidateIf((_object, value) => value !== undefined)
  @cleanText
  @IsString()
  @MaxLength(120)
  @Matches(/^[^\p{Cc}\p{Cs}]*$/u)
  search?: string;

  @ApiPropertyOptional({ maxLength: 64 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,64}$/)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^[1-9][0-9]?$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class CreateEcommerceCategoryDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ maxLength: 120 })
  @cleanText
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Matches(singleLineText)
  name: string;

  @ApiProperty({ maxLength: 120, pattern: categorySlug.source })
  @cleanText
  @IsString()
  @MaxLength(120)
  @Matches(categorySlug)
  slug: string;
}

export class UpdateEcommerceCategoryDto extends CreateEcommerceCategoryDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @Matches(positiveVersionPattern)
  expectedVersion: string;
}

export class ChangeEcommerceCategoryStatusDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @Matches(positiveVersionPattern)
  expectedVersion: string;

  @ApiProperty()
  @IsBoolean()
  isActive: boolean;

  @ApiPropertyOptional({ maxLength: 250 })
  @ValidateIf((_object, value) => value !== undefined)
  @cleanText
  @IsString()
  @MaxLength(250)
  @Matches(/^[^\p{Cc}\p{Cs}]*$/u)
  reason?: string;
}

export class EcommerceCategoryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ maxLength: 120 })
  name: string;

  @ApiProperty({ maxLength: 120, pattern: categorySlug.source })
  slug: string;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  version: string;

  @ApiProperty()
  hasAssignments: boolean;
}

export class ListEcommerceCategoriesResponseDto {
  @ApiProperty({ type: [EcommerceCategoryDto] })
  items: EcommerceCategoryDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null;
}

export class ReadEcommerceCategoryResponseDto {
  @ApiProperty({ type: EcommerceCategoryDto })
  category: EcommerceCategoryDto;
}

export class MutateEcommerceCategoryResponseDto extends ReadEcommerceCategoryResponseDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;
}
