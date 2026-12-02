import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { ReserveProductGalleryImageDto } from './dto/product-image.dto.js';
import { PRODUCT_IMAGE_MULTIPART_LIMITS } from './product-image-content.js';
import { ManageProductImageUseCase } from './use-case/manage-product-image.use-case.js';

@Controller('businesses/:businessId/products')
export class ProductGalleryImageController {
  constructor(private readonly images: ManageProductImageUseCase) {}

  @Post(':productId/detail/image-uploads')
  @Header('Cache-Control', 'private, no-store')
  reserve(
    @Req() request: AuthRequest,
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Body() dto: ReserveProductGalleryImageDto,
  ) {
    return this.images.reserveGallery(
      actorReference(request.auth),
      businessId,
      productId,
      dto,
    );
  }

  @Put(':productId/detail/image-uploads/:id/content')
  @Header('Cache-Control', 'private, no-store')
  @UseInterceptors(
    FileInterceptor('file', { limits: PRODUCT_IMAGE_MULTIPART_LIMITS }),
  )
  upload(
    @Req() request: AuthRequest,
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.images.upload(
      actorReference(request.auth),
      businessId,
      id,
      file,
      productId,
    );
  }

  @Get(':productId/detail/image-uploads/:id')
  @Header('Cache-Control', 'private, no-store')
  status(
    @Req() request: AuthRequest,
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.images.status(
      actorReference(request.auth),
      businessId,
      id,
      productId,
    );
  }
}
