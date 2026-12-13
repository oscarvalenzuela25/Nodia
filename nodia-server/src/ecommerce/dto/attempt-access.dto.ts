import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Matches, ValidateIf } from 'class-validator';

const opaque = /^[a-f0-9]{64}$/;

export class EcommerceOrderAccessDto {
  @ApiProperty({ pattern: opaque.source, writeOnly: true })
  @Matches(opaque)
  token: string;
}

export class EcommerceLaunchDto {
  @ApiPropertyOptional({ pattern: opaque.source, writeOnly: true })
  @ValidateIf((_input, value) => value !== undefined)
  @Matches(opaque)
  csrfToken?: string;
}

export class OrderAccessDto {
  @ApiProperty({ format: 'uuid' })
  orderId: string;
}

const statuses = [
  'preparing_payment', 'payment_ready', 'verifying_payment', 'confirmed',
  'payment_failed', 'expired', 'attention_required',
] as const;

export class AttemptObservationDto extends OrderAccessDto {
  @ApiProperty({ format: 'uuid' })
  attemptId: string;

  @ApiProperty({ type: String, enum: [...statuses] })
  status: typeof statuses[number];

  @ApiProperty({ format: 'date-time' })
  reservationExpiresAt: string;

  @ApiPropertyOptional()
  continueUrl?: string;

  @ApiPropertyOptional({ minimum: 1 })
  nextCheckAfterSeconds?: number;
}
