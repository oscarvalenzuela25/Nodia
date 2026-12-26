import {
  Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import {
  DeliveryConfigResponseDto, DeliveryLocationsResponseDto, EcommercePublishCheckoutConfigDto, EcommerceSaveDeliveryConfigDto,
  EcommerceSaveTaxConfigDto, TaxConfigResponseDto,
} from '../dto/checkout-config.dto.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { CheckoutConfigUseCase } from '../use-case/checkout-config.use-case.js';

const Intent = ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class CheckoutConfigController {
  constructor(private readonly config: CheckoutConfigUseCase) {}

  @Get('stores/:storeId/delivery-config')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: DeliveryConfigResponseDto })
  readDelivery(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.config.read(actorReference(request.auth), query.businessId, storeId, 'delivery');
  }

  @Get('stores/:storeId/delivery-config/locations')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: DeliveryLocationsResponseDto })
  readDeliveryLocations(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.config.readDeliveryLocations(actorReference(request.auth), query.businessId, storeId);
  }

  @Put('stores/:storeId/delivery-config')
  @Intent
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: DeliveryConfigResponseDto })
  saveDelivery(
    @Body() body: EcommerceSaveDeliveryConfigDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.config.mutate(actorReference(request.auth), storeId, 'delivery', ecommerceRequestKey(key), {
      action: 'save', body,
    });
  }

  @Post('stores/:storeId/delivery-config/publications')
  @HttpCode(200)
  @Intent
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: DeliveryConfigResponseDto })
  publishDelivery(
    @Body() body: EcommercePublishCheckoutConfigDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.config.mutate(actorReference(request.auth), storeId, 'delivery', ecommerceRequestKey(key), {
      action: 'publish', body,
    });
  }

  @Get('stores/:storeId/tax-config')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: TaxConfigResponseDto })
  readTax(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.config.read(actorReference(request.auth), query.businessId, storeId, 'tax');
  }

  @Put('stores/:storeId/tax-config')
  @Intent
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: TaxConfigResponseDto })
  saveTax(
    @Body() body: EcommerceSaveTaxConfigDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.config.mutate(actorReference(request.auth), storeId, 'tax', ecommerceRequestKey(key), {
      action: 'save', body,
    });
  }

  @Post('stores/:storeId/tax-config/publications')
  @HttpCode(200)
  @Intent
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: TaxConfigResponseDto })
  publishTax(
    @Body() body: EcommercePublishCheckoutConfigDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.config.mutate(actorReference(request.auth), storeId, 'tax', ecommerceRequestKey(key), {
      action: 'publish', body,
    });
  }
}
