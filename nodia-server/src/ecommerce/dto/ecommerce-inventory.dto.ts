import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsUUID, Max, Min,
  ValidateBy, ValidateIf,
} from 'class-validator';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { PRODUCT_MEASUREMENT_UNITS, type ProductMeasurementUnit } from '../../product/product-measurement-unit.js';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

export const inventoryPageLimit = 100;
const statuses = ['all', 'sellable', 'issues'] as const;
const reasons = [
  'NOT_ENROLLED', 'SHADOW', 'SUSPENDED', 'LOCATION_INACTIVE', 'UNIT_MISMATCH',
  'TRACKING_REQUIRED', 'ZERO_STOCK_ALLOWED', 'SKU_INACTIVE', 'NOT_PUBLISHED',
  'BALANCE_CONFLICT', 'INSUFFICIENT',
] as const;
export type InventoryIssue = (typeof reasons)[number];

const optional = ValidateIf((_object, value) => value !== undefined);

export class InventoryQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: inventoryPageLimit, default: 20 })
  @optional
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^[1-9][0-9]{0,2}$/.test(value) ? Number(value) : value)
  @IsInt()
  @Min(1)
  @Max(inventoryPageLimit)
  limit?: number;

  @ApiPropertyOptional({ type: String, maxLength: 19 })
  @optional
  @ValidateBy({
    name: 'inventoryCursor',
    validator: { validate: isCatalogId, defaultMessage: () => 'business:ecommerce.invalid_input' },
  })
  cursor?: string;

  @ApiPropertyOptional({ enum: statuses, default: 'all' })
  @optional
  @IsIn(statuses)
  status?: (typeof statuses)[number];
}

export class AvailabilityQueryDto {
  @ApiProperty({ isArray: true, type: String, format: 'uuid', minItems: 1, maxItems: inventoryPageLimit })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? [value] : value)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(inventoryPageLimit)
  @ArrayUnique(value => typeof value === 'string' ? value.toLowerCase() : value)
  @IsUUID('4', { each: true })
  variantId: string[];
}

export class InventoryItemDto {
  @ApiProperty({ format: 'uuid' })
  variantId: string;

  @ApiProperty()
  productId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  code: string | null;

  @ApiProperty({ enum: PRODUCT_MEASUREMENT_UNITS })
  measurementUnit: ProductMeasurementUnit;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  locationId: string | null;

  @ApiProperty({ type: String, nullable: true })
  recordedBalanceMillis: string | null;

  @ApiProperty({ type: String, nullable: true })
  heldMillis: string | null;

  @ApiProperty({ type: String, nullable: true })
  availableMillis: string | null;

  @ApiProperty()
  isSellable: boolean;

  @ApiPropertyOptional({ enum: reasons })
  reasonCode?: InventoryIssue;
}

export class InventoryPageDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ type: [InventoryItemDto] })
  items: InventoryItemDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null;

  @ApiProperty({ format: 'date-time' })
  observedAt: string;
}

export class AvailabilityItemDto {
  @ApiProperty({ format: 'uuid' })
  variantId: string;

  @ApiProperty({ enum: ['in_stock', 'out_of_stock', 'unavailable', 'unknown'] })
  availability: 'in_stock' | 'out_of_stock' | 'unavailable' | 'unknown';
}

export class AvailabilityDto {
  @ApiProperty({ type: [AvailabilityItemDto] })
  items: AvailabilityItemDto[];

  @ApiProperty({ format: 'date-time' })
  observedAt: string;
}
