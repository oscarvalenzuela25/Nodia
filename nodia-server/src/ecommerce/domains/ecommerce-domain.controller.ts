import { applyDecorators, Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import {
  CreateEcommerceDomainDto, ListEcommerceDomainsDto, MutateEcommerceDomainDto,
  MutateEcommerceDomainResponseDto, RevokeEcommerceDomainDto,
} from './ecommerce-domain.dto.js';
import { EcommerceDomainsService } from './ecommerce-domains.service.js';

const DomainCommand = applyDecorators(
  Header('Cache-Control', 'private, no-store'),
  ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  }),
);

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceDomainController {
  constructor(private readonly domains: EcommerceDomainsService) {}

  @Get('stores/:storeId/domains')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ListEcommerceDomainsDto })
  list(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.domains.list(actorReference(request.auth), query.businessId, storeId);
  }

  @Post('stores/:storeId/domains')
  @DomainCommand
  @ApiCreatedResponse({ type: MutateEcommerceDomainResponseDto })
  register(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() dto: CreateEcommerceDomainDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.domains.register(actorReference(request.auth), storeId, ecommerceRequestKey(key), dto);
  }

  @Post('stores/:storeId/domains/:domainId/verify')
  @HttpCode(202)
  @DomainCommand
  @ApiAcceptedResponse({ type: MutateEcommerceDomainResponseDto })
  verify(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
    @Body() dto: MutateEcommerceDomainDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.domains.mutate(actorReference(request.auth), storeId, domainId, ecommerceRequestKey(key), { action: 'verify', dto });
  }

  @Post('stores/:storeId/domains/:domainId/canonical')
  @HttpCode(200)
  @DomainCommand
  @ApiOkResponse({ type: MutateEcommerceDomainResponseDto })
  canonical(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
    @Body() dto: MutateEcommerceDomainDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.domains.mutate(actorReference(request.auth), storeId, domainId, ecommerceRequestKey(key), { action: 'canonical', dto });
  }

  @Post('stores/:storeId/domains/:domainId/revoke')
  @HttpCode(200)
  @DomainCommand
  @ApiOkResponse({ type: MutateEcommerceDomainResponseDto })
  revoke(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
    @Body() dto: RevokeEcommerceDomainDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.domains.mutate(actorReference(request.auth), storeId, domainId, ecommerceRequestKey(key), { action: 'revoke', dto });
  }

  @Post('stores/:storeId/domains/:domainId/renew')
  @HttpCode(200)
  @DomainCommand
  @ApiOkResponse({ type: MutateEcommerceDomainResponseDto })
  renew(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('domainId', ParseUUIDPipe) domainId: string,
    @Body() dto: MutateEcommerceDomainDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.domains.mutate(actorReference(request.auth), storeId, domainId, ecommerceRequestKey(key), { action: 'renew', dto });
  }
}
