import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsString, IsUUID, Matches, Max, Min,
  ValidateIf,
} from 'class-validator';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { positiveVersionPattern } from '../dto/ecommerce-content.dto.js';
import { catalogTransferFormats, type CatalogTransferFormat } from './transfer-format.js';

const optional = ValidateIf((_object, value) => value !== undefined);
const groupKey = /^[^\p{Cc}\p{Cs}]{1,192}$/u;
export const catalogTransferGroupStates = ['valid', 'error', 'selected', 'committed', 'conflict'] as const;
export type CatalogTransferGroupState = typeof catalogTransferGroupStates[number];
export const maxConfirmationGroups = 250;

export class PrepareCatalogImportDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ enum: catalogTransferFormats })
  @IsIn(catalogTransferFormats)
  format: CatalogTransferFormat;

  @ApiPropertyOptional({ type: String, maxLength: 96 })
  @optional
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9._-]{0,95}$/)
  sourceAccountKey?: string;
}

export class ListCatalogImportGroupsDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ enum: catalogTransferGroupStates })
  @optional
  @IsIn(catalogTransferGroupStates)
  state?: CatalogTransferGroupState;

  @ApiPropertyOptional({ type: String, maxLength: 192 })
  @optional
  @IsString()
  @Matches(groupKey)
  cursor?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 50, default: 20 })
  @optional
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' && /^[1-9][0-9]?$/.test(value) ? Number(value) : value)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class ConfirmCatalogImportDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String })
  @IsString()
  @Matches(positiveVersionPattern)
  expectedVersion: string;

  @ApiProperty({ type: String })
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  reviewDigest: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: maxConfirmationGroups })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(maxConfirmationGroups)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(groupKey, { each: true })
  selectedGroupKeys: string[];
}

export class ExportCatalogDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ enum: ['nodia_catalog_v1'] })
  @IsIn(['nodia_catalog_v1'])
  format: 'nodia_catalog_v1';

  @ApiPropertyOptional({ format: 'uuid' })
  @optional
  @IsUUID('4')
  afterListingId?: string;
}
