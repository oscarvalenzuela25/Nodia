import { Body, Controller, Get, Header, Headers, Param, ParseUUIDPipe, Post, Query, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import {
  EcommerceBrandImagesDto, EcommerceBrandImagesQueryDto, EcommerceContentPreviewQueryDto,
  EcommerceStorefrontContentPreviewDto, PublishEcommerceStoreContentDto, PublishEcommerceStoreContentResponseDto,
  ReadEcommerceStorefrontContentPublicationsDto,
} from '../dto/ecommerce-storefront-content.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { EcommerceStorefrontContentUseCase } from '../use-case/ecommerce-storefront-content.use-case.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceStorefrontContentController {
  constructor(private readonly content: EcommerceStorefrontContentUseCase) {}

  @Get('stores/:storeId/content/preview')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @ApiOkResponse({ type: EcommerceStorefrontContentPreviewDto })
  preview(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: EcommerceContentPreviewQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.content.preview(actorReference(request.auth), storeId, query);
  }

  @Get('stores/:storeId/content/publications')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ReadEcommerceStorefrontContentPublicationsDto })
  publications(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.content.publications(actorReference(request.auth), query.businessId, storeId);
  }

  @Post('stores/:storeId/content/publications')
  @Header('Cache-Control', 'private, no-store')
  @ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } })
  @ApiCreatedResponse({ type: PublishEcommerceStoreContentResponseDto })
  publish(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() body: PublishEcommerceStoreContentDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.content.publish(actorReference(request.auth), storeId, ecommerceRequestKey(key), body);
  }

  @Get('stores/:storeId/content/brand-images')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: EcommerceBrandImagesDto })
  brandImages(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: EcommerceBrandImagesQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.content.brandImages(actorReference(request.auth), storeId, query);
  }

  @Get('stores/:storeId/content/brand-images/:imageId')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces('image/jpeg')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async brandImage(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    const bytes = await this.content.brandImage(actorReference(request.auth), query.businessId, storeId, imageId);
    return new StreamableFile(bytes, { type: 'image/jpeg', length: bytes.length });
  }
}
