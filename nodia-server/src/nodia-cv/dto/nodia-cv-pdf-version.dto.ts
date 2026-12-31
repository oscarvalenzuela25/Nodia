import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  CV_GENERAL_PDF_CAPACITY,
  CV_MARKDOWN_MAX_LENGTH,
  CV_PDF_LIMITS,
  CV_PDF_TEMPLATES,
  type CvPdfDocument,
  type CvPdfLanguage,
  type CvPdfTemplate,
} from '../pdf/nodia-cv-pdf-contract.js';
import type {
  CvDraftRequirement,
  CvEvidenceFact,
  CvTechnologyDestination,
  CvTechnologyOption,
} from '../engine/index.js';
import type { CvDraftReviewEvidence, CvTechnologyReview } from '../types/nodia-cv-generation.types.js';
import { NodiaCvTechnologyReviewDto } from './nodia-cv-draft.dto.js';

const languages = ['es', 'en'] as const;
const queryInteger = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' && /^[1-9][0-9]*$/.test(value)
    ? Number(value)
    : value,
);
const versionNameLength = 200;
const validVersionName = /^[^\p{Cc}\p{Cs}\p{Bidi_Control}]+$/u;
const normalizeVersionName = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.normalize('NFC').trim() : value,
);

class NodiaCvDraftRevisionDto {
  @ApiProperty({ type: Number, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  revision!: number;
}

export class PrepareNodiaCvPdfDto extends NodiaCvDraftRevisionDto {
  @ApiProperty({ enum: CV_PDF_TEMPLATES })
  @IsIn(CV_PDF_TEMPLATES)
  template!: CvPdfTemplate;
}

export class NodiaCvVersionLanguageDto {
  @ApiPropertyOptional({ enum: languages })
  @ValidateIf((_input: unknown, value: unknown) => value !== undefined)
  @IsIn(languages)
  language?: CvPdfLanguage;
}

export class PreviewNodiaCvVersionDto extends NodiaCvVersionLanguageDto {
  @ApiProperty({ enum: CV_PDF_TEMPLATES })
  @IsIn(CV_PDF_TEMPLATES)
  template!: CvPdfTemplate;
}

export class RenameNodiaCvVersionDto {
  @ApiProperty({ type: String, minLength: 1, maxLength: versionNameLength })
  @normalizeVersionName
  @IsString()
  @Length(1, versionNameLength)
  @Matches(validVersionName)
  name!: string;
}

export class NodiaCvVersionRequestDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID('4')
  request_key!: string;
}

export class CopyNodiaCvVersionDto extends IntersectionType(
  NodiaCvVersionRequestDto,
  NodiaCvVersionLanguageDto,
) {}

export class NodiaCvVerifiedVersionSourceDto extends NodiaCvDraftRevisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID('4')
  generation_id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID('4')
  artifact_id!: string;

  @ApiProperty({ type: String, pattern: '^[0-9a-f]{64}$' })
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  sha256!: string;
}

