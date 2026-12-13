import { Body, Controller, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { EcommerceConfirmRefundDto, EcommerceQuoteRefundDto, EcommerceReconcileRefundDto,
  RefundAdmissionDto, RefundObservationDto, RefundQuoteDto } from '../dto/refund.dto.js';
import { EcommerceReturnCreateDto, EcommerceReturnReceiveDto, EcommerceReturnResolveDto,
  ReturnResultDto } from '../dto/returns.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { AftercareUseCase } from '../use-case/aftercare.use-case.js';

const privateCache = Header('Cache-Control', 'private, no-store');
function access(request: AuthRequest, storeId: string, key?: string) {
  return { actor: actorReference(request.auth), storeId: storeId.toLowerCase(), requestKey: ecommerceRequestKey(key) };
}

@ApiTags('Ecommerce')
@ApiBearerAuth()
@ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } })
@Controller('ecommerce')
export class AftercareController {
  constructor(private readonly aftercare: AftercareUseCase) {}

  @Post('stores/:storeId/orders/:orderId/returns')
  @privateCache @HttpCode(201)
  @ApiCreatedResponse({ type: ReturnResultDto })
  create(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() body: EcommerceReturnCreateDto, @Headers('idempotency-key') key: string | undefined) {
    return this.aftercare.physical(access(request, storeId, key), orderId.toLowerCase(),
      { action: 'create', body });
  }

  @Post('stores/:storeId/orders/:orderId/returns/:returnId/receive')
  @privateCache @HttpCode(200)
  @ApiOkResponse({ type: ReturnResultDto })
  receive(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Param('returnId', ParseUUIDPipe) returnId: string,
    @Body() body: EcommerceReturnReceiveDto, @Headers('idempotency-key') key: string | undefined) {
    return this.aftercare.physical(access(request, storeId, key), orderId.toLowerCase(),
      { action: 'receive', returnId: returnId.toLowerCase(), body });
  }

  @Post('stores/:storeId/orders/:orderId/returns/:returnId/resolve')
  @privateCache @HttpCode(200)
  @ApiOkResponse({ type: ReturnResultDto })
  resolve(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string, @Param('returnId', ParseUUIDPipe) returnId: string,
    @Body() body: EcommerceReturnResolveDto, @Headers('idempotency-key') key: string | undefined) {
    return this.aftercare.physical(access(request, storeId, key), orderId.toLowerCase(),
      { action: 'resolve', returnId: returnId.toLowerCase(), body });
  }

  @Post('stores/:storeId/orders/:orderId/refunds/quotes')
  @privateCache @HttpCode(201)
  @ApiCreatedResponse({ type: RefundQuoteDto })
  quote(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() body: EcommerceQuoteRefundDto, @Headers('idempotency-key') key: string | undefined) {
    return this.aftercare.quote(access(request, storeId, key), orderId.toLowerCase(),
      body);
  }

  @Post('stores/:storeId/orders/:orderId/refunds')
  @privateCache @HttpCode(202)
  @ApiAcceptedResponse({ type: RefundAdmissionDto })
  confirm(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() body: EcommerceConfirmRefundDto, @Headers('idempotency-key') key: string | undefined) {
    return this.aftercare.confirm(access(request, storeId, key), orderId.toLowerCase(),
      body);
  }

  @Post('stores/:storeId/refunds/:refundId/reconcile')
  @privateCache @HttpCode(202)
  @ApiAcceptedResponse({ type: RefundObservationDto })
  reconcile(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() body: EcommerceReconcileRefundDto, @Headers('idempotency-key') key: string | undefined) {
    return this.aftercare.reconcile(access(request, storeId, key), refundId.toLowerCase(),
      body);
  }
}
