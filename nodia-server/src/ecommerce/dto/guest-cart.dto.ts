import { ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Equals, IsInt, IsObject, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { maxLineUnits } from '../checkout/quote-rules.js';

export class EcommerceSetCartItemDto {
  @ApiProperty({ minimum: 1, maximum: maxLineUnits })
  @IsInt()
  @Min(1)
  @Max(maxLineUnits)
  quantity: number;
}

export class DestinationDto {
  @ApiProperty()
  @Matches(/^[A-Z]{2}$/)
  countryCode: string;

  @ApiProperty()
  @Matches(/^[A-Z0-9-]{1,16}$/)
  regionCode: string;

  @ApiProperty()
  @Matches(/^[A-Z0-9-]{1,16}$/)
  communeCode: string;
}

const singleLine = /^(?!\s)(?!.*\s$)[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u;
const optional = ValidateIf((_input, value) => value !== undefined);

export class ShippingAddressDto extends DestinationDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @Matches(singleLine)
  @MaxLength(120)
  street: string;

  @ApiProperty({ maxLength: 24 })
  @IsString()
  @Matches(singleLine)
  @MaxLength(24)
  houseNumber: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @optional
  @IsString()
  @Matches(singleLine)
  @MaxLength(120)
  addressExtra?: string;
}

class CartRevisionDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  @Matches(/^[1-9][0-9]{0,18}$/)
  cartVersion: string;
}

export class EcommerceDeliveryOptionsDto extends CartRevisionDto {
  @ApiPropertyOptional({ type: DestinationDto })
  @optional
  @IsObject()
  @ValidateNested()
  @Type(() => DestinationDto)
  destination?: DestinationDto;
}

export class ShippingDto {
  @ApiProperty({ enum: ['shipping'] })
  @Equals('shipping')
  kind: 'shipping';

  @ApiProperty({ type: ShippingAddressDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  address: ShippingAddressDto;
}

export class PickupDto {
  @ApiProperty({ enum: ['pickup'] })
  @Equals('pickup')
  kind: 'pickup';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  pickupPointId: string;
}

export class EcommerceCreateQuoteDto extends CartRevisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  deliveryOptionId: string;

  @ApiProperty({ oneOf: [{ $ref: getSchemaPath(ShippingDto) }, { $ref: getSchemaPath(PickupDto) }] })
  @IsObject()
  @ValidateNested()
  @Type(info => info?.object?.delivery?.kind === 'pickup' ? PickupDto : ShippingDto)
  delivery: ShippingDto | PickupDto;
}

export class CartLineDto {
  @ApiProperty({ format: 'uuid' }) variantId: string;
  @ApiProperty() quantity: number;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: 'array', items: { type: 'object', properties: {
    optionId: { type: 'string' }, valueId: { type: 'string' },
  } } })
  optionValues: { optionId: string; valueId: string }[];
  @ApiProperty({ type: String, nullable: true }) unitBaseMinor: string | null;
  @ApiProperty({ type: String, nullable: true }) unitEffectiveMinor: string | null;
  @ApiProperty({ enum: ['available', 'insufficient', 'unavailable'] })
  availability: 'available' | 'insufficient' | 'unavailable';
  @ApiPropertyOptional() reasonCode?: string;
}

export class CartDto {
  @ApiProperty({ format: 'uuid' }) cartId: string;
  @ApiProperty() version: string;
  @ApiProperty({ enum: ['open', 'checkout_locked', 'converted'] }) status: 'open' | 'checkout_locked' | 'converted';
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
  @ApiProperty({ type: String, nullable: true }) activeAttemptId: string | null;
  @ApiProperty({ type: String, nullable: true }) lastAttemptId: string | null;
  @ApiProperty({ type: [CartLineDto] }) lines: CartLineDto[];
  @ApiProperty() currency: string;
  @ApiProperty({ type: String, nullable: true }) subtotalMinor: string | null;
  @ApiProperty({ type: String, nullable: true }) discountMinor: string | null;
}

export class CartResponseDto {
  @ApiProperty({ type: CartDto, nullable: true })
  cart: CartDto | null;
}

