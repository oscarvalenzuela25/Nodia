import { Controller, Get, Header, Param, ParseUUIDPipe, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from './dto/ecommerce-store.dto.js';
import {
  ecommerceStoreReceiptOperations,
  ReadEcommerceReceiptUseCase,
} from './use-case/read-ecommerce-receipt.use-case.js';

class EcommerceStoreReceiptQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ enum: ecommerceStoreReceiptOperations })
  @IsIn(ecommerceStoreReceiptOperations)
  operation: (typeof ecommerceStoreReceiptOperations)[number];
}

class EcommerceReceiptDto {
  @ApiProperty({ format: 'uuid' })
  requestKey: string;

  @ApiProperty({ enum: ['create_store', ...ecommerceStoreReceiptOperations] })
  operation: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  result: Record<string, unknown>;
}

class EcommerceReceiptResponseDto {
  @ApiProperty({ type: EcommerceReceiptDto, nullable: true })
  receipt: EcommerceReceiptDto | null;
}

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceReceiptController {
  constructor(private readonly readReceipt: ReadEcommerceReceiptUseCase) {}

  @Get('stores/creation-receipts/:requestKey')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read the current actor’s store creation receipt' })
  @ApiOkResponse({ type: EcommerceReceiptResponseDto })
  readCreation(
    @Param('requestKey') requestKey: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.readReceipt.execute(actorReference(request.auth), query.businessId, requestKey, {
      storeId: null,
      operation: 'create_store',
    });
  }

  @Get('stores/:storeId/receipts/:requestKey')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read the current actor’s receipt for a store command' })
  @ApiOkResponse({ type: EcommerceReceiptResponseDto })
  readStoreReceipt(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('requestKey') requestKey: string,
    @Query() query: EcommerceStoreReceiptQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.readReceipt.execute(actorReference(request.auth), query.businessId, requestKey, {
      storeId,
      operation: query.operation,
    });
  }
}
