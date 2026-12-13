import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsISO8601, IsIn, IsInt, IsUUID, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';
import { EcommerceOrderVersionDto } from './order-version.dto.js';

export const caseKinds = ['unmatched_provider', 'unmatched_local', 'amount_mismatch',
  'currency_mismatch', 'duplicate', 'unverified'] as const;
const decisions = ['reobserve', 'verified_match', 'external_resolution'] as const;
const optional = ValidateIf((_, value) => value !== undefined);
const timestamp = Matches(/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);

export class SettlementAccountDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() connectionId: string;
}

export class SettlementFileDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() connectionId: string;
  @ApiProperty() @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/) formatVersion: string;
}

export class SettlementPageDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional() @optional @Matches(/^[a-zA-Z0-9_-]{1,256}$/) cursor?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @optional @IsInt() @Min(1) @Max(100)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : value)
  limit?: number;
  @ApiPropertyOptional({ format: 'uuid' }) @optional @IsUUID() connectionId?: string;
}

export class SettlementDetailDto extends SettlementPageDto {
  @ApiPropertyOptional() @optional @IsBoolean()
  @Transform(({ value }: { value: unknown }) => value === 'true' ? true : value === 'false' ? false : value)
  issuesOnly?: boolean;
}

export class ReconciliationQueryDto extends SettlementPageDto {
  @ApiPropertyOptional() @optional @IsUUID() importId?: string;
  @ApiPropertyOptional({ enum: caseKinds }) @optional @IsIn(caseKinds) caseKind?: typeof caseKinds[number];
  @ApiPropertyOptional({ enum: ['open', 'resolved'] }) @optional @IsIn(['open', 'resolved']) status?: 'open' | 'resolved';
  @ApiPropertyOptional() @optional @Matches(/^[1-9]\d{0,18}$/) orderNumber?: string;
  @ApiPropertyOptional({ format: 'uuid' }) @optional @IsUUID() caseId?: string;
  @ApiPropertyOptional({ description: 'Exact statement row reference' })
  @optional @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,131}$/) entryKey?: string;
  @ApiPropertyOptional() @optional @timestamp @IsISO8601({ strict: true, strictSeparator: true }) from?: string;
  @ApiPropertyOptional() @optional @timestamp @IsISO8601({ strict: true, strictSeparator: true }) to?: string;
}

export class ResolveReconciliationDto extends EcommerceOrderVersionDto {
  @ApiProperty({ enum: decisions }) @IsIn(decisions) decision: typeof decisions[number];
  @ApiProperty() @MaxLength(500) @Matches(/^(?!\s)(?!.*\s$)[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u) reason: string;
  @ApiPropertyOptional({ description: 'Required for either closing decision' })
  @ValidateIf((o: ResolveReconciliationDto, value) => o.decision !== 'reobserve' || value !== undefined)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/) evidenceReference?: string;
}

export class SettlementReceiptDto {
  @ApiProperty({ format: 'uuid' }) importId: string;
  @ApiProperty() version: string;
  @ApiProperty() status: string;
}
export class ResolutionReceiptDto {
  @ApiProperty({ format: 'uuid' }) caseId: string;
  @ApiProperty() version: string;
  @ApiProperty() status: 'open' | 'resolved';
}

class SettlementAccountChoiceDto {
  @ApiProperty({ format: 'uuid' }) connectionId: string;
  @ApiProperty({ enum: ['lab'] }) environment: 'lab';
  @ApiProperty({ enum: ['fintoc'] }) provider: 'fintoc';
  @ApiProperty() formatVersion: string;
  @ApiProperty() maxBytes: number;
}

export class SettlementAccountsDto {
  @ApiProperty({ type: [SettlementAccountChoiceDto] }) items: SettlementAccountChoiceDto[];
}
