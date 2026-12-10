import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { positiveVersionPattern } from '../dto/ecommerce-content.dto.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';

export const ecommerceDomainStates = ['pending_verification', 'verified', 'pending_tls', 'active', 'revoked'] as const;
export type EcommerceDomainState = (typeof ecommerceDomainStates)[number];

export class CreateEcommerceDomainDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ maxLength: 253, example: 'tienda.example.com' })
  @IsString()
  @MinLength(1)
  @MaxLength(253)
  hostname: string;
}

export class MutateEcommerceDomainDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  @IsString()
  @Matches(positiveVersionPattern)
  expectedVersion: string;
}

export class RevokeEcommerceDomainDto extends MutateEcommerceDomainDto {
  @ApiProperty({ maxLength: 240 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.normalize('NFC').trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(240)
  @Matches(/^[^\p{Cc}\p{Cs}]+$/u)
  reason: string;
}

export class EcommerceDomainChallengeDto {
  @ApiProperty({ enum: ['TXT'] })
  type: 'TXT';

  @ApiProperty({ maxLength: 253 })
  name: string;

  @ApiProperty()
  value: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt: string;
}

export class EcommerceDomainDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ maxLength: 253 })
  hostname: string;

  @ApiProperty({ enum: ecommerceDomainStates })
  state: EcommerceDomainState;

  @ApiProperty({ type: String, pattern: positiveVersionPattern.source })
  version: string;

  @ApiProperty()
  isCanonical: boolean;

  @ApiProperty({ type: EcommerceDomainChallengeDto, nullable: true })
  challenge: EcommerceDomainChallengeDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  verifiedAt: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  tlsCheckedAt: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revokedAt: string | null;

  @ApiProperty({ type: String, nullable: true, maxLength: 64 })
  lastErrorCode: string | null;

  @ApiProperty()
  verificationPending: boolean;
}

export class ListEcommerceDomainsDto {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ format: 'uuid' })
  storeId: string;

  @ApiProperty({ type: [EcommerceDomainDto] })
  items: EcommerceDomainDto[];
}

export class MutateEcommerceDomainResponseDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;

  @ApiProperty({ type: EcommerceDomainDto })
  domain: EcommerceDomainDto;
}
