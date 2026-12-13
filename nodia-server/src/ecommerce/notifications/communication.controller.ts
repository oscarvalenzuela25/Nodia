import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { EcommerceFiscalDocumentDto, FiscalListDto, FiscalReceiptDto } from '../dto/fiscal.dto.js';
import {
  NotificationListDto,
  NotificationPageDto,
  ResendNotificationDto,
  ResendReceiptDto,
} from '../dto/notification.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { CommunicationUseCase } from '../use-case/communication.use-case.js';

const intent = ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });
const privateCache = Header('Cache-Control', 'private, no-store');

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class CommunicationController {
  constructor(private readonly communication: CommunicationUseCase) {}

  @Get('stores/:storeId/orders/:orderId/notifications')
  @privateCache
  @ApiOkResponse({ type: NotificationListDto })
  notifications(
    @Req() req: AuthRequest,
    @Param('storeId', ParseUUIDPipe) store: string,
    @Param('orderId', ParseUUIDPipe) order: string,
    @Query() query: NotificationPageDto,
  ) {
    return this.communication.notifications(actorReference(req.auth), store.toLowerCase(), order.toLowerCase(), query);
  }

  @Post('stores/:storeId/orders/:orderId/notifications/:notificationId/resend')
  @privateCache
  @intent
  @HttpCode(202)
  @ApiAcceptedResponse({ type: ResendReceiptDto })
  resend(
    @Req() req: AuthRequest,
    @Param('storeId', ParseUUIDPipe) store: string,
    @Param('orderId', ParseUUIDPipe) order: string,
    @Param('notificationId', ParseUUIDPipe) notice: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: ResendNotificationDto,
  ) {
    return this.communication.resend(
      actorReference(req.auth),
      store.toLowerCase(),
      order.toLowerCase(),
      notice.toLowerCase(),
      ecommerceRequestKey(key),
      input,
    );
  }

  @Get('stores/:storeId/orders/:orderId/fiscal-documents')
  @privateCache
  @ApiOkResponse({ type: FiscalListDto })
  documents(
    @Req() req: AuthRequest,
    @Param('storeId', ParseUUIDPipe) store: string,
    @Param('orderId', ParseUUIDPipe) order: string,
    @Query() query: ReadEcommerceStoreQueryDto,
  ) {
    return this.communication.documents(
      actorReference(req.auth),
      store.toLowerCase(),
      order.toLowerCase(),
      query.businessId,
    );
  }

  @Post('stores/:storeId/orders/:orderId/fiscal-documents')
  @privateCache
  @intent
  @ApiCreatedResponse({ type: FiscalReceiptDto })
  register(
    @Req() req: AuthRequest,
    @Param('storeId', ParseUUIDPipe) store: string,
    @Param('orderId', ParseUUIDPipe) order: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: EcommerceFiscalDocumentDto,
  ) {
    return this.communication.register(
      actorReference(req.auth),
      store.toLowerCase(),
      order.toLowerCase(),
      ecommerceRequestKey(key),
      input,
    );
  }
}
