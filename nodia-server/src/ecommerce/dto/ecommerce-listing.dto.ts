import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject,
  IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateBy, ValidateIf, ValidateNested,
} from 'class-validator';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { positiveVersionPattern } from './ecommerce-content.dto.js';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

const maxListingOptions = 3;
const maxListingVariants = 100;
const maxOptionValues = 100;
const maxPageSize = 50;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const localReferencePattern = /^[A-Za-z0-9_-]{1,64}$/;
const singleLine = /^[^\p{Cc}\p{Cs}]*$/u;
const multiline = /^(?:[^\p{Cc}\p{Cs}]|\t|\n)*$/u;
const listingStates = ['draft', 'archived'] as const;

type ListingState = (typeof listingStates)[number];

const optional = ValidateIf((_object, value) => value !== undefined);
const nullable = ValidateIf((_object, value) => value !== undefined && value !== null);
const positiveDatabaseInteger = ValidateBy({
  name: 'positiveDatabaseInteger',
  validator: { validate: isCatalogId, defaultMessage: () => 'business:ecommerce.invalid_input' },
});

function textValue(value: unknown, allowLines: boolean) {
  if (typeof value !== 'string') return value;
  return (allowLines ? value.replace(/\r\n?/g, '\n') : value).normalize('NFC').trim();
}

function maxCodePoints(limit: number) {
  return ValidateBy({
    name: 'maxCodePoints',
    validator: {
      validate(value: unknown) {
        if (typeof value !== 'string') return false;
        let length = 0;
        for (const _character of value) if (++length > limit) return false;
        return true;
      },
      defaultMessage: () => 'business:ecommerce.invalid_input',
    },
  });
}

function RequiredText(maxLength: number) {
  return applyDecorators(
    ApiProperty({ maxLength }),
    Transform(({ value }: { value: unknown }) => textValue(value, false)),
    IsString(),
    IsNotEmpty(),
    maxCodePoints(maxLength),
    Matches(singleLine),
  );
}

function OptionalText(maxLength: number, allowLines = false) {
  return applyDecorators(
    ApiPropertyOptional({ type: String, maxLength, nullable: true }),
    nullable,
    Transform(({ value }: { value: unknown }) => {
      const text = textValue(value, allowLines);
      return text === '' ? null : text;
    }),
    IsString(),
    maxCodePoints(maxLength),
    Matches(allowLines ? multiline : singleLine),
  );
}

function OptionalId() {
  return applyDecorators(ApiPropertyOptional({ format: 'uuid' }), optional, IsUUID('4'));
}

function OptionalLocalReference() {
  return applyDecorators(
    ApiPropertyOptional({ type: String, pattern: localReferencePattern.source }),
    optional,
    IsString(),
    Matches(localReferencePattern),
  );
}

function PositiveMillimeters() {
  return applyDecorators(ApiProperty({ type: Number, minimum: 1 }), IsInt(), Min(1), Max(2147483647));
}

class ListingPagingDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ type: String, maxLength: 120 })
  @optional
  @Transform(({ value }: { value: unknown }) => textValue(value, false))
  @IsString()
  @maxCodePoints(120)
  @Matches(singleLine)
  q?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: maxPageSize, default: 25 })
  @optional
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^[1-9][0-9]?$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(maxPageSize)
  limit?: number;
}

export class ListEcommerceSkuCandidatesDto extends ListingPagingDto {
  @ApiPropertyOptional({ type: String, pattern: positiveVersionPattern.source })
  @optional
  @IsString()
  @positiveDatabaseInteger
  cursor?: string;
}

export class ListEcommerceListingsDto extends ListingPagingDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @optional
  @IsUUID('4')
  cursor?: string;

  @ApiPropertyOptional({ enum: listingStates })
  @optional
  @IsIn(listingStates)
  status?: ListingState;
}

class EcommerceListingOptionValueInputDto {
  @OptionalId()
  id?: string;

  @OptionalLocalReference()
  valueRef?: string;

  @RequiredText(120)
  label: string;
}

class EcommerceListingOptionInputDto {
  @OptionalId()
  id?: string;

  @OptionalLocalReference()
  optionRef?: string;

  @RequiredText(120)
  name: string;

  @ApiProperty({ type: [EcommerceListingOptionValueInputDto], minItems: 1, maxItems: maxOptionValues })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(maxOptionValues)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceListingOptionValueInputDto)
  values: EcommerceListingOptionValueInputDto[];
}

class EcommerceVariantValueInputDto {
  @OptionalId()
  optionId?: string;

  @OptionalLocalReference()
  optionRef?: string;

  @OptionalId()
  valueId?: string;

  @OptionalLocalReference()
  valueRef?: string;
}

export class EcommerceVariantDimensionsDto {
  @PositiveMillimeters()
  length: number;

  @PositiveMillimeters()
  width: number;

  @PositiveMillimeters()
  height: number;
}

class EcommerceListingVariantInputDto {
  @OptionalId()
  id?: string;

  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @positiveDatabaseInteger
  productId: string;

