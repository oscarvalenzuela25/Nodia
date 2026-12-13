import { Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import {
  OpenPrivacyRequestDto, PrivacyDetailDto, PrivacyListDto, PrivacyPageQueryDto, PrivacyReceiptDto, TransitionPrivacyRequestDto,
} from '../dto/privacy.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { PrivacyUseCase } from '../use-case/privacy.use-case.js';

const privateCache = Header('Cache-Control', 'private, no-store');
const intent = ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class PrivacyController {
  constructor(private readonly requests: PrivacyUseCase) {}

  @Get('stores/:storeId/privacy-requests')
  @privateCache @ApiOkResponse({ type: PrivacyListDto })
  list(@Req() req: AuthRequest, @Param('storeId', ParseUUIDPipe) store: string, @Query() query: PrivacyPageQueryDto) {
    return this.requests.list(actorReference(req.auth), store.toLowerCase(), query);
  }

  @Get('stores/:storeId/privacy-requests/:requestId')
  @privateCache @ApiOkResponse({ type: PrivacyDetailDto })
  detail(@Req() req: AuthRequest, @Param('storeId', ParseUUIDPipe) store: string,
    @Param('requestId', ParseUUIDPipe) id: string, @Query() query: ReadEcommerceStoreQueryDto) {
    return this.requests.detail(actorReference(req.auth), store.toLowerCase(), query.businessId, id.toLowerCase());
  }

  @Post('stores/:storeId/privacy-requests')
  @privateCache @intent @ApiCreatedResponse({ type: PrivacyReceiptDto })
  open(@Req() req: AuthRequest, @Param('storeId', ParseUUIDPipe) store: string,
    @Headers('idempotency-key') key: string | undefined, @Body() input: OpenPrivacyRequestDto) {
    return this.requests.open(actorReference(req.auth), store.toLowerCase(), ecommerceRequestKey(key), input);
  }

  @Post('stores/:storeId/privacy-requests/:requestId/transitions')
  @privateCache @intent @HttpCode(200) @ApiOkResponse({ type: PrivacyReceiptDto })
  transition(@Req() req: AuthRequest, @Param('storeId', ParseUUIDPipe) store: string, @Param('requestId', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') key: string | undefined, @Body() input: TransitionPrivacyRequestDto) {
    return this.requests.transition(actorReference(req.auth), store.toLowerCase(), id.toLowerCase(), ecommerceRequestKey(key), input);
  }
}
