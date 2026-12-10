import {
  Body, Controller, Get, Header, Headers, Param, ParseUUIDPipe, Post, Put, Query, Req,
  StreamableFile, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { PRODUCT_IMAGE_MULTIPART_LIMITS } from '../../product-image/product-image-content.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import {
  ListingMediaGalleryDto, ListingMediaStatusDto, ListingProductImagesDto,
  ListingProductImagesQueryDto, ReserveListingMediaDto, SaveListingMediaDto,
} from './ecommerce-media.dto.js';
import { EcommerceMediaService } from './ecommerce-media.service.js';
import { EcommerceMediaUploadInterceptor } from './ecommerce-media-upload.interceptor.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceMediaController {
  constructor(private readonly media: EcommerceMediaService) {}

  @Get('stores/:storeId/listings/:listingId/media')
  @ApiOkResponse({ type: ListingMediaGalleryDto })
  @ApiOperation({ summary: 'Read an authorized listing gallery and own media attempts' })
  @Header('Cache-Control', 'private, no-store')
  gallery(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.media.read(actorReference(request.auth), query.businessId, storeId, listingId);
  }

  @Get('stores/:storeId/listings/:listingId/product-images')
  @ApiOkResponse({ type: ListingProductImagesDto })
  @ApiOperation({ summary: 'Read reusable images of currently linked products' })
  @Header('Cache-Control', 'private, no-store')
  productImages(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Query() query: ListingProductImagesQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.media.productImages(actorReference(request.auth), storeId, listingId, query);
  }

  @Post('stores/:storeId/listings/:listingId/media-uploads')
  @ApiCreatedResponse({ type: ListingMediaStatusDto })
  @ApiOperation({ summary: 'Reserve a listing upload or a product image import' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @Header('Cache-Control', 'private, no-store')
  reserve(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() body: ReserveListingMediaDto,
    @Req() request: AuthRequest,
  ) {
    return this.media.reserve(actorReference(request.auth), storeId, listingId, ecommerceRequestKey(key), body);
  }

  @Put('stores/:storeId/listings/:listingId/media-uploads/:uploadId/content')
  @ApiOkResponse({ type: ListingMediaStatusDto })
  @ApiOperation({ summary: 'Upload a file for the same authorized media attempt' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(
    EcommerceMediaUploadInterceptor,
    FileInterceptor('file', { limits: { ...PRODUCT_IMAGE_MULTIPART_LIMITS, fileSize: PRODUCT_IMAGE_MULTIPART_LIMITS.fileSize + 1 } }),
  )
  @Header('Cache-Control', 'private, no-store')
  upload(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Param('uploadId', ParseUUIDPipe) uploadId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @UploadedFile() file: Express.Multer.File,
    @Req() request: AuthRequest,
  ) {
    return this.media.upload(actorReference(request.auth), query.businessId, storeId, listingId, uploadId, file);
  }

  @Get('stores/:storeId/listings/:listingId/media-uploads/:uploadId')
  @ApiOkResponse({ type: ListingMediaStatusDto })
  @ApiOperation({ summary: 'Recover the state of the same media attempt without uploading again' })
  @Header('Cache-Control', 'private, no-store')
  status(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Param('uploadId', ParseUUIDPipe) uploadId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.media.status(actorReference(request.auth), query.businessId, storeId, listingId, uploadId);
  }

  @Get('stores/:storeId/listings/:listingId/media-uploads/:uploadId/preview')
  @ApiProduces('image/jpeg')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiOperation({ summary: 'Preview a verified derivative with current catalog authority' })
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async preview(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Param('uploadId', ParseUUIDPipe) uploadId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    const bytes = await this.media.preview(actorReference(request.auth), query.businessId, storeId, listingId, uploadId);
    return new StreamableFile(bytes, { type: 'image/jpeg' });
  }

  @Put('stores/:storeId/listings/:listingId/media')
  @ApiOkResponse({ type: ListingMediaGalleryDto })
  @ApiOperation({ summary: 'Replace the ordered gallery of the current listing revision' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @Header('Cache-Control', 'private, no-store')
  save(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() body: SaveListingMediaDto,
    @Req() request: AuthRequest,
  ) {
    return this.media.save(actorReference(request.auth), storeId, listingId, ecommerceRequestKey(key), body);
  }
}
