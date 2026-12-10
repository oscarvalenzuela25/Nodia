import { Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { EcommerceListingWriteResultDto } from '../dto/ecommerce-listing.dto.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import {
  ChangeEcommerceListingPublicationDto, EcommerceEditorialVersionDto, EcommercePublicationRequestDto, EcommercePublicationSummaryDto,
} from './ecommerce-publication.dto.js';
import { EcommercePublicationsUseCase } from './ecommerce-publications.use-case.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommercePublicationsController {
  constructor(private readonly publications: EcommercePublicationsUseCase) {}

  @Get('stores/:storeId/listings/:listingId/publications')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: EcommercePublicationSummaryDto })
  summary(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() req: AuthRequest,
  ) {
    return this.publications.summary(actorReference(req.auth), query.businessId, storeId, listingId);
  }

  @Get('stores/:storeId/listings/:listingId/publications/:publicationRequestId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: EcommercePublicationRequestDto })
  request(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Param('publicationRequestId', ParseUUIDPipe) id: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() req: AuthRequest,
  ) {
    return this.publications.request(actorReference(req.auth), query.businessId, storeId, listingId, id);
  }

  @Post('stores/:storeId/listings/:listingId/archive')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: EcommerceListingWriteResultDto })
  archive(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Body() dto: EcommerceEditorialVersionDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() req: AuthRequest,
  ) {
    return this.publications.archive(actorReference(req.auth), storeId, listingId, ecommerceRequestKey(requestKey), dto);
  }

  @Post('stores/:storeId/listings/:listingId/publications')
  @Header('Cache-Control', 'private, no-store')
  @ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } })
  @ApiCreatedResponse({ type: EcommercePublicationRequestDto })
  @ApiOkResponse({ type: EcommercePublicationRequestDto })
  async change(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Body() dto: ChangeEcommerceListingPublicationDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.publications.change(
      actorReference(req.auth), storeId, listingId, ecommerceRequestKey(requestKey), dto,
    );
    response.status(result.status === 'withdrawn' ? 200 : 201);
    return result;
  }
}
