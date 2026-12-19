import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  CV_LINKEDIN_MAX_PROMPT_LENGTH,
  CV_LINKEDIN_PROMPT_MODES,
  CV_LINKEDIN_TARGETS,
  type LinkedInPromptMode,
  type LinkedInTarget,
} from '../engine/linkedin-generation.js';
import { normalizeLinkedInText } from '../policies/nodia-cv-linkedin-content.js';
import {
  CV_CONTENT_LANGUAGES,
  type CvContentLanguage,
} from '../types/nodia-cv-profile.types.js';
import { NodiaCvSelectionDto } from './nodia-cv-generation.dto.js';
import { NodiaCvLinkedInLinkDto } from './nodia-cv-linkedin-content.dto.js';

const present = ValidateIf((_object, value: unknown) => value !== undefined);

class NodiaCvLinkedInRequestDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID('4')
  request_key!: string;

  @ApiProperty({ minimum: 1, maximum: 2_147_483_647 })
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  profile_revision!: number;

  @ApiProperty({ type: NodiaCvSelectionDto })
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvSelectionDto)
  selection!: NodiaCvSelectionDto;
}

export class StartNodiaCvLinkedInGenerationDto extends NodiaCvLinkedInRequestDto {
  @ApiProperty({ enum: CV_CONTENT_LANGUAGES })
  @IsIn(CV_CONTENT_LANGUAGES)
  language!: CvContentLanguage;

  @ApiProperty({ enum: CV_LINKEDIN_TARGETS })
  @IsIn(CV_LINKEDIN_TARGETS)
  target!: LinkedInTarget;

  @ApiProperty({ type: String, minLength: 64, maxLength: 64 })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  base_target_sha256!: string;

  @ApiProperty({ type: Boolean })
  @IsBoolean()
  include_profile!: boolean;

  @ApiProperty({ enum: CV_LINKEDIN_PROMPT_MODES })
  @IsIn(CV_LINKEDIN_PROMPT_MODES)
  prompt_mode!: LinkedInPromptMode;

  @ApiPropertyOptional({
    type: String,
    maxLength: CV_LINKEDIN_MAX_PROMPT_LENGTH,
  })
  @present
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeLinkedInText(value) : value,
  )
  @IsString()
  @MaxLength(CV_LINKEDIN_MAX_PROMPT_LENGTH)
  prompt_text?: string;

  @ApiPropertyOptional({ type: String, maxLength: 80 })
  @present
  @IsString()
  @Matches(/^[a-z0-9-]+(?:\.v[1-9][0-9]*)$/)
  @MaxLength(80)
  default_prompt_version?: string;

  @ApiPropertyOptional({ type: NodiaCvLinkedInLinkDto, nullable: true })
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInLinkDto)
  about_link?: NodiaCvLinkedInLinkDto | null;
}

class NodiaCvLinkedInTranslationSourceDto {
  @ApiPropertyOptional({ maxLength: 220 })
  @present
  @IsString()
  headline?: string;

  @ApiPropertyOptional({ maxLength: 2600 })
  @present
  @IsString()
  about?: string;

  @ApiPropertyOptional({ type: NodiaCvLinkedInLinkDto })
  @present
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInLinkDto)
  about_link?: NodiaCvLinkedInLinkDto;
}

export class StartNodiaCvLinkedInTranslationDto extends NodiaCvLinkedInRequestDto {
  @ApiProperty({ minimum: 0, maximum: 2_147_483_647 })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  content_revision!: number;

  @ApiProperty({ enum: CV_CONTENT_LANGUAGES })
  @IsIn(CV_CONTENT_LANGUAGES)
  source_language!: CvContentLanguage;

  @ApiProperty({ type: String, minLength: 64, maxLength: 64 })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  base_draft_sha256!: string;

  @ApiProperty({ type: NodiaCvLinkedInTranslationSourceDto })
  @IsObject()
  @ValidateNested()
  @Type(() => NodiaCvLinkedInTranslationSourceDto)
  source!: NodiaCvLinkedInTranslationSourceDto;
}
