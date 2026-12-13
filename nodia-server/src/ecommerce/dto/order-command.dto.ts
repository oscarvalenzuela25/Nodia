import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Equals, IsISO8601, IsObject, Matches, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { EcommerceOrderVersionDto } from './order-version.dto.js';
import { fulfillmentStates, orderStates } from './order-read.dto.js';

export { EcommerceOrderVersionDto };

const optional = ValidateIf((_, value) => value !== undefined);
const evidence = Matches(/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/);
const text = Matches(/^[^\s\p{Cc}\p{Cf}](?:[^\p{Cc}\p{Cf}]*[^\s\p{Cc}\p{Cf}])?$/u);

export class EcommerceDispatchOrderDto extends EcommerceOrderVersionDto {
  @ApiProperty({ maxLength: 80 }) @MaxLength(80) @text carrier: string;
  @ApiProperty({ maxLength: 80 }) @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/) trackingCode: string;
  @ApiPropertyOptional({ maxLength: 512 }) @optional @MaxLength(512) @text trackingUrl?: string;
}

class ObservedOrderDto extends EcommerceOrderVersionDto {
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/)
  occurredAt: string;
}

export class EcommerceDeliverOrderDto extends ObservedOrderDto {
  @ApiPropertyOptional() @optional @evidence evidenceReference?: string;
}

// The pilot has no issuer for pickup codes. Only verified manual collection is configured.
class ManualVerificationDto {
  @ApiProperty({ enum: ['manual'] }) @Equals('manual') kind: 'manual';
  @ApiProperty() @evidence evidenceReference: string;
}

export class EcommerceCollectOrderDto extends ObservedOrderDto {
  @ApiProperty({ type: ManualVerificationDto }) @IsObject() @ValidateNested() @Type(() => ManualVerificationDto)
  verification: ManualVerificationDto;
}

export class EcommerceCancelOrderDto extends EcommerceOrderVersionDto {
  @ApiProperty({ maxLength: 500 }) @MaxLength(500) @text reason: string;
}

export class OrderCommandReceiptDto {
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty() version: string;
  @ApiProperty({ enum: [...orderStates] }) orderState: typeof orderStates[number];
  @ApiProperty({ enum: [...fulfillmentStates] }) fulfillmentState: typeof fulfillmentStates[number];
}
