import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsISO8601, IsObject, IsUUID,
  Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { maxCartLines, maxLineUnits } from '../checkout/quote-rules.js';
import { EcommerceOrderVersionDto } from './order-version.dto.js';

const reasonKinds = ['withdrawal', 'warranty', 'commercial', 'cancellation'] as const;
const dispositions = ['restock', 'write_off', 'inspection_pending'] as const;
const decisions = ['resolve_inspection', 'reject_remaining', 'close'] as const;
const states = ['open', 'partially_received', 'received', 'closed'] as const;
const reason = Matches(/^(?!\s)(?!.*\s$)[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u);
const instant = Matches(/^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);

class ReturnQuantityDto {
  @ApiProperty({ minimum: 1, maximum: maxLineUnits })
  @IsInt() @Min(1) @Max(maxLineUnits) quantity: number;
}

class RequestedLineDto extends ReturnQuantityDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() orderLineId: string;
}

export class ReturnDispositionDto extends ReturnQuantityDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() returnLineId: string;
  @ApiProperty({ enum: [...dispositions] }) @IsIn(dispositions)
  disposition: typeof dispositions[number];
}

export class EcommerceReturnCreateDto extends EcommerceOrderVersionDto {
  @ApiProperty({ enum: [...reasonKinds] }) @IsIn(reasonKinds) reasonKind: typeof reasonKinds[number];
  @ApiProperty({ maxLength: 500 }) @MaxLength(500) @reason reason: string;
  @ApiPropertyOptional({ format: 'date-time' }) @ValidateIf((_, value) => value !== undefined)
  @IsISO8601({ strict: true, strictSeparator: true }) @instant requestedAt?: string;
  @ApiProperty({ type: [RequestedLineDto], minItems: 1, maxItems: maxCartLines })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(maxCartLines)
  @IsObject({ each: true }) @ValidateNested({ each: true }) @Type(() => RequestedLineDto)
  lines: RequestedLineDto[];
}

export class EcommerceReturnReceiveDto extends EcommerceOrderVersionDto {
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true, strictSeparator: true }) @instant occurredAt: string;
  @ApiProperty({ type: [ReturnDispositionDto], minItems: 1, maxItems: maxCartLines })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(maxCartLines)
  @IsObject({ each: true }) @ValidateNested({ each: true }) @Type(() => ReturnDispositionDto)
  lines: ReturnDispositionDto[];
}

export class EcommerceReturnResolveDto extends EcommerceOrderVersionDto {
  @ApiProperty({ enum: [...decisions] }) @IsIn(decisions) decision: typeof decisions[number];
  @ApiProperty({ maxLength: 500 }) @MaxLength(500) @reason reason: string;
  @ApiProperty({ type: [ReturnDispositionDto], maxItems: maxCartLines,
    description: 'close requires []. reject_remaining uses write_off without stock movement. resolve_inspection uses restock or write_off.' })
  @IsArray() @ArrayMaxSize(maxCartLines)
  @IsObject({ each: true }) @ValidateNested({ each: true }) @Type(() => ReturnDispositionDto)
  lines: ReturnDispositionDto[];
}

export class ReturnLineReceiptDto {
  @ApiProperty({ format: 'uuid' }) returnLineId: string;
  @ApiProperty({ format: 'uuid' }) orderLineId: string;
  @ApiProperty() quantity: number;
  @ApiProperty() received: number;
  @ApiProperty() restocked: number;
  @ApiProperty() writtenOff: number;
  @ApiProperty() inspectionPending: number;
  @ApiProperty() rejected: number;
}

export class ReturnReceiptDto {
  @ApiProperty({ format: 'uuid' }) returnId: string;
  @ApiProperty({ enum: [...states] }) state: typeof states[number];
  @ApiProperty({ type: [ReturnLineReceiptDto] }) lines: ReturnLineReceiptDto[];
}

export class ReturnResultDto extends ReturnReceiptDto {
  @ApiProperty() version: string;
}
