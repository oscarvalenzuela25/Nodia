import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsIn, IsUUID, Matches, ValidateIf } from 'class-validator';
import { EcommerceOrderVersionDto } from './order-version.dto.js';

export const fiscalKinds = ['receipt', 'credit_note', 'voucher', 'voucher_reversal'] as const;
export type FiscalKind = typeof fiscalKinds[number];
export const fiscalInstant = /^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/;
export const labIssuer = /^LAB-[A-Z0-9_-]{1,48}$/;
const reference = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;

export class EcommerceFiscalDocumentDto extends EcommerceOrderVersionDto {
  @ApiProperty({ enum: fiscalKinds }) @IsIn(fiscalKinds) kind: FiscalKind;
  @ApiProperty({ description: 'Synthetic issuer identifier only' }) @Matches(labIssuer) issuerTaxId: string;
  @ApiProperty({ format: 'date-time' }) @Matches(fiscalInstant)
  @IsISO8601({ strict: true, strictSeparator: true }) issuedAt: string;
  @ApiProperty() @Matches(/^[1-9]\d{0,18}$/) totalMinor: string;
  @ApiProperty() @Matches(reference) evidenceReference: string;

  @ApiPropertyOptional()
  @ValidateIf((o: EcommerceFiscalDocumentDto, value) =>
    o.kind === 'receipt' || o.kind === 'credit_note' || value !== undefined)
  @Matches(/^[1-9]\d{0,9}$/) folio?: string;

  @ApiPropertyOptional()
  @ValidateIf((o: EcommerceFiscalDocumentDto, value) =>
    o.kind === 'voucher' || o.kind === 'voucher_reversal' || value !== undefined)
  @Matches(reference) externalReference?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((o: EcommerceFiscalDocumentDto, value) =>
    o.kind === 'credit_note' || o.kind === 'voucher_reversal' || value !== undefined)
  @IsUUID('4') refundId?: string;
}

export class FiscalReceiptDto {
  @ApiProperty({ format: 'uuid' }) documentId: string;
  @ApiProperty({ format: 'uuid' }) obligationId: string;
  @ApiProperty() version: string;
  @ApiProperty({ enum: ['documented'] }) status: 'documented';
}

export class FiscalObligationDto {
  @ApiProperty() canRegister: boolean;
  @ApiProperty({ format: 'uuid' }) obligationId: string;
  @ApiProperty({ format: 'uuid' }) sourceEventId: string;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) refundId: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) baseDocumentId: string | null;
  @ApiProperty({ type: String, nullable: true }) model: string | null;
  @ApiProperty({ type: String, nullable: true }) revision: string | null;
  @ApiProperty({ enum: fiscalKinds, nullable: true }) kind: FiscalKind | null;
  @ApiProperty() currency: string;
  @ApiProperty() totalMinor: string;
  @ApiProperty({ type: String, nullable: true }) netMinor: string | null;
  @ApiProperty({ type: String, nullable: true }) taxMinor: string | null;
  @ApiProperty({ enum: ['pending', 'in_review', 'documented'] }) status: 'pending' | 'in_review' | 'documented';
  @ApiProperty({ enum: ['accounting'] }) responsible: 'accounting';
  @ApiProperty({ type: String, nullable: true }) nextAction: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) documentId: string | null;
  @ApiProperty({ type: String, nullable: true }) source: string | null;
  @ApiProperty({ type: String, nullable: true }) quality: string | null;
  @ApiProperty({ type: String, nullable: true }) issuerTaxId: string | null;
  @ApiProperty({ type: String, nullable: true }) evidenceReference: string | null;
  @ApiProperty({ type: String, nullable: true }) folio: string | null;
  @ApiProperty({ type: String, nullable: true }) externalReference: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) dueAt: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) issuedAt: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) deliveredAt: string | null;
}

export class FiscalListDto {
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty() version: string;
  @ApiProperty({ type: [FiscalObligationDto] }) items: FiscalObligationDto[];
}
