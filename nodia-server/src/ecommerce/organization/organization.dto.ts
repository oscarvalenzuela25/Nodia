import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsNotEmpty, IsObject,
  IsString, IsUUID, Matches, MaxLength, ValidateIf, ValidateNested,
} from 'class-validator';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';

export const collectionLimit = 100;
export const collectionMembersLimit = 200;
export const attributeDefinitionsLimit = 24;
const termLimit = 64;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const singleLine = /^[^\p{Cc}\p{Cs}]*$/u;
const multiline = /^(?:[^\p{Cc}\p{Cs}]|\t|\n)*$/u;
const version = /^(0|[1-9]\d{0,18})$/;
export const quantityAmountPattern = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,3})?$/;
export const quantityUnits = ['g', 'kg', 'mL', 'L', 'un'] as const;
export type QuantityUnit = (typeof quantityUnits)[number];
const attributeKinds = ['term', 'quantity'] as const;
const attributeScopes = ['listing', 'variant'] as const;
const collectionActions = ['publish', 'withdraw', 'archive'] as const;
const optional = ValidateIf((_object, value) => value !== undefined);
const notNull = ValidateIf((_object, value) => value !== null);
const lowerUuid = Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.toLowerCase() : value);

function sentence(length: number) {
  return applyDecorators(
    ApiProperty({ maxLength: length }),
    Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.normalize('NFC').trim() : value),
    IsString(), IsNotEmpty(), MaxLength(length), Matches(singleLine),
  );
}

function publicKey(length: number) {
  return applyDecorators(ApiProperty({ maxLength: length }), IsString(), MaxLength(length), Matches(slug));
}

function expectedVersion() {
  return applyDecorators(ApiProperty({ type: String }), IsString(), Matches(version));
}

export class ListEcommerceCollectionsDto extends ReadEcommerceStoreQueryDto {
  @optional
  @IsString()
  @MaxLength(120)
  @Matches(singleLine)
  q?: string;

  @optional
  @IsString()
  @Matches(/^(?:[1-9]|[1-3]\d|4[0-8])$/)
  limit?: string;

  @optional
  @IsUUID('4')
  cursor?: string;
}

export class SaveEcommerceCollectionDto extends ReadEcommerceStoreQueryDto {
  @publicKey(96)
  slug: string;

  @sentence(160)
  title: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 4000 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\r\n?/g, '\n').normalize('NFC').trim() || null : value)
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(4000)
  @Matches(multiline)
  description?: string | null;

  @ApiProperty({ type: [String], maxItems: collectionMembersLimit })
  @IsArray()
  @ArrayMaxSize(collectionMembersLimit)
  @IsUUID('4', { each: true })
  memberIds: string[];
}

export class UpdateEcommerceCollectionDto extends SaveEcommerceCollectionDto {
  @expectedVersion()
  expectedVersion: string;
}

export class ChangeEcommerceCollectionPublicationDto extends ReadEcommerceStoreQueryDto {
  @expectedVersion()
  expectedVersion: string;

  @ApiProperty({ enum: collectionActions })
  @IsIn(collectionActions)
  action: (typeof collectionActions)[number];
}

export class EcommerceAttributeTermDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  @lowerUuid
  id: string;

  @publicKey(64)
  key: string;

  @sentence(120)
  label: string;
}

export class EcommerceAttributeDefinitionDto extends EcommerceAttributeTermDto {
  @ApiProperty({ enum: attributeKinds })
  @IsIn(attributeKinds)
  type: (typeof attributeKinds)[number];

  @ApiProperty({ enum: attributeScopes })
  @IsIn(attributeScopes)
  scope: (typeof attributeScopes)[number];

  @ApiProperty()
  @IsBoolean()
  isVisible: boolean;

  @ApiProperty()
  @IsBoolean()
  isFilterable: boolean;

  @ApiProperty({ type: [EcommerceAttributeTermDto], maxItems: termLimit })
  @IsArray()
  @ArrayMaxSize(termLimit)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceAttributeTermDto)
  terms: EcommerceAttributeTermDto[];
}

export class ChangeEcommerceAttributesDto extends ReadEcommerceStoreQueryDto {
  @expectedVersion()
  expectedVersion: string;
}

export class SaveEcommerceAttributesDto extends ChangeEcommerceAttributesDto {
  @ApiProperty({ type: [EcommerceAttributeDefinitionDto], maxItems: attributeDefinitionsLimit })
  @IsArray()
  @ArrayMaxSize(attributeDefinitionsLimit)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceAttributeDefinitionDto)
  definitions: EcommerceAttributeDefinitionDto[];
}

export class EcommerceAttributeValueDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  @lowerUuid
  definitionId: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  @notNull
  @IsUUID('4')
  @lowerUuid
  variantId: string | null;

  @optional
  @IsUUID('4')
  @lowerUuid
  termId?: string;

  @optional
  @IsString()
  @Matches(quantityAmountPattern)
  amount?: string;

  @optional
  @IsIn(quantityUnits)
  unit?: QuantityUnit;
}

class EcommerceAttributeMappedTermDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  @lowerUuid
  valueId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  @lowerUuid
  termId: string;
}

export class EcommerceAttributeMappingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  @lowerUuid
  definitionId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  @lowerUuid
  optionId: string;

  @ApiProperty({ type: [EcommerceAttributeMappedTermDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceAttributeMappedTermDto)
  terms: EcommerceAttributeMappedTermDto[];
}

export class SaveEcommerceListingAttributesDto extends ChangeEcommerceAttributesDto {
  @ApiProperty({ type: [EcommerceAttributeValueDto], maxItems: attributeDefinitionsLimit * 100 })
  @IsArray()
  @ArrayMaxSize(attributeDefinitionsLimit * 100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceAttributeValueDto)
  values: EcommerceAttributeValueDto[];

  @ApiProperty({ type: [EcommerceAttributeMappingDto], maxItems: attributeDefinitionsLimit })
  @IsArray()
  @ArrayMaxSize(attributeDefinitionsLimit)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EcommerceAttributeMappingDto)
  mappings: EcommerceAttributeMappingDto[];
}