class NodiaCvVersionArtifactsDto extends IntersectionType(
  NodiaCvVersionRequestDto,
  NodiaCvVerifiedVersionSourceDto,
) {
  @ApiPropertyOptional({ type: NodiaCvVerifiedVersionSourceDto })
  @ValidateIf((_input: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @IsObject()
  @Type(() => NodiaCvVerifiedVersionSourceDto)
  alternate?: NodiaCvVerifiedVersionSourceDto;
}

export class SaveNodiaCvVersionDto extends NodiaCvVersionArtifactsDto {
  @ApiPropertyOptional({ type: String, minLength: 1, maxLength: versionNameLength })
  @ValidateIf((_input: unknown, value: unknown) => value !== undefined)
  @normalizeVersionName
  @IsString()
  @Length(1, versionNameLength)
  @Matches(validVersionName)
  name?: string;
}

export class NodiaCvContentRevisionDto {
  @ApiProperty({ type: Number, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  content_revision!: number;
}

export class ReplaceNodiaCvVersionDto extends IntersectionType(
  NodiaCvVersionArtifactsDto,
  NodiaCvContentRevisionDto,
) {}

export class UpdateNodiaCvVersionMarkdownDto extends NodiaCvContentRevisionDto {
  @ApiProperty({ enum: languages })
  @IsIn(languages)
  language!: CvPdfLanguage;

  @ApiProperty({ type: String, minLength: 1, maxLength: CV_MARKDOWN_MAX_LENGTH })
  @IsString()
  @Length(1, CV_MARKDOWN_MAX_LENGTH)
  markdown!: string;
}

export class NodiaCvVersionPublicationDto extends NodiaCvContentRevisionDto {
  @ApiProperty({ type: Boolean })
  @IsBoolean()
  published!: boolean;
}

export class NodiaCvPublicPdfQueryDto extends NodiaCvVersionLanguageDto {
  @ApiPropertyOptional({ enum: CV_PDF_TEMPLATES })
  @ValidateIf((_input: unknown, value: unknown) => value !== undefined)
  @IsIn(CV_PDF_TEMPLATES)
  template?: CvPdfTemplate;
}

export class NodiaCvVersionContentDto {
  @ApiProperty({ enum: languages })
  language!: CvPdfLanguage;

  @ApiProperty({ type: String })
  markdown!: string;
}

export class NodiaCvPublicVersionDto extends NodiaCvVersionContentDto {
  @ApiProperty({ enum: languages, isArray: true })
  available_languages!: CvPdfLanguage[];

  @ApiProperty({ enum: CV_PDF_TEMPLATES })
  template!: CvPdfTemplate;

  @ApiProperty({ type: Object })
  document!: CvPdfDocument;

  @ApiPropertyOptional({ type: String, pattern: '^\\+[1-9]\\d{6,14}$' })
  whatsapp_phone?: string;
}

export class NodiaCvNextVersionNumberDto {
  @ApiProperty({ type: Number, minimum: 1, maximum: 2147483647 })
  version_number!: number;
}

export class ListNodiaCvVersionsDto {
  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 10000, default: 1 })
  @queryInteger
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 50, default: 10 })
  @queryInteger
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;
}

export class NodiaCvPdfVerificationDto {
  @ApiProperty({ enum: ['a4'] }) format!: 'a4';
  @ApiProperty({ type: String }) renderer!: string;
  @ApiProperty({ type: String, pattern: '^[0-9a-f]{64}$' }) sha256!: string;
  @ApiProperty({ type: Number, minimum: 1, maximum: CV_GENERAL_PDF_CAPACITY.pages })
  page_count!: number;
  @ApiProperty({ type: String }) extracted_text!: string;
  @ApiProperty({ type: Boolean }) missing_contact!: boolean;
}

export class NodiaCvPreparedPdfDto extends NodiaCvPdfVerificationDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) generation_id!: string;
  @ApiProperty({ type: Number, minimum: 1 }) revision!: number;
  @ApiProperty({ enum: CV_PDF_TEMPLATES }) template!: CvPdfTemplate;
  @ApiProperty({ enum: languages }) language!: (typeof languages)[number];
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
}

export class NodiaCvSavedPreviewDto extends NodiaCvPdfVerificationDto {
  @ApiProperty({ enum: CV_PDF_TEMPLATES }) template!: CvPdfTemplate;
  @ApiProperty({ enum: languages }) language!: (typeof languages)[number];
  @ApiProperty({ type: String, format: 'byte', maxLength: Math.ceil(CV_PDF_LIMITS.bytes / 3) * 4 })
  pdf_base64!: string;
}

export class NodiaCvVersionSummaryDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiPropertyOptional({ enum: ['profile'] }) kind?: 'profile';
  @ApiProperty({ type: Number, minimum: 1 }) version_number!: number;
  @ApiProperty({ type: String, nullable: true, maxLength: versionNameLength })
  name!: string | null;
  @ApiProperty({ type: String }) profile_name!: string;
  @ApiProperty({ type: String, nullable: true }) vacancy_title!: string | null;
  @ApiProperty({ type: String, nullable: true }) vacancy_company!:
    string | null;
  @ApiProperty({ enum: languages }) language!: (typeof languages)[number];
  @ApiProperty({ enum: languages, isArray: true }) available_languages!: CvPdfLanguage[];
  @ApiProperty({ type: Number, minimum: 1 }) content_revision!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) synced_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) public_slug!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) published_at!: Date | null;
  @ApiProperty({ enum: CV_PDF_TEMPLATES }) template!: CvPdfTemplate;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

