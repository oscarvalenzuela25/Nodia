import { BadRequestException } from '@nestjs/common';
import { IsString, Matches } from 'class-validator';

export class CatalogIdDto {
  @IsString({ message: 'modules:invalid_id' })
  @Matches(/^[1-9]\d{0,18}$/, { message: 'modules:invalid_id' })
  id: string;
}

export function isCatalogId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    /^[1-9]\d{0,18}$/.test(id) &&
    BigInt(id) <= 9223372036854775807n
  );
}

export function validateCatalogId(
  id: string,
  message = 'modules:invalid_id',
): void {
  if (!isCatalogId(id)) {
    throw new BadRequestException(message);
  }
}
