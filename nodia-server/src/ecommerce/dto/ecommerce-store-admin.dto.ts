import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsNotEmpty, IsObject, IsString, IsUUID,
  Matches, MaxLength, ValidateIf, ValidateNested,
} from 'class-validator';
import {
  ecommerceOwnerCapabilities, ecommerceStaffCapabilities, ecommerceStoreStates, ecommerceStoreTransitions,
  type EcommerceStaffCapability, type EcommerceStoreCapability, type EcommerceStoreState, type EcommerceStoreTransition,
} from '../ecommerce-store-policy.js';
import { positiveVersionPattern, templateKey } from './ecommerce-content.dto.js';
import { EcommerceReferenceStateDto, EcommerceStoreSummaryDto, ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

const cleanText = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.normalize('NFC').trim() : value,
);
const singleLineText = /^[^\p{Cc}\p{Cs}]+$/u;

function OptionalText(maxLength: number) {
  return applyDecorators(
    ApiPropertyOptional({ maxLength }),
    ValidateIf((_object, value) => value !== undefined),
    cleanText,
    IsString(),
    IsNotEmpty(),
    MaxLength(maxLength),
    Matches(singleLineText),
  );
}

class VersionedStoreCommandDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @Matches(positiveVersionPattern)
  expectedVersion: string;
}

export class SetEcommerceReferenceActivationDto extends VersionedStoreCommandDto {
  @ApiProperty({ type: Boolean })
  @IsBoolean()
  active: boolean;
}

export class SetEcommerceReferenceActivationResponseDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;

  @ApiProperty({ type: EcommerceReferenceStateDto })
  reference: EcommerceReferenceStateDto;
}

export class EcommerceStoreSettingsDto {
  @OptionalText(120)
  displayName?: string;

  @OptionalText(16)
  defaultLocale?: string;

  @OptionalText(64)
  timeZone?: string;

  @ApiPropertyOptional({ enum: [templateKey] })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn([templateKey])
  templateKey?: typeof templateKey;
}

export class UpdateEcommerceStoreSettingsDto extends VersionedStoreCommandDto {
  @ApiProperty({ type: EcommerceStoreSettingsDto })
  @IsObject()
  @ValidateNested()
  @Type(() => EcommerceStoreSettingsDto)
  changes: EcommerceStoreSettingsDto;
}

export class TransitionEcommerceStoreDto extends VersionedStoreCommandDto {
  @ApiProperty({ enum: ecommerceStoreTransitions })
  @IsIn(ecommerceStoreTransitions)
  action: EcommerceStoreTransition;

  @ApiPropertyOptional({ maxLength: 250 })
  @ValidateIf((dto: TransitionEcommerceStoreDto, value) => dto.action === 'retire' || value !== undefined)
  @cleanText
  @IsString()
  @MaxLength(250)
  @Matches(singleLineText)
  reason?: string;
}

export class ListEcommerceStoreStaffDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ type: String, pattern: positiveVersionPattern.source })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(positiveVersionPattern)
  cursor?: string;
}

export class EcommerceStaffParamsDto {
  @IsUUID()
  storeId: string;

  @IsString()
  @Matches(positiveVersionPattern)
  userId: string;
}

export class UpdateEcommerceStoreStaffDto extends VersionedStoreCommandDto {
  @ApiProperty({ enum: ecommerceStaffCapabilities, isArray: true, maxItems: ecommerceStaffCapabilities.length })
  @IsArray()
  @ArrayMaxSize(ecommerceStaffCapabilities.length)
  @ArrayUnique()
  @IsIn(ecommerceStaffCapabilities, { each: true })
  capabilities: EcommerceStaffCapability[];
}

export class EcommerceAdminStoreDto extends EcommerceStoreSummaryDto {
  @ApiProperty({ enum: ecommerceStoreStates })
  state: EcommerceStoreState;

  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  version: string;

  @ApiProperty({ type: String, nullable: true, maxLength: 16 })
  defaultLocale: string | null;

  @ApiProperty({ type: String, nullable: true, maxLength: 3 })
  baseCurrency: string | null;

  @ApiProperty({ type: String, nullable: true, maxLength: 64 })
  timeZone: string | null;

  @ApiProperty({ type: String, nullable: true, maxLength: 40 })
  templateKey: string | null;

  @ApiProperty({ type: Number, nullable: true, minimum: 1 })
  templateVersion: number | null;

  @ApiProperty({ enum: ecommerceOwnerCapabilities, isArray: true })
  capabilities: EcommerceStoreCapability[];

  @ApiProperty()
  hasPublication: boolean;

  @ApiProperty({ type: String, nullable: true, maxLength: 253 })
  canonicalHostname: string | null;
}

export class ReadEcommerceAdminStoreDto {
  @ApiProperty({ type: EcommerceAdminStoreDto })
  store: EcommerceAdminStoreDto;
}

export class MutateEcommerceAdminStoreDto extends ReadEcommerceAdminStoreDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;
}

export class EcommerceStoreStaffDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  userId: string;

  @ApiProperty({ type: String, nullable: true })
  name: string | null;

  @ApiProperty({ enum: ecommerceStaffCapabilities, isArray: true })
  capabilities: EcommerceStaffCapability[];
}

export class ListEcommerceStoreStaffResponseDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ type: [EcommerceStoreStaffDto], maxItems: 50 })
  items: EcommerceStoreStaffDto[];

  @ApiProperty({ type: String, pattern: positiveVersionPattern.source, nullable: true })
  nextCursor: string | null;
}

export class MutateEcommerceStoreStaffResponseDto extends MutateEcommerceAdminStoreDto {
  @ApiProperty({ type: EcommerceStoreStaffDto })
  staff: EcommerceStoreStaffDto;
}
