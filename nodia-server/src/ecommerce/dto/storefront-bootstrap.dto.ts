import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { storefrontHostnamePattern } from '../storefront/storefront-host.js';
import {
  ecommerceAppearanceColorPattern, maxEcommerceFaqItems, positiveVersionPattern, templateKey, templateVersion,
} from './ecommerce-content.dto.js';

export const storefrontColorPattern = ecommerceAppearanceColorPattern;
export const storefrontTitleMaxLength = 120;
export const storefrontTextMaxLength = 4000;
export const storefrontImagePathPattern = /^\/media\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/[0-9a-f]{64}$/;
export const storefrontCompositionVersion = 2;

export class StorefrontImageDto {
  @ApiProperty({ pattern: storefrontImagePathPattern.source })
  path: string;

  @ApiProperty({ maxLength: 180 })
  altText: string;

  @ApiProperty()
  width: number;

  @ApiProperty()
  height: number;
}

class StorefrontThemeDto {
  @ApiProperty({ pattern: storefrontColorPattern.source })
  background: string;

  @ApiProperty({ pattern: storefrontColorPattern.source })
  accent: string;

  @ApiPropertyOptional({ type: StorefrontImageDto, nullable: true })
  logo?: StorefrontImageDto | null;
}

export class StorefrontTextSectionDto {
  @ApiProperty({ minLength: 1, maxLength: storefrontTitleMaxLength })
  title: string;

  @ApiProperty({ maxLength: storefrontTextMaxLength })
  text: string;
}

class StorefrontHomeDto extends StorefrontTextSectionDto {
  @ApiPropertyOptional({ type: StorefrontImageDto, nullable: true })
  hero?: StorefrontImageDto | null;
}

class StorefrontContactDto extends StorefrontTextSectionDto {
  @ApiProperty({ maxLength: 254 }) email: string;
  @ApiProperty({ maxLength: 40 }) phone: string;
  @ApiProperty({ maxLength: 250 }) address: string;
  @ApiProperty({ maxLength: 250 }) hours: string;
}

class StorefrontFaqItemDto {
  @ApiProperty({ maxLength: 200 }) question: string;
  @ApiProperty({ maxLength: 2000 }) answer: string;
}

class StorefrontFaqDto {
  @ApiProperty({ maxLength: storefrontTitleMaxLength }) title: string;
  @ApiProperty({ type: [StorefrontFaqItemDto], maxItems: maxEcommerceFaqItems })
  items: StorefrontFaqItemDto[];
}

class StorefrontContentDto {
  @ApiProperty({ type: StorefrontHomeDto })
  home: StorefrontHomeDto;

  @ApiProperty({ type: StorefrontTextSectionDto })
  products: StorefrontTextSectionDto;

  @ApiProperty({ type: StorefrontTextSectionDto, nullable: true })
  about: StorefrontTextSectionDto | null;

  @ApiPropertyOptional({ type: StorefrontContactDto, nullable: true })
  contact?: StorefrontContactDto | null;

  @ApiPropertyOptional({ type: StorefrontFaqDto, nullable: true })
  faq?: StorefrontFaqDto | null;
}

export class StorefrontPublicationDto {
  @ApiProperty({ minLength: 1, maxLength: storefrontTitleMaxLength })
  displayName: string;

  @ApiProperty({ maxLength: 16, example: 'es-CL' })
  locale: string;

  @ApiProperty({ pattern: '^[A-Z]{3}$', example: 'CLP' })
  currency: string;

  @ApiProperty({ maxLength: 64, example: 'America/Santiago' })
  timeZone: string;

  @ApiProperty({ enum: [templateKey] })
  templateKey: typeof templateKey;

  @ApiProperty({ enum: [templateVersion] })
  templateVersion: typeof templateVersion;

  @ApiProperty({ type: StorefrontThemeDto })
  theme: StorefrontThemeDto;

  @ApiProperty({ type: StorefrontContentDto })
  content: StorefrontContentDto;
}

export class StorefrontBootstrapDto extends StorefrontPublicationDto {
  @ApiProperty({ maxLength: 253, pattern: storefrontHostnamePattern.source })
  host: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ pattern: positiveVersionPattern.source })
  revision: string;

  @ApiPropertyOptional({ type: Boolean, enum: [true] })
  catalogDiscovery?: true;

  @ApiProperty({ type: Boolean, example: false, description: 'Always false for the storefront bootstrap' })
  acceptsNewOrders: false;
}

export class StorefrontAliasDto {
  @ApiProperty({ maxLength: 253, pattern: storefrontHostnamePattern.source })
  canonicalHost: string;
}

export class StorefrontErrorDto {
  @ApiProperty()
  statusCode: number;

  @ApiProperty()
  code: string;

  @ApiProperty()
  error: string;

  @ApiProperty()
  message: string;

  @ApiProperty({ format: 'uuid' })
  correlationId: string;
}
