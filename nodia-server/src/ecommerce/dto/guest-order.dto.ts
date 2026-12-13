import { returnStates, orderStates, paymentStates, fulfillmentStates, orderEventKinds } from './order-read.dto.js';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuoteTotalsDto } from './guest-cart.dto.js';

class GuestOrderLineDto {
  @ApiProperty({ format: 'uuid' }) variantId: string;
  @ApiProperty() title: string;
  @ApiProperty() quantity: number;
  @ApiProperty() unitEffectiveMinor: string;
  @ApiProperty() totalMinor: string;
}

class GuestOrderWindowDto {
  @ApiProperty({ format: 'date-time' }) startsAt: string;
  @ApiProperty({ format: 'date-time' }) endsAt: string;
  @ApiProperty() timeZone: string;
}

class GuestOrderDeliveryDto {
  @ApiProperty({ enum: ['shipping', 'pickup'] }) kind: 'shipping' | 'pickup';
  @ApiProperty({ type: GuestOrderWindowDto }) promise: GuestOrderWindowDto;
  @ApiPropertyOptional() instructions?: string;
  @ApiPropertyOptional() carrier?: string;
  @ApiPropertyOptional() trackingCode?: string;
  @ApiPropertyOptional() trackingUrl?: string;
}

class GuestOrderEventDto {
  @ApiProperty({ enum: [...orderEventKinds] }) kind: typeof orderEventKinds[number];
  @ApiProperty({ format: 'date-time' }) occurredAt: string;
}

export class GuestOrderDto {
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty({ enum: [...orderStates] }) orderState: typeof orderStates[number];
  @ApiProperty({ enum: [...paymentStates] }) paymentState: typeof paymentStates[number];
  @ApiProperty({ enum: [...fulfillmentStates] }) fulfillmentState: typeof fulfillmentStates[number];
  @ApiProperty({ enum: [...returnStates] }) returnState: typeof returnStates[number];
  @ApiProperty({ type: [GuestOrderLineDto] }) lines: GuestOrderLineDto[];
  @ApiProperty({ type: QuoteTotalsDto }) totals: QuoteTotalsDto;
  @ApiProperty({ type: GuestOrderDeliveryDto }) deliverySummary: GuestOrderDeliveryDto;
  @ApiProperty({ type: [GuestOrderEventDto] }) events: GuestOrderEventDto[];
}
