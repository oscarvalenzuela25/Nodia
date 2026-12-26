import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsString, Matches } from 'class-validator';
import type { DeliveryConfig, TaxConfig } from '../checkout/quote-rules.js';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

const versionPattern = /^(?:0|[1-9]\d{0,18})$/;

// The same nested validators in quote-rules parse drafts, publications and stored
// snapshots. These descriptions keep their wire format visible in OpenAPI.
class DeliveryWindow {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ pattern: '^(0|[1-9][0-9]{0,17})$' }) feeMinor: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 365 }) minDays: number;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 365 }) maxDays: number;
  @ApiProperty({ example: '09:00' }) startTime: string;
  @ApiProperty({ example: '18:00' }) endTime: string;
}

class CarrierHandoff {
  @ApiProperty({ example: '07:00' }) startTime: string;
  @ApiProperty({ example: '08:30' }) endTime: string;
}

class DeliveryZone extends DeliveryWindow {
  @ApiProperty({ enum: ['CL'] }) countryCode: string;
  @ApiProperty({ maxLength: 16 }) regionCode: string;
  @ApiProperty({ type: [String], minItems: 1, maxItems: 100 }) communeCodes: string[];
  @ApiProperty({ type: [String], format: 'uuid', maxItems: 500 }) excludedVariantIds: string[];
  @ApiPropertyOptional({ type: CarrierHandoff, description: 'Store-local window for handing orders to the carrier.' })
  carrierHandoff?: CarrierHandoff;
}

class PickupPoint extends DeliveryWindow {
  @ApiProperty({ maxLength: 300 }) instructions: string;
}

class DeliverySettings {
  @ApiProperty({ enum: ['CLP'] }) currency: string;
  @ApiProperty({ format: 'uuid' }) locationId: string;
  @ApiProperty({ maxLength: 64 }) timeZone: string;
  @ApiProperty({ type: [String], format: 'date', minItems: 1, maxItems: 730 }) businessDates: string[];
  @ApiProperty({ example: '12:00' }) cutoff: string;
  @ApiProperty({ type: [DeliveryZone], maxItems: 100 }) zones: DeliveryZone[];
  @ApiProperty({ type: PickupPoint, nullable: true }) pickup: PickupPoint | null;
}

class TaxGroup {
  @ApiProperty({ maxLength: 40 }) code: string;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 10000 }) rateBps: number;
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: 500 }) variantIds: string[];
}

class TaxSettings {
  @ApiProperty({ enum: ['CLP'] }) currency: string;
  @ApiProperty({ enum: ['included'] }) priceMode: string;
  @ApiProperty({ enum: ['half_up_per_line'] }) rounding: string;
  @ApiProperty({ maxLength: 160 }) validationRef: string;
  @ApiProperty({ maxLength: 40 }) fiscalModel: string;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 10000 }) deliveryTaxBps: number;
  @ApiProperty({ type: [TaxGroup], minItems: 1, maxItems: 50 }) classes: TaxGroup[];
}

export class EcommercePublishCheckoutConfigDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, pattern: versionPattern.source })
  @IsString()
  @Matches(versionPattern)
  expectedVersion: string;
}

export class EcommerceSaveDeliveryConfigDto extends EcommercePublishCheckoutConfigDto {
  @ApiProperty({ type: DeliverySettings })
  @IsObject()
  config: unknown;
}

export class EcommerceSaveTaxConfigDto extends EcommercePublishCheckoutConfigDto {
  @ApiProperty({ type: TaxSettings })
  @IsObject()
  config: unknown;
}

class ConfigVersion {
  @ApiProperty({ type: String, pattern: versionPattern.source }) version: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) publishedRevisionId: string | null;
}

export class DeliveryConfigResponseDto extends ConfigVersion {
  @ApiProperty({ type: DeliverySettings, nullable: true })
  draft: DeliveryConfig | null;
}

export class DeliveryLocationDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ maxLength: 40 }) code: string;
  @ApiProperty({ maxLength: 160 }) name: string;
  @ApiProperty({ type: Boolean }) isActive: boolean;
}

export class DeliveryLocationsResponseDto {
  @ApiProperty({ type: [DeliveryLocationDto], maxItems: 1 }) items: DeliveryLocationDto[];
}

export class TaxConfigResponseDto extends ConfigVersion {
  @ApiProperty({ type: TaxSettings, nullable: true })
  draft: TaxConfig | null;
}
