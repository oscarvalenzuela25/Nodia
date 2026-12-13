import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { SaveEcommerceDraftResponseDto, templateKey } from './ecommerce-content.dto.js';
import { EcommerceReferenceStateDto, EcommerceStoreSummaryDto, ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

const cleanText = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.normalize('NFC').trim() : value,
);

export class CreateEcommerceStoreDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ maxLength: 120 })
  @cleanText
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Matches(/^[^\p{Cc}\p{Cs}]+$/u)
  displayName: string;

  @ApiProperty({ maxLength: 16, example: 'es-CL' })
  @cleanText
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  defaultLocale: string;

  @ApiProperty({ minLength: 3, maxLength: 3, example: 'CLP' })
  @cleanText
  @IsString()
  @Matches(/^[A-Za-z]{3}$/)
  baseCurrency: string;

  @ApiProperty({ maxLength: 64, example: 'America/Santiago' })
  @cleanText
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  timeZone: string;

  @ApiProperty({ enum: [templateKey] })
  @IsIn([templateKey])
  templateKey: typeof templateKey;
}

class CreatedEcommerceStoreDto extends EcommerceStoreSummaryDto {
  @ApiProperty({ enum: ['draft'] })
  state: 'draft';

  @ApiProperty({ enum: ['1'] })
  version: '1';
}

export class CreateEcommerceStoreResponseDto extends SaveEcommerceDraftResponseDto {
  @ApiProperty({ type: CreatedEcommerceStoreDto })
  store: CreatedEcommerceStoreDto;

  @ApiPropertyOptional({ type: EcommerceReferenceStateDto })
  reference?: EcommerceReferenceStateDto;
}
