import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsInt, IsObject, IsUUID, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { maxCartLines, maxLineUnits } from '../checkout/quote-rules.js';
import { EcommerceOrderVersionDto } from './order-version.dto.js';

class RefundLineDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') orderLineId: string;
  @ApiProperty({ minimum: 1, maximum: maxLineUnits }) @IsInt() @Min(1) @Max(maxLineUnits) quantity: number;
}

export class EcommerceReconcileRefundDto extends EcommerceOrderVersionDto {
  @ApiProperty({ maxLength: 500 }) @MaxLength(500)
  @Matches(/^[^\s\p{Cc}\p{Cf}](?:[^\p{Cc}\p{Cf}]*[^\s\p{Cc}\p{Cf}])?$/u)
  reason: string;
}

export class EcommerceQuoteRefundDto extends EcommerceReconcileRefundDto {
  @ApiPropertyOptional({ format: 'uuid' }) @ValidateIf((_, value) => value !== undefined) @IsUUID('4') returnId?: string;
  @ApiProperty({ type: [RefundLineDto] }) @IsArray() @ArrayMaxSize(maxCartLines)
  @IsObject({ each: true }) @ValidateNested({ each: true }) @Type(() => RefundLineDto) lines: RefundLineDto[];
  @ApiProperty() @IsBoolean() includeShipping: boolean;
}

export class EcommerceConfirmRefundDto extends EcommerceOrderVersionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') refundQuoteId: string;
}

class RefundAllocationDto extends RefundLineDto {
  @ApiProperty({ type: [Number] }) unitIndexes: number[];
  @ApiProperty() subtotalMinor: string;
  @ApiProperty() discountMinor: string;
  @ApiProperty() netMinor: string;
  @ApiProperty() taxMinor: string;
  @ApiProperty() totalMinor: string;
}

export class RefundBreakdownDto {
  @ApiProperty({ type: [RefundAllocationDto] }) lines: RefundAllocationDto[];
  @ApiProperty() shippingMinor: string;
  @ApiProperty() shippingTaxMinor: string;
  @ApiProperty() netMinor: string;
  @ApiProperty() taxMinor: string;
  @ApiProperty() discountMinor: string;
}

export class RefundQuoteDto {
  @ApiProperty({ format: 'uuid' }) refundQuoteId: string;
  @ApiProperty({ format: 'date-time' }) expiresAt: string;
  @ApiProperty() orderVersion: string;
  @ApiProperty() amount: string;
  @ApiProperty() currency: 'CLP';
  @ApiProperty({ type: RefundBreakdownDto }) breakdown: RefundBreakdownDto;
}

export const refundStatuses = ['requested', 'submitting', 'pending', 'uncertain', 'confirmed', 'failed'] as const;

export class RefundReceiptDto {
  @ApiProperty({ format: 'uuid' }) refundId: string;
  @ApiProperty() version: string;
  @ApiProperty() amount: string;
  @ApiProperty() currency: 'CLP';
  @ApiProperty({ enum: [...refundStatuses] }) status: typeof refundStatuses[number];
}

export class RefundAdmissionDto extends RefundReceiptDto {
  @ApiProperty() orderVersion: string;
}

export class RefundObservationDto {
  @ApiProperty({ format: 'uuid' }) refundId: string;
  @ApiProperty({ format: 'uuid' }) observationId: string;
  @ApiProperty() version: string;
}
