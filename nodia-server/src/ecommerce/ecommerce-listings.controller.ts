import { Body, Controller, Get, Header, Headers, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import {
  CreateEcommerceListingDto, EcommerceListingDetailDto, EcommerceListingPageDto, EcommerceListingWriteResultDto,
  EcommerceSkuCandidatesPageDto, ListEcommerceListingsDto, ListEcommerceSkuCandidatesDto, UpdateEcommerceListingDto,
} from './dto/ecommerce-listing.dto.js';
import { ReadEcommerceStoreQueryDto } from './dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from './ecommerce-command.js';
import { EcommerceListingsUseCase } from './use-case/ecommerce-listings.use-case.js';

const Intent = ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  schema: { type: 'string', format: 'uuid' },
});

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceListingsController {
  constructor(private readonly listings: EcommerceListingsUseCase) {}

  @Get('stores/:storeId/sku-candidates')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: EcommerceSkuCandidatesPageDto })
  candidates(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ListEcommerceSkuCandidatesDto,
    @Req() request: AuthRequest,
  ) {
    return this.listings.candidates(actorReference(request.auth), storeId, query);
  }

  @Get('stores/:storeId/listings')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: EcommerceListingPageDto })
  list(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ListEcommerceListingsDto,
    @Req() request: AuthRequest,
  ) {
    return this.listings.list(actorReference(request.auth), storeId, query);
  }

  @Get('stores/:storeId/listings/:listingId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: EcommerceListingDetailDto })
  detail(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.listings.detail(actorReference(request.auth), query.businessId, storeId, listingId);
  }

  @Post('stores/:storeId/listings')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiCreatedResponse({ type: EcommerceListingWriteResultDto })
  create(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() body: CreateEcommerceListingDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.listings.create(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }

  @Put('stores/:storeId/listings/:listingId')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: EcommerceListingWriteResultDto })
  update(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Body() body: UpdateEcommerceListingDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.listings.update(actorReference(request.auth), storeId, listingId, ecommerceRequestKey(requestKey), body);
  }
}
