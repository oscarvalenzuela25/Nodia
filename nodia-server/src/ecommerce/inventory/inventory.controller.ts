import { Controller, Get, Header, Headers, Param, ParseUUIDPipe, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../auth/auth.guard.js';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import {
  AvailabilityDto, AvailabilityQueryDto, InventoryPageDto, InventoryQueryDto,
} from '../dto/ecommerce-inventory.dto.js';
import {
  STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard,
} from '../storefront/storefront-access.guard.js';
import { ReadInventoryUseCase } from '../use-case/read-inventory.use-case.js';

@ApiTags('Ecommerce')
@Controller('ecommerce')
export class InventoryController {
  constructor(private readonly inventory: ReadInventoryUseCase) {}

  @Get('stores/:storeId/inventory')
  @ApiBearerAuth()
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: InventoryPageDto })
  list(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: InventoryQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.inventory.execute(actorReference(request.auth), storeId, query);
  }

  @Get('storefront/availability')
  @Public()
  @UseGuards(StorefrontAccessGuard)
  @ApiHeader({ name: STOREFRONT_HOST_HEADER, required: true, description: 'Trusted renderer host' })
  @ApiHeader({ name: STOREFRONT_KEY_HEADER, required: true, description: 'Private renderer credential' })
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: AvailabilityDto })
  availability(@Headers(STOREFRONT_HOST_HEADER) host: unknown, @Query() query: AvailabilityQueryDto) {
    return this.inventory.storefront(host, query.variantId);
  }
}