  @ApiProperty({ type: [EcommerceVariantValueInputDto], maxItems: maxListingOptions })
  @IsArray()
  @ArrayMaxSize(maxListingOptions)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceVariantValueInputDto)
  values: EcommerceVariantValueInputDto[];

  @ApiPropertyOptional({ type: Boolean, default: true })
  @optional
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: Number, minimum: 1, nullable: true })
  @nullable
  @IsInt()
  @Min(1)
  @Max(2147483647)
  weightGrams?: number | null;

  @ApiPropertyOptional({ type: EcommerceVariantDimensionsDto, nullable: true })
  @nullable
  @IsObject()
  @ValidateNested()
  @Type(() => EcommerceVariantDimensionsDto)
  dimensionsMm?: EcommerceVariantDimensionsDto | null;
}

export class CreateEcommerceListingDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, maxLength: 96, pattern: slugPattern.source })
  @IsString()
  @MaxLength(96)
  @Matches(slugPattern)
  slug: string;

  @RequiredText(160)
  title: string;

  @OptionalText(360)
  summary?: string | null;

  @OptionalText(12000, true)
  descriptionMarkdown?: string | null;

  @OptionalText(70)
  seoTitle?: string | null;

  @OptionalText(160)
  seoDescription?: string | null;

  @ApiProperty({ type: [EcommerceListingOptionInputDto], maxItems: maxListingOptions })
  @IsArray()
  @ArrayMaxSize(maxListingOptions)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceListingOptionInputDto)
  options: EcommerceListingOptionInputDto[];

  @ApiProperty({ type: [EcommerceListingVariantInputDto], minItems: 1, maxItems: maxListingVariants })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(maxListingVariants)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceListingVariantInputDto)
  variants: EcommerceListingVariantInputDto[];
}

export class UpdateEcommerceListingDto extends CreateEcommerceListingDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @positiveDatabaseInteger
  expectedVersion: string;
}

export class EcommerceCatalogPriceDto {
  @ApiProperty({ type: String })
  amountMinor: string;

  @ApiProperty({ example: 'CLP' })
  currency: string;
}

export class EcommerceSkuCandidateDto {
  @ApiProperty({ type: String })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  code: string | null;

  @ApiProperty()
  measurementUnit: string;

  @ApiProperty()
  active: boolean;

  @ApiProperty()
  publicationEligible: boolean;

  @ApiProperty()
  trackStock: boolean;

  @ApiProperty()
  allowsZeroStock: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  linkedVariantId: string | null;

  @ApiProperty({ type: EcommerceCatalogPriceDto, nullable: true })
  price: EcommerceCatalogPriceDto | null;

  @ApiProperty({ enum: ['regular', 'offer'], nullable: true })
  priceSource: 'regular' | 'offer' | null;

  @ApiProperty({ type: [String] })
  reasonCodes: string[];
}

export class EcommerceListingSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ type: String })
  version: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: listingStates })
  state: ListingState;

  @ApiProperty()
  variantCount: number;

  @ApiProperty({ type: [String] })
  reasonCodes: string[];
}

class EcommerceListingOptionValueDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  label: string;
}

export class EcommerceListingOptionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: [EcommerceListingOptionValueDto] })
  values: EcommerceListingOptionValueDto[];
}

export class EcommerceVariantValueDto {
  @ApiProperty({ format: 'uuid' })
  optionId: string;

  @ApiProperty({ format: 'uuid' })
  valueId: string;
}

export class EcommerceListingVariantDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String })
  productId: string;

  @ApiProperty({ type: [EcommerceVariantValueDto] })
  values: EcommerceVariantValueDto[];

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ type: Number, nullable: true })
  weightGrams: number | null;

  @ApiProperty({ type: EcommerceVariantDimensionsDto, nullable: true })
  dimensionsMm: EcommerceVariantDimensionsDto | null;

  @ApiProperty({ type: EcommerceSkuCandidateDto })
  product: EcommerceSkuCandidateDto;
}

export class EcommerceListingDetailDto extends EcommerceListingSummaryDto {
  @ApiProperty({ type: String, nullable: true })
  summary: string | null;

  @ApiProperty({ type: String, nullable: true })
  descriptionMarkdown: string | null;

  @ApiProperty({ type: String, nullable: true })
  seoTitle: string | null;

  @ApiProperty({ type: String, nullable: true })
  seoDescription: string | null;

  @ApiProperty({ type: [EcommerceListingOptionDto] })
  options: EcommerceListingOptionDto[];

  @ApiProperty({ type: [EcommerceListingVariantDto] })
  variants: EcommerceListingVariantDto[];
}

export class EcommerceListingWriteResultDto extends EcommerceListingDetailDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;
}

export class EcommerceListingPageDto {
  @ApiProperty({ type: [EcommerceListingSummaryDto] })
  items: EcommerceListingSummaryDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null;
}

export class EcommerceSkuCandidatesPageDto {
  @ApiProperty({ type: [EcommerceSkuCandidateDto] })
  items: EcommerceSkuCandidateDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null;
}
