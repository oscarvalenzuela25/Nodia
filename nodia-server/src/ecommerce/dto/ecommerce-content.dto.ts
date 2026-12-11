import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsObject, IsString,
  IsUUID, Matches, MaxLength, ValidateIf, ValidateNested,
} from 'class-validator';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

export const templateKey = 'standard';
export const templateVersion = 1;
export const positiveVersionPattern = /^[1-9][0-9]{0,18}$/;
export const ecommerceAppearanceColorPattern = /^#[a-fA-F0-9]{6}$/;
export const maxEcommerceFaqItems = 50;

function DraftText(maxLength: number) {
  return applyDecorators(
    ApiProperty({ type: String, maxLength }),
    IsString(),
    MaxLength(maxLength),
    Matches(/^(?:[^\p{Cc}\p{Cs}]|[\r\n\t])*$/u),
  );
}

class TextSectionDto {
  @DraftText(120)
  title: string;

  @DraftText(4000)
  text: string;
}

class OptionalTextSectionDto extends TextSectionDto {
  @ApiProperty()
  @IsBoolean()
  enabled: boolean;
}

class ContactSectionDto extends OptionalTextSectionDto {
  @DraftText(254)
  email: string;

  @DraftText(40)
  phone: string;

  @DraftText(250)
  address: string;

  @DraftText(250)
  hours: string;
}

class FaqItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  id: string;

  @DraftText(200)
  question: string;

  @DraftText(2000)
  answer: string;
}

class FaqSectionDto {
  @ApiProperty()
  @IsBoolean()
  enabled: boolean;

  @DraftText(120)
  title: string;

  @ApiProperty({ type: [FaqItemDto], maxItems: maxEcommerceFaqItems })
  @IsArray()
  @ArrayMaxSize(maxEcommerceFaqItems)
  @ValidateNested({ each: true })
  @Type(() => FaqItemDto)
  items: FaqItemDto[];
}

export class EcommerceSectionsDto {
  @ApiProperty({ type: TextSectionDto })
  @IsObject()
  @ValidateNested()
  @Type(() => TextSectionDto)
  home: TextSectionDto;

  @ApiProperty({ type: TextSectionDto })
  @IsObject()
  @ValidateNested()
  @Type(() => TextSectionDto)
  products: TextSectionDto;

  @ApiProperty({ type: OptionalTextSectionDto })
  @IsObject()
  @ValidateNested()
  @Type(() => OptionalTextSectionDto)
  about: OptionalTextSectionDto;

  @ApiProperty({ type: ContactSectionDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ContactSectionDto)
  contact: ContactSectionDto;

  @ApiProperty({ type: FaqSectionDto })
  @IsObject()
  @ValidateNested()
  @Type(() => FaqSectionDto)
  faq: FaqSectionDto;
}

export class EcommerceAppearanceDto {
  @ApiProperty({ pattern: ecommerceAppearanceColorPattern.source })
  @Matches(ecommerceAppearanceColorPattern)
  background: string;

  @ApiProperty({ pattern: ecommerceAppearanceColorPattern.source })
  @Matches(ecommerceAppearanceColorPattern)
  accent: string;

  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  @ValidateIf((_input, value: unknown) => value !== null)
  @IsUUID('4')
  logoId: string | null;

  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  @ValidateIf((_input, value: unknown) => value !== null)
  @IsUUID('4')
  heroId: string | null;
}

export class SaveEcommerceDraftDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @Matches(positiveVersionPattern)
  expectedVersion: string;

  @ApiProperty({ type: EcommerceSectionsDto })
  @IsObject()
  @ValidateNested()
  @Type(() => EcommerceSectionsDto)
  sections: EcommerceSectionsDto;

  @ApiPropertyOptional({ type: EcommerceAppearanceDto })
  @ValidateIf((_input, value: unknown) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => EcommerceAppearanceDto)
  appearance?: EcommerceAppearanceDto;
}

export class EcommerceDraftDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  version: string;

  @ApiProperty({ enum: [templateKey] })
  templateKey: typeof templateKey;

  @ApiProperty({ enum: [templateVersion] })
  templateVersion: typeof templateVersion;

  @ApiProperty({ type: EcommerceSectionsDto })
  sections: EcommerceSectionsDto;

  @ApiPropertyOptional({ type: EcommerceAppearanceDto })
  appearance?: EcommerceAppearanceDto;

  @ApiProperty({ format: 'date-time', type: String })
  updatedAt: string;
}

export class ReadEcommerceDraftDto {
  @ApiProperty({ type: EcommerceDraftDto, nullable: true })
  draft: EcommerceDraftDto | null;
}

export class SaveEcommerceDraftResponseDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;

  @ApiProperty({ type: EcommerceDraftDto })
  draft: EcommerceDraftDto;
}
