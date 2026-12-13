import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ReadEcommerceStoreQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  businessId: string;
}

export class EcommerceStoreSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ maxLength: 120 })
  displayName: string;
}

export class EcommerceReferenceStateDto {
  @ApiProperty({ type: Boolean })
  active: boolean;

  @ApiProperty({ type: String, example: '1' })
  version: string;
}

export class ReadEcommerceStoreResponseDto {
  @ApiProperty({ type: EcommerceStoreSummaryDto, nullable: true })
  store: EcommerceStoreSummaryDto | null;

  @ApiPropertyOptional({ type: EcommerceReferenceStateDto })
  reference?: EcommerceReferenceStateDto;
}
