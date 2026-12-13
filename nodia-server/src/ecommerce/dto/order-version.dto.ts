import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

export class EcommerceOrderVersionDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty() @Matches(/^[1-9]\d{0,18}$/) expectedVersion: string;
}