class PromiseWindowDto {
  @ApiProperty() timeZone: string;
  @ApiProperty({ format: 'date' }) processingDate: string;
  @ApiProperty() minDays: number;
  @ApiProperty() maxDays: number;
  @ApiProperty({ enum: ['business'] }) dayUnit: 'business';
  @ApiProperty({ format: 'date' }) startDate: string;
  @ApiProperty({ format: 'date' }) endDate: string;
  @ApiProperty() startTime: string;
  @ApiProperty() endTime: string;
  @ApiProperty({ format: 'date-time' }) startsAt: string;
  @ApiProperty({ format: 'date-time' }) endsAt: string;
}

class DeliveryChoiceDto {
  @ApiProperty({ format: 'uuid' }) deliveryOptionId: string;
  @ApiProperty({ enum: ['pickup', 'shipping'] }) kind: 'pickup' | 'shipping';
  @ApiProperty() feeMinor: string;
  @ApiProperty({ enum: ['CLP'] }) currency: 'CLP';
  @ApiProperty({ type: PromiseWindowDto }) promise: PromiseWindowDto;
  @ApiPropertyOptional({ format: 'uuid' }) pickupPointId?: string;
  @ApiPropertyOptional() instructions?: string;
}

export class DeliveryChoicesDto {
  @ApiProperty({ enum: ['available', 'uncovered', 'restricted', 'destination_required', 'calendar_unavailable'] }) shippingStatus: string;
  @ApiProperty({ type: [DeliveryChoiceDto] }) options: DeliveryChoiceDto[];
}

class QuotedDeliveryDto extends DeliveryChoiceDto {
  @ApiProperty() netMinor: string;
  @ApiProperty() taxMinor: string;
  @ApiProperty() rateBps: number;
}

class QuotedLineDto {
  @ApiProperty({ type: 'array', items: { type: 'object', properties: {
    optionId: { type: 'string' }, valueId: { type: 'string' },
  } } })
  optionValues: { optionId: string; valueId: string }[];
  @ApiProperty({ format: 'uuid' }) variantId: string;
  @ApiProperty() quantity: number;
  @ApiProperty() title: string;
  @ApiProperty() unitBaseMinor: string;
  @ApiProperty() unitEffectiveMinor: string;
  @ApiProperty() discountMinor: string;
  @ApiProperty() taxClass: string;
  @ApiProperty() rateBps: number;
  @ApiProperty({ type: [String] }) unitTaxMinor: string[];
  @ApiProperty() netMinor: string;
  @ApiProperty() taxMinor: string;
  @ApiProperty() totalMinor: string;
}

export class QuoteTotalsDto {
  @ApiProperty({ enum: ['CLP'] }) currency: 'CLP';
  @ApiProperty() subtotalMinor: string;
  @ApiProperty() discountMinor: string;
  @ApiProperty() shippingMinor: string;
  @ApiProperty() netMinor: string;
  @ApiProperty() taxMinor: string;
  @ApiProperty() totalMinor: string;
}

class PolicyRevisionIdsDto {
  @ApiProperty({ format: 'uuid' }) delivery: string;
  @ApiProperty({ format: 'uuid' }) tax: string;
  @ApiProperty({ format: 'uuid' }) terms: string;
}

export class QuoteDto {
  @ApiProperty() sellerName: string;
  @ApiProperty() termsText: string;
  @ApiProperty({ enum: ['es','en'] }) termsLocale: 'es' | 'en';
  @ApiProperty() supportEmail: string;
  @ApiProperty({ format: 'uuid' }) quoteId: string;
  @ApiProperty() cartVersion: string;
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
  @ApiProperty({ type: [QuotedLineDto] }) lines: QuotedLineDto[];
  @ApiProperty({ type: QuotedDeliveryDto }) delivery: QuotedDeliveryDto;
  @ApiProperty({ type: QuoteTotalsDto }) totals: QuoteTotalsDto;
  @ApiProperty({ type: PolicyRevisionIdsDto }) policyRevisionIds: PolicyRevisionIdsDto;
  @ApiProperty({ pattern: '^[a-f0-9]{64}$' }) fingerprint: string;
}
