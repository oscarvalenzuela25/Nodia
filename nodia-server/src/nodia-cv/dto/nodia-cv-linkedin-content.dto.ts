import { ValidationPipe } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { nodiaCvProfileError } from '../policies/nodia-cv-profile-errors.js';
import {
  CV_CONTENT_LANGUAGES,
  type CvContentLanguage,
} from '../types/nodia-cv-profile.types.js';

const present = ValidateIf((_object, value: unknown) => value !== undefined);
const maxRevision = 2_147_483_647;

export class NodiaCvLinkedInLinkDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  label!: string;

  @ApiProperty({ format: 'uri', maxLength: 2048 })
  @IsString()
  url!: string;
}

class NodiaCvLinkedInTextDto {
  @ApiProperty({ maxLength: 220 })
  @IsString()
  headline!: string;

  @ApiProperty({ maxLength: 2600 })
  @IsString()
  about!: string;

  @ApiPropertyOptional({ type: NodiaCvLinkedInLinkDto })
  @present
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInLinkDto)
  about_link?: NodiaCvLinkedInLinkDto;
}

class NodiaCvLinkedInTextVariantsDto {
  @ApiPropertyOptional({ type: NodiaCvLinkedInTextDto })
  @present
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInTextDto)
  es?: NodiaCvLinkedInTextDto;

  @ApiPropertyOptional({ type: NodiaCvLinkedInTextDto })
  @present
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInTextDto)
  en?: NodiaCvLinkedInTextDto;
}

export class ReplaceNodiaCvLinkedInContentDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(maxRevision)
  expected_revision!: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(maxRevision)
  expected_profile_revision!: number;

  @ApiProperty({ type: NodiaCvLinkedInTextVariantsDto, minProperties: 1 })
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInTextVariantsDto)
  variants!: NodiaCvLinkedInTextVariantsDto;

  @ApiProperty({ enum: CV_CONTENT_LANGUAGES, isArray: true, maxItems: 2 })
  @IsArray()
  @ArrayMaxSize(2)
  @ArrayUnique()
  @IsIn(CV_CONTENT_LANGUAGES, { each: true })
  reviewed_languages!: CvContentLanguage[];
}

class NodiaCvLinkedInVariantDto extends NodiaCvLinkedInTextDto {
  @ApiProperty({ type: Number, nullable: true, minimum: 1 })
  reviewed_profile_revision!: number | null;
}

class NodiaCvLinkedInVariantsDto {
  @ApiPropertyOptional({ type: NodiaCvLinkedInVariantDto })
  es?: NodiaCvLinkedInVariantDto;

  @ApiPropertyOptional({ type: NodiaCvLinkedInVariantDto })
  en?: NodiaCvLinkedInVariantDto;
}

export class NodiaCvLinkedInContentDto {
  @ApiProperty({ type: String, format: 'uuid' })
  profile_id!: string;

  @ApiProperty({ minimum: 0 })
  revision!: number;

  @ApiProperty({ minimum: 1 })
  profile_revision!: number;

  @ApiProperty({ enum: CV_CONTENT_LANGUAGES })
  primary_language!: CvContentLanguage;

  @ApiProperty({ type: NodiaCvLinkedInVariantsDto })
  variants!: NodiaCvLinkedInVariantsDto;
}

export const linkedinContentValidation = new ValidationPipe({
  expectedType: ReplaceNodiaCvLinkedInContentDto,
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: () => nodiaCvProfileError('invalid_linkedin_content'),
});
