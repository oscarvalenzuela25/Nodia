import { Controller, Get, Header, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import {
  ReadEcommerceStoreQueryDto,
  ReadEcommerceStoreResponseDto,
} from './dto/ecommerce-store.dto.js';
import { ReadEcommerceStoreUseCase } from './use-case/read-ecommerce-store.use-case.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceController {
  constructor(private readonly readStore: ReadEcommerceStoreUseCase) {}

  @Get('stores')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read the store for one authorized business' })
  @ApiOkResponse({ type: ReadEcommerceStoreResponseDto })
  read(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ): Promise<ReadEcommerceStoreResponseDto> {
    return this.readStore.execute(query.businessId, actorReference(request.auth));
  }
}