class NodiaCvSavedRequirementDto implements CvDraftRequirement {
  @ApiProperty({ type: String }) id!: string;
  @ApiProperty({ type: String }) quote!: string;
  @ApiProperty({ enum: ['required', 'preferred', 'uncertain'] })
  kind!: CvDraftRequirement['kind'];
  @ApiProperty({ enum: ['supported', 'confirm', 'omitted', 'gap'] })
  coverage!: CvDraftRequirement['coverage'];
  @ApiProperty({ type: [String] }) evidenceIds!: string[];
}

class NodiaCvSavedFactDto implements CvEvidenceFact {
  @ApiProperty({ type: String }) id!: string;
  @ApiProperty({ type: String }) groupId!: string;
  @ApiProperty({ type: String }) section!: CvEvidenceFact['section'];
  @ApiProperty({ type: String }) field!: string;
  @ApiProperty({ type: String }) text!: string;
}

class NodiaCvSavedEvidenceDto implements CvDraftReviewEvidence {
  @ApiProperty({ type: String }) requirement_id!: string;
  @ApiProperty({ type: String }) source!: string;
  @ApiProperty({ type: String }) detail!: string;
}

class NodiaCvSavedTechnologyOptionDto implements CvTechnologyOption {
  @ApiProperty({ type: String }) name!: string;
  @ApiProperty({ enum: ['required', 'preferred', 'uncertain', 'outside'] })
  kind!: CvTechnologyOption['kind'];
  @ApiProperty({ type: Boolean }) in_profile!: boolean;
  @ApiProperty({ type: [String] }) requirement_ids!: string[];
}

class NodiaCvSavedTechnologyDestinationDto implements CvTechnologyDestination {
  @ApiProperty({ type: String }) id!: string;
  @ApiPropertyOptional({ type: String }) name?: string;
}

export class NodiaCvVersionAnalysisDto {
  @ApiProperty({ type: [NodiaCvSavedRequirementDto] })
  requirements!: CvDraftRequirement[];
  @ApiProperty({ type: [NodiaCvSavedFactDto] }) facts!: CvEvidenceFact[];
  @ApiProperty({ type: [NodiaCvSavedEvidenceDto] })
  evidence!: CvDraftReviewEvidence[];
  @ApiPropertyOptional({ type: [String], maxItems: 128 })
  confirmed_requirement_ids?: string[];
  @ApiPropertyOptional({ type: [NodiaCvSavedTechnologyOptionDto] })
  technology_options?: CvTechnologyOption[];
  @ApiPropertyOptional({ type: [NodiaCvSavedTechnologyDestinationDto] })
  technology_destinations?: CvTechnologyDestination[];
  @ApiPropertyOptional({ type: NodiaCvTechnologyReviewDto })
  technologies?: CvTechnologyReview;
}

export class NodiaCvVersionDetailDto extends IntersectionType(
  NodiaCvVersionSummaryDto,
  NodiaCvPdfVerificationDto,
) {
  @ApiProperty({ type: NodiaCvVersionAnalysisDto, nullable: true })
  analysis!: NodiaCvVersionAnalysisDto | null;
}

export class NodiaCvSavedVersionDto extends NodiaCvVersionDetailDto {
  @ApiPropertyOptional({ type: String, pattern: '^[0-9a-f]{64}$' })
  alternate_sha256?: string;
}

export class NodiaCvVersionPageDto {
  @ApiProperty({ type: [NodiaCvVersionSummaryDto] })
  items!: NodiaCvVersionSummaryDto[];
  @ApiProperty({ type: Number }) page!: number;
  @ApiProperty({ type: Number }) limit!: number;
  @ApiProperty({ type: Number }) total!: number;
}
