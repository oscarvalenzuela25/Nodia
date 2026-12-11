import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsUUID, Matches, Max, Min, ValidateIf } from 'class-validator';
import { positiveVersionPattern } from './ecommerce-content.dto.js';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';
import { StorefrontImageDto, StorefrontPublicationDto } from './storefront-bootstrap.dto.js';

const publicationVersionPattern = /^(?:0|[1-9][0-9]{0,18})$/;
const publicationActions = ['publish', 'restore'] as const;
const optional = ValidateIf((_input, value: unknown) => value !== undefined);

export class EcommerceContentPreviewQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ pattern: positiveVersionPattern.source })
  @Matches(positiveVersionPattern)
  expectedVersion: string;

  @ApiProperty({ pattern: positiveVersionPattern.source })
  @Matches(positiveVersionPattern)
  expectedStoreVersion: string;
}

export class PublishEcommerceStoreContentDto extends EcommerceContentPreviewQueryDto {
  @ApiProperty({ enum: publicationActions })
  @IsIn(publicationActions)
  action: typeof publicationActions[number];

  @ApiProperty({ pattern: publicationVersionPattern.source })
  @Matches(publicationVersionPattern)
  expectedPublicationRevision: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((input: PublishEcommerceStoreContentDto, value: unknown) => input.action === 'restore' || value !== undefined)
  @IsUUID('4')
  targetRevisionId?: string;
}

export class EcommerceBrandImagesQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @optional
  @IsUUID('4')
  cursor?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 50, default: 20 })
  @optional
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' && /^[1-9][0-9]?$/.test(value) ? Number(value) : value)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class EcommerceBrandImageDto extends StorefrontImageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() listingTitle: string;
}

export class EcommerceBrandImagesDto {
  @ApiProperty({ type: [EcommerceBrandImageDto] }) items: EcommerceBrandImageDto[];
  @ApiProperty({ format: 'uuid', type: String, nullable: true }) nextCursor: string | null;
}

export class EcommerceStorefrontContentRevisionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ pattern: positiveVersionPattern.source }) revision: string;
  @ApiProperty({ type: String, nullable: true }) draftVersion: string | null;
  @ApiProperty({ format: 'date-time' }) publishedAt: string;
  @ApiProperty({ format: 'uuid', type: String, nullable: true }) restoredFromId: string | null;
}

class EcommerceStorefrontContentScopeDto {
  @ApiProperty({ format: 'uuid' }) businessId: string;
  @ApiProperty({ format: 'uuid' }) storeId: string;
}

class EcommerceStorefrontContentVersionsDto extends EcommerceStorefrontContentScopeDto {
  @ApiProperty({ pattern: positiveVersionPattern.source }) draftVersion: string;
  @ApiProperty({ pattern: positiveVersionPattern.source }) storeVersion: string;
}

class EcommerceContentPreviewPriceDto {
  @ApiProperty() amountMinor: string;
  @ApiProperty({ enum: ['CLP'] }) currency: 'CLP';
}

class EcommerceContentPreviewProductDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: EcommerceContentPreviewPriceDto, nullable: true }) priceFrom: EcommerceContentPreviewPriceDto | null;
}

export class EcommerceStorefrontContentPreviewDto extends EcommerceStorefrontContentVersionsDto {
  @ApiProperty({ type: StorefrontPublicationDto }) projection: StorefrontPublicationDto;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } }) issues: Record<string, string>;
  @ApiProperty({ type: [EcommerceContentPreviewProductDto], maxItems: 6 }) catalog: EcommerceContentPreviewProductDto[];
}

export class ReadEcommerceStorefrontContentPublicationsDto extends EcommerceStorefrontContentVersionsDto {
  @ApiProperty({ type: EcommerceStorefrontContentRevisionDto, nullable: true })
  current: EcommerceStorefrontContentRevisionDto | null;

  @ApiProperty({ type: [EcommerceStorefrontContentRevisionDto] })
  history: EcommerceStorefrontContentRevisionDto[];
}

export class PublishEcommerceStoreContentResponseDto extends EcommerceStorefrontContentScopeDto {
  @ApiProperty({ format: 'uuid' }) requestKey: string;
  @ApiProperty({ type: EcommerceStorefrontContentRevisionDto }) publication: EcommerceStorefrontContentRevisionDto;
}
