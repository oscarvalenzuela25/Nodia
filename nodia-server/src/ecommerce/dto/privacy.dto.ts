import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsUUID, Matches, Min, Max, ValidateIf } from 'class-validator';
import {
  privacyActions, privacyDecisions, privacyKinds, privacyMethods, privacyReasons, privacyStates,
} from '../privacy/privacy-policy.js';
import type {
  PrivacyAction, PrivacyDecision, PrivacyMethod, PrivacyReason, PrivacyState,
} from '../privacy/privacy-policy.js';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

type PrivacyKind = typeof privacyKinds[number];
const optional = ValidateIf((_, value) => value !== undefined);

export class PrivacyPageQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiPropertyOptional({ enum: privacyKinds }) @optional @IsIn(privacyKinds) kind?: PrivacyKind;
  @ApiPropertyOptional({ enum: privacyStates }) @optional @IsIn(privacyStates) state?: PrivacyState;
  @ApiPropertyOptional() @optional @Matches(/^[a-zA-Z0-9_-]{1,256}$/) cursor?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @optional @IsInt() @Min(1) @Max(100)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : value)
  limit?: number;
}

export class OpenPrivacyRequestDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ enum: privacyKinds }) @IsIn(privacyKinds) kind: PrivacyKind;
  @ApiProperty({ format: 'uuid', description: 'Opaque reference to the synthetic support record' })
  @IsUUID('4') subjectReference: string;
  @ApiProperty({ format: 'date-time' })
  @Matches(/^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/)
  @IsISO8601({ strict: true, strictSeparator: true }) dueAt: string;
}

export class TransitionPrivacyRequestDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty() @Matches(/^[1-9]\d{0,18}$/) expectedVersion: string;
  @ApiProperty({ enum: privacyActions }) @IsIn(privacyActions) action: PrivacyAction;
  @ApiProperty({ enum: privacyReasons }) @IsIn(privacyReasons) reason: PrivacyReason;
  @ApiProperty({ format: 'uuid', description: 'Opaque evidence reference from the lab' })
  @IsUUID('4') evidenceReference: string;
  @ApiPropertyOptional({ enum: privacyMethods }) @optional @IsIn(privacyMethods) method?: PrivacyMethod;
  @ApiPropertyOptional({ enum: privacyDecisions }) @optional @IsIn(privacyDecisions) decision?: PrivacyDecision;
}

export class PrivacyReceiptDto {
  @ApiProperty({ format: 'uuid' }) businessId: string;
  @ApiProperty({ format: 'uuid' }) storeId: string;
  @ApiProperty({ format: 'uuid' }) requestId: string;
  @ApiProperty() version: string;
  @ApiProperty({ enum: privacyStates }) state: PrivacyState;
}

export class PrivacySummaryDto extends PrivacyReceiptDto {
  @ApiProperty({ enum: privacyKinds }) kind: PrivacyKind;
  @ApiProperty({ enum: privacyDecisions, nullable: true }) decision: PrivacyDecision | null;
  @ApiProperty({ format: 'date-time' }) recordedAt: string;
  @ApiProperty({ format: 'date-time' }) dueAt: string;
  @ApiProperty() responsibleId: string;
}

export class PrivacyListDto {
  @ApiProperty() enabled: boolean;
  @ApiProperty({ type: [PrivacySummaryDto] }) items: PrivacySummaryDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null;
}

export class PrivacyEventDto {
  @ApiProperty() version: string;
  @ApiProperty({ enum: ['register', ...privacyActions] }) action: 'register' | PrivacyAction;
  @ApiProperty({ enum: privacyReasons, nullable: true }) reason: PrivacyReason | null;
  @ApiProperty({ enum: privacyMethods, nullable: true }) method: PrivacyMethod | null;
  @ApiProperty({ enum: privacyDecisions, nullable: true }) decision: PrivacyDecision | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) evidenceReference: string | null;
  @ApiProperty() actorId: string;
  @ApiProperty({ format: 'date-time' }) occurredAt: string;
}

export class PrivacyDetailDto extends PrivacySummaryDto {
  @ApiProperty({ format: 'uuid' }) subjectReference: string;
  @ApiProperty({ enum: privacyActions, nullable: true }) nextAction: PrivacyAction | null;
  @ApiProperty({ type: [PrivacyEventDto] }) history: PrivacyEventDto[];
  @ApiProperty({ type: 'null' }) artifact: null;
}
