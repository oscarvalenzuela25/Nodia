import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export const maxProductCategories = 50;

export class CategoryAssignmentTargetDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  businessId: string;

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  @IsString()
  @Matches(/^[1-9][0-9]{0,18}$/)
  productId: string;
}

export class CategoryAssignmentQueryDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('all')
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @IsString()
  @Matches(/^(?:[1-9]|[1-4][0-9]|50)$/)
  limit?: string;
}

export class ReplaceCategoryAssignmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  storeId: string;

  @ApiProperty({ type: String, pattern: '^(0|[1-9][0-9]{0,18})$' })
  @IsString()
  @Matches(/^(0|[1-9][0-9]{0,18})$/)
  expectedVersion: string;

  @ApiProperty({ type: [String], maxItems: maxProductCategories, uniqueItems: true })
  @IsArray()
  @ArrayMaxSize(maxProductCategories)
  @ArrayUnique(value => typeof value === 'string' ? value.toLowerCase() : value)
  @IsUUID('all', { each: true })
  categoryIds: string[];
}

export class CategoryAssignmentOptionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  isActive: boolean;
}

class CategoryAssignmentSelectionDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ type: String })
  productId: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  storeId: string | null;

  @ApiProperty({ type: String })
  version: string;

  @ApiProperty({ type: [CategoryAssignmentOptionDto] })
  selected: CategoryAssignmentOptionDto[];
}

export class ReadCategoryAssignmentResponseDto extends CategoryAssignmentSelectionDto {
  @ApiProperty({ type: [CategoryAssignmentOptionDto] })
  items: CategoryAssignmentOptionDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor: string | null;
}

export class ReplaceCategoryAssignmentResponseDto extends CategoryAssignmentSelectionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  declare storeId: string;

  @ApiProperty({ format: 'uuid' })
  requestKey: string;
}
