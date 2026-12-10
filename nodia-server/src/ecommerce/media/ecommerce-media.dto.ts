import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsIn, IsInt, IsObject, IsUUID, Max, Min, ValidateBy, ValidateIf, ValidateNested,
} from 'class-validator';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { PRODUCT_IMAGE_LIMITS } from '../../product-image/product-image-content.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import {
  maxListingMedia, mediaInputTypes, mediaStates, validMediaAlt, type EcommerceMediaState, type MediaInputType,
} from './ecommerce-media-policy.js';

const optional = ValidateIf((_input, value) => value !== undefined);

export class EcommerceMediaVersionDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ example: '1' })
  @ValidateBy({
    name: 'mediaListingVersion',
    validator: { validate: isCatalogId, defaultMessage: () => 'business:ecommerce.invalid_input' },
  })
  expectedVersion: string;
}

export class MediaSourceDto {
  @ApiProperty({ enum: ['upload', 'productImage'] })
  @IsIn(['upload', 'productImage'])
  kind: 'upload' | 'productImage';

  @ApiPropertyOptional({ enum: mediaInputTypes })
  @ValidateIf(({ kind }: MediaSourceDto, value) => kind === 'upload' || value !== undefined)
  @IsIn(mediaInputTypes)
  mimeType?: MediaInputType;

  @ApiPropertyOptional({ minimum: 1, maximum: PRODUCT_IMAGE_LIMITS.sourceBytes })
  @ValidateIf(({ kind }: MediaSourceDto, value) => kind === 'upload' || value !== undefined)
  @IsInt()
  @Min(1)
  @Max(PRODUCT_IMAGE_LIMITS.sourceBytes)
  byteSize?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf(({ kind }: MediaSourceDto, value) => kind === 'productImage' || value !== undefined)
  @IsUUID('4')
  imageId?: string;
}

export class ReserveListingMediaDto extends EcommerceMediaVersionDto {
  @ApiProperty({ type: MediaSourceDto })
  @IsObject()
  @ValidateNested()
  @Type(() => MediaSourceDto)
  source: MediaSourceDto;
}

export class ListingMediaSlotDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  mediaId: string;

  @ApiProperty({ minimum: 1, maximum: maxListingMedia })
  @IsInt()
  @Min(1)
  @Max(maxListingMedia)
  position: number;

  @ApiProperty({ maxLength: 180 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.normalize('NFC').trim() : value)
  @ValidateBy({
    name: 'listingMediaAlt',
    validator: { validate: validMediaAlt, defaultMessage: () => 'business:ecommerce.media_invalid' },
  })
  altText: string;
}

export class SaveListingMediaDto extends EcommerceMediaVersionDto {
  @ApiProperty({ type: [ListingMediaSlotDto], maxItems: maxListingMedia })
  @IsArray()
  @ArrayMaxSize(maxListingMedia)
  @ValidateNested({ each: true })
  @Type(() => ListingMediaSlotDto)
  items: ListingMediaSlotDto[];
}

export class ListingProductImagesQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @optional
  @IsUUID('4')
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @optional
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^[1-9][0-9]?$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

class MediaDimensionsDto {
  @ApiProperty() width: number;
  @ApiProperty() height: number;
}

export class ListingMediaStatusDto {
  @ApiProperty({ format: 'uuid' }) businessId: string;
  @ApiProperty({ format: 'uuid' }) storeId: string;
  @ApiProperty({ format: 'uuid' }) listingId: string;
  @ApiProperty({ format: 'uuid' }) uploadId: string;
  @ApiProperty({ enum: mediaStates }) state: EcommerceMediaState;
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
  @ApiPropertyOptional({ type: MediaDimensionsDto }) dimensions?: MediaDimensionsDto;
  @ApiPropertyOptional() errorCode?: string;
  @ApiPropertyOptional({ format: 'uuid' }) requestKey?: string;
}

class ListingGalleryImageDto extends MediaDimensionsDto {
  @ApiProperty({ format: 'uuid' }) mediaId: string;
  @ApiProperty() position: number;
  @ApiProperty() altText: string;
}

export class ListingMediaGalleryDto {
  @ApiProperty({ format: 'uuid' }) businessId: string;
  @ApiProperty({ format: 'uuid' }) storeId: string;
  @ApiProperty({ format: 'uuid' }) listingId: string;
  @ApiProperty({ example: '1' }) listingVersion: string;
  @ApiProperty({ type: [ListingGalleryImageDto] }) items: ListingGalleryImageDto[];
  @ApiProperty({ type: [ListingMediaStatusDto] }) uploads: ListingMediaStatusDto[];
  @ApiPropertyOptional({ format: 'uuid' }) requestKey?: string;
}

class ReusableProductImageDto extends MediaDimensionsDto {
  @ApiProperty({ format: 'uuid' }) imageId: string;
  @ApiProperty() productId: string;
  @ApiProperty() productName: string;
  @ApiProperty() isCover: boolean;
}

export class ListingProductImagesDto {
  @ApiProperty({ type: [ReusableProductImageDto] }) items: ReusableProductImageDto[];
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) nextCursor: string | null;
}
