import { ApiProperty } from '@nestjs/swagger';
import { storefrontHostnamePattern } from '../storefront/storefront-host.js';
import { positiveVersionPattern, templateKey, templateVersion } from './ecommerce-content.dto.js';

export const storefrontColorPattern = /^#[a-fA-F0-9]{6}$/;
export const storefrontTitleMaxLength = 120;
export const storefrontTextMaxLength = 4000;

class StorefrontThemeDto {
  @ApiProperty({ pattern: storefrontColorPattern.source })
  background: string;

  @ApiProperty({ pattern: storefrontColorPattern.source })
  accent: string;
}

export class StorefrontTextSectionDto {
  @ApiProperty({ minLength: 1, maxLength: storefrontTitleMaxLength })
  title: string;

  @ApiProperty({ maxLength: storefrontTextMaxLength })
  text: string;
}

class StorefrontContentDto {
  @ApiProperty({ type: StorefrontTextSectionDto })
  home: StorefrontTextSectionDto;

  @ApiProperty({ type: StorefrontTextSectionDto })
  products: StorefrontTextSectionDto;

  @ApiProperty({ type: StorefrontTextSectionDto, nullable: true })
  about: StorefrontTextSectionDto | null;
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
