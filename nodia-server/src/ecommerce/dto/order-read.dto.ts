import { ReturnReceiptDto } from './returns.dto.js';
import { RefundReceiptDto } from './refund.dto.js';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsISO8601, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';
import { QuoteTotalsDto, ShippingAddressDto } from './guest-cart.dto.js';

import type { OrderAction } from '../orders/fulfillment.js';

export const returnStates = ['none', 'open', 'partially_received', 'received', 'closed'] as const;
export const orderStates = ['pending_payment', 'confirmed', 'closed', 'cancellation_pending', 'cancelled', 'attention_required'] as const;
export const paymentStates = ['pending', 'paid', 'declined', 'expired', 'uncertain', 'partially_refunded', 'refunded'] as const;
export const fulfillmentStates = ['unfulfilled', 'preparing', 'dispatched', 'delivered', 'ready_for_pickup', 'collected', 'cancelled'] as const;
export const orderEventKinds = ['created', 'payment_recorded', 'preparing', 'dispatched', 'delivered', 'ready_for_pickup',
  'collected', 'cancellation_pending', 'cancelled',
  'return_opened', 'return_received', 'return_resolved', 'refund_requested', 'refund_pending', 'refund_confirmed', 'refund_failed', 'refund_uncertain'] as const;

const optional = ValidateIf((_, value) => value !== undefined);
const timestamp = Matches(/^[1-9]\d{3}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);

export class EcommerceOrderListQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ maxLength: 256 })
  @optional @Matches(/^[A-Za-z0-9_-]{1,256}$/) cursor?: string;

  @ApiPropertyOptional({ type: Number, default: 25, minimum: 1, maximum: 100 })
  @optional @IsInt() @Min(1) @Max(100)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : value)
  limit?: number;

  @ApiPropertyOptional({ format: 'date-time', description: 'Inclusive creation time' })
  @optional @timestamp @IsISO8601({ strict: true, strictSeparator: true }) from?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Exclusive creation time' })
  @optional @timestamp @IsISO8601({ strict: true, strictSeparator: true }) to?: string;

  @ApiPropertyOptional({ enum: orderStates }) @optional @IsIn(orderStates) orderState?: typeof orderStates[number];
  @ApiPropertyOptional({ enum: paymentStates }) @optional @IsIn(paymentStates) paymentState?: typeof paymentStates[number];
  @ApiPropertyOptional({ enum: fulfillmentStates }) @optional @IsIn(fulfillmentStates) fulfillmentState?: typeof fulfillmentStates[number];

  @ApiPropertyOptional({ type: String }) @optional @Matches(/^[1-9]\d{0,18}$/) orderNumber?: string;
  @ApiPropertyOptional({ format: 'email', maxLength: 254, description: 'Requires orders:read_private' })
  @optional @MaxLength(254) @IsEmail()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.normalize('NFC').trim() : value)
  contactEmail?: string;
}

export { EcommerceOrderListQueryDto as OrderListQueryDto };

export class OrderSummaryDto {
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() version: string;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ enum: orderStates }) orderState: typeof orderStates[number];
  @ApiProperty({ enum: paymentStates }) paymentState: typeof paymentStates[number];
  @ApiProperty({ enum: fulfillmentStates }) fulfillmentState: typeof fulfillmentStates[number];
  @ApiProperty({ enum: [...returnStates] }) returnState: typeof returnStates[number];
  @ApiProperty() totalMinor: string;
  @ApiProperty({ enum: ['CLP'] }) currency: 'CLP';
}

export class OrderListDto {
  @ApiProperty({ type: [OrderSummaryDto] }) items: OrderSummaryDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
}

class OrderContactDto {
  @ApiProperty() name: string;
  @ApiProperty({ format: 'email' }) email: string;
  @ApiPropertyOptional() phone?: string;
}

export class OrderCustomerDto {
  @ApiProperty({ type: OrderContactDto }) contact: OrderContactDto;
  @ApiPropertyOptional({ type: ShippingAddressDto }) address?: ShippingAddressDto;
}

