import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsObject, IsString,
  IsUUID, Matches, MaxLength, ValidateNested,
} from 'class-validator';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

export const templateKey = 'standard';
export const templateVersion = 1;
export const positiveVersionPattern = /^[1-9][0-9]{0,18}$/;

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

  @ApiProperty({ type: [FaqItemDto], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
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
