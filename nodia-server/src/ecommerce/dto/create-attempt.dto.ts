import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsObject, IsString, IsUUID, Matches, MaxLength, ValidateIf, ValidateNested } from 'class-validator';

class ContactDto {
  @ApiProperty() @IsString() @MaxLength(120) name: string;
  @ApiProperty() @IsString() @MaxLength(254) email: string;
  @ApiPropertyOptional() @ValidateIf((_, v) => v !== undefined) @IsString() @MaxLength(32) phone?: string;
}

class AcceptedPolicyDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() delivery: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() tax: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() terms: string;
}

export class EcommerceCreateAttemptDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') quoteId: string;
  @ApiProperty() @Matches(/^[1-9]\d{0,18}$/) cartVersion: string;
  @ApiProperty() @IsObject() @ValidateNested() @Type(() => ContactDto) contact: ContactDto;
  @ApiProperty() @IsObject() @ValidateNested() @Type(() => AcceptedPolicyDto) acceptedPolicyRevisionIds: AcceptedPolicyDto;
}

export class AttemptReceiptDto {
  @ApiProperty({ format: 'uuid' }) attemptId: string;
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty({ enum: ['preparing_payment'] }) status: 'preparing_payment';
  @ApiProperty({ format: 'date-time' }) reservationExpiresAt: string;
}