class OrderLineDto {
  @ApiProperty({ format: 'uuid' }) orderLineId: string;
  @ApiProperty({ format: 'uuid' }) variantId: string;
  @ApiProperty() title: string;
  @ApiProperty() quantity: number;
  @ApiProperty() unitEffectiveMinor: string;
  @ApiProperty() discountMinor: string;
  @ApiProperty() totalMinor: string;
}

class OrderDeliveryWindowDto {
  @ApiProperty({ format: 'date-time' }) startsAt: string;
  @ApiProperty({ format: 'date-time' }) endsAt: string;
  @ApiProperty() timeZone: string;
}

class OrderDeliveryDto {
  @ApiProperty({ format: 'uuid' }) locationId: string;
  @ApiProperty({ enum: ['shipping', 'pickup'] }) kind: 'shipping' | 'pickup';
  @ApiProperty({ format: 'uuid' }) deliveryOptionId: string;
  @ApiProperty({ type: OrderDeliveryWindowDto }) promise: OrderDeliveryWindowDto;
  @ApiPropertyOptional({ format: 'uuid' }) pickupPointId?: string;
  @ApiPropertyOptional() carrier?: string;
  @ApiPropertyOptional() trackingCode?: string;
  @ApiPropertyOptional() trackingUrl?: string;
}

class OrderEvidenceDto {
  @ApiPropertyOptional() reason?: string;
  @ApiPropertyOptional() verificationKind?: string;
  @ApiPropertyOptional() evidenceReference?: string;
}

export class OrderTimelineEventDto {
  @ApiProperty({ enum: orderEventKinds }) kind: typeof orderEventKinds[number];
  @ApiProperty({ format: 'date-time' }) occurredAt: string;
  @ApiProperty({ format: 'date-time' }) recordedAt: string;
  @ApiPropertyOptional() actorId?: string;
  @ApiPropertyOptional() actorRole?: string;
  @ApiPropertyOptional() version?: string;
  @ApiPropertyOptional({ type: OrderEvidenceDto }) details?: OrderEvidenceDto;
}

class OrderLinksDto {
  @ApiPropertyOptional({ format: 'uuid' }) attemptId?: string;
}

class RefundableLineDto {
  @ApiProperty({ format: 'uuid' }) orderLineId: string;
  @ApiProperty({ minimum: 1 }) quantity: number;
}

class RefundableReturnDto {
  @ApiProperty({ format: 'uuid' }) returnId: string;
  @ApiProperty({ type: [RefundableLineDto] }) lines: RefundableLineDto[];
}

export class RefundAvailabilityDto {
  @ApiProperty({ type: [RefundableLineDto] }) lines: RefundableLineDto[];
  @ApiProperty() shipping: boolean;
  @ApiProperty({ type: [RefundableReturnDto] }) returns: RefundableReturnDto[];
}

export class OrderDetailDto extends OrderSummaryDto {
  @ApiProperty({ enum: ['start', 'dispatch', 'deliver', 'ready_for_pickup', 'collect', 'cancel'], isArray: true })
  actions: OrderAction['action'][];
  @ApiPropertyOptional({ description: 'Only for operators with returns:manage' })
  inventoryDebited?: boolean;
  @ApiPropertyOptional({ type: [ReturnReceiptDto] }) returns?: ReturnReceiptDto[];
  @ApiPropertyOptional({ type: [RefundReceiptDto] }) refunds?: RefundReceiptDto[];
  @ApiPropertyOptional({ type: RefundAvailabilityDto, description: 'Remaining allocations for refunds:manage' })
  refundAvailability?: RefundAvailabilityDto;
  @ApiProperty({ type: [OrderLineDto] }) lines: OrderLineDto[];
  @ApiProperty({ type: QuoteTotalsDto }) totals: QuoteTotalsDto;
  @ApiProperty({ type: OrderDeliveryDto }) delivery: OrderDeliveryDto;
  @ApiProperty({ type: [OrderTimelineEventDto] }) timeline: OrderTimelineEventDto[];
  @ApiProperty({ type: OrderLinksDto }) links: OrderLinksDto;
  @ApiPropertyOptional({ type: OrderCustomerDto }) customer?: OrderCustomerDto;
  @ApiPropertyOptional({ enum: ['unavailable'] }) customerStatus?: 'unavailable';
}
