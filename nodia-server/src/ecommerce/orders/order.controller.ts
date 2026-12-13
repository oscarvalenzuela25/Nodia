import { Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, Res } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import {
  EcommerceOrderVersionDto, EcommerceDispatchOrderDto, EcommerceCollectOrderDto, EcommerceDeliverOrderDto,
  EcommerceCancelOrderDto, OrderCommandReceiptDto,
} from '../dto/order-command.dto.js';
import { OrderListQueryDto, OrderListDto, OrderDetailDto } from '../dto/order-read.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { OrderCommandUseCase } from '../use-case/order-command.use-case.js';
import { OrderReadUseCase } from '../use-case/order-read.use-case.js';

const intent = ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });
const privateCache = Header('Cache-Control', 'private, no-store');

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class OrderController {
  constructor(private readonly read: OrderReadUseCase, private readonly write: OrderCommandUseCase) {}

  @Get('stores/:storeId/orders')
  @privateCache @Header('Referrer-Policy', 'no-referrer')
  @ApiOkResponse({ type: OrderListDto })
  list(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string, @Query() query: OrderListQueryDto) {
    return this.read.list(actorReference(request.auth), storeId.toLowerCase(), query);
  }

  @Get('stores/:storeId/orders/:orderId')
  @privateCache @Header('Referrer-Policy', 'no-referrer')
  @ApiOkResponse({ type: OrderDetailDto })
  detail(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Query() query: ReadEcommerceStoreQueryDto) {
    return this.read.detail(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(), query.businessId);
  }

  @Post('stores/:storeId/orders/:orderId/fulfillment/start')
  @intent @privateCache @HttpCode(200)
  @ApiOkResponse({ type: OrderCommandReceiptDto })
  start(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Body() body: EcommerceOrderVersionDto,
    @Headers('idempotency-key') key: string | undefined) {
    return this.write.execute(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(),
      ecommerceRequestKey(key), { action: 'start', body });
  }

  @Post('stores/:storeId/orders/:orderId/fulfillment/dispatch')
  @intent @privateCache @HttpCode(200)
  @ApiOkResponse({ type: OrderCommandReceiptDto })
  dispatch(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Body() body: EcommerceDispatchOrderDto,
    @Headers('idempotency-key') key: string | undefined) {
    return this.write.execute(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(),
      ecommerceRequestKey(key), { action: 'dispatch', body });
  }

  @Post('stores/:storeId/orders/:orderId/fulfillment/deliver')
  @intent @privateCache @HttpCode(200)
  @ApiOkResponse({ type: OrderCommandReceiptDto })
  deliver(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Body() body: EcommerceDeliverOrderDto,
    @Headers('idempotency-key') key: string | undefined) {
    return this.write.execute(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(),
      ecommerceRequestKey(key), { action: 'deliver', body });
  }

  @Post('stores/:storeId/orders/:orderId/fulfillment/ready-for-pickup')
  @intent @privateCache @HttpCode(200)
  @ApiOkResponse({ type: OrderCommandReceiptDto })
  readyForPickup(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Body() body: EcommerceOrderVersionDto,
    @Headers('idempotency-key') key: string | undefined) {
    return this.write.execute(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(),
      ecommerceRequestKey(key), { action: 'ready_for_pickup', body });
  }

  @Post('stores/:storeId/orders/:orderId/fulfillment/collect')
  @intent @privateCache @HttpCode(200)
  @ApiOkResponse({ type: OrderCommandReceiptDto })
  collect(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Body() body: EcommerceCollectOrderDto,
    @Headers('idempotency-key') key: string | undefined) {
    return this.write.execute(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(),
      ecommerceRequestKey(key), { action: 'collect', body });
  }

  @Post('stores/:storeId/orders/:orderId/cancellation')
  @intent @privateCache @HttpCode(200)
  @ApiOkResponse({ type: OrderCommandReceiptDto })
  @ApiAcceptedResponse({ type: OrderCommandReceiptDto })
  async cancel(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Body() body: EcommerceCancelOrderDto,
    @Headers('idempotency-key') key: string | undefined, @Res({ passthrough: true }) response: Response) {
    const receipt = await this.write.execute(actorReference(request.auth), storeId.toLowerCase(), orderId.toLowerCase(),
      ecommerceRequestKey(key), { action: 'cancel', body });
    response.status(receipt.orderState === 'cancellation_pending' ? 202 : 200);
    return receipt;
  }
}
