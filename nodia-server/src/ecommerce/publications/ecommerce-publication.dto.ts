import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches, ValidateBy, ValidateIf } from 'class-validator';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { positiveVersionPattern } from '../dto/ecommerce-content.dto.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';

const actions = ['publish', 'withdraw'] as const;
const requestStates = ['preparing', 'published', 'withdrawn', 'failed'] as const;
const issues = ['LISTING_ARCHIVED', 'STORE_NOT_READY', 'PUBLICATION_INELIGIBLE', 'MEDIA_NOT_READY'] as const;

export type PublicationIssue = (typeof issues)[number];

export class EcommerceEditorialVersionDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @ValidateBy({
    name: 'listingVersion',
    validator: { validate: isCatalogId, defaultMessage: () => 'business:ecommerce.invalid_input' },
  })
  expectedVersion: string;
}

export class ChangeEcommerceListingPublicationDto extends EcommerceEditorialVersionDto {
  @ApiProperty({ enum: actions })
  @IsIn(actions)
  action: (typeof actions)[number];

  @ApiPropertyOptional({ type: String, maxLength: 250 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.normalize('NFC').trim() : value)
  @IsString()
  @Matches(/^[^\p{Cc}\p{Cs}]{0,250}$/u)
  reason?: string;
}

export class EcommerceListingRevisionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String })
  revision: string;

  @ApiProperty({ type: String })
  listingVersion: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;
}

export class EcommercePublicationSummaryDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ format: 'uuid' })
  listingId: string;

  @ApiProperty({ type: String })
  listingVersion: string;

  @ApiProperty({ enum: ['draft', 'active', 'paused', 'retired'] })
  storeState: string;

  @ApiProperty()
  hasCanonicalDomain: boolean;

  @ApiProperty({ type: EcommerceListingRevisionDto, nullable: true })
  current: EcommerceListingRevisionDto | null;

  @ApiProperty({ type: [EcommerceListingRevisionDto] })
  revisions: EcommerceListingRevisionDto[];

  @ApiProperty()
  eligibleVariants: number;

  @ApiProperty({ isArray: true, enum: issues })
  issues: PublicationIssue[];
}

export class EcommercePublicationRequestDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ format: 'uuid' })
  listingId: string;

  @ApiProperty({ format: 'uuid' })
  requestKey: string;

  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  publicationRequestId: string;

  @ApiProperty({ enum: requestStates })
  status: (typeof requestStates)[number];

  @ApiProperty({ type: String })
  listingVersion: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  publicationId: string | null;

  @ApiProperty({ type: String, nullable: true })
  catalogRevision: string | null;

  @ApiProperty({ type: String, nullable: true })
  errorCode: string | null;
}
