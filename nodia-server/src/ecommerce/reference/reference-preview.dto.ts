import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Matches } from 'class-validator';
import type { ReferencePreviewStatus } from './reference-preview.repository.js';

const revisionPattern = /^[1-9]\d{0,18}:[1-9]\d{0,18}:(?:0|[1-9]\d{0,18})$/;
const digestPattern = /^[0-9a-f]{64}$/;

export class ReferencePreviewMediaParamsDto {
  @IsUUID('4')
  id: string;

  @IsString()
  @Matches(digestPattern)
  digest: string;
}

export class ReferencePreviewMediaQueryDto {
  @ApiProperty({ pattern: revisionPattern.source, example: '2:1:3' })
  @IsString()
  @Matches(revisionPattern)
  revision: string;
}

class ReferencePreviewImageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ pattern: digestPattern.source }) digest: string;
}

class ReferencePreviewProductDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty({ type: Number, nullable: true, minimum: 0, maximum: 2147483647, description: 'CLP, integer pesos' })
  price: number | null;
  @ApiProperty({ type: ReferencePreviewImageDto, nullable: true }) image: ReferencePreviewImageDto | null;
}

class ReferencePreviewThemeDto {
  @ApiProperty() background: string;
  @ApiProperty() accent: string;
}

export class ReferencePreviewStorefrontDto {
  @ApiProperty({ pattern: revisionPattern.source }) revision: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ maxLength: 16 }) locale: string;
  @ApiProperty({ type: ReferencePreviewThemeDto }) theme: ReferencePreviewThemeDto;
  @ApiProperty({ type: [ReferencePreviewProductDto], maxItems: 24 }) products: ReferencePreviewProductDto[];
  @ApiProperty() hasMore: boolean;
}

export class ReferencePreviewResponseDto {
  @ApiProperty({ enum: ['inactive', 'unpublished', 'published'] }) state: ReferencePreviewStatus;
  @ApiProperty({ type: ReferencePreviewStorefrontDto, nullable: true }) storefront: ReferencePreviewStorefrontDto | null;
}
