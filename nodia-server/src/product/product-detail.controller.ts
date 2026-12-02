import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { UpdateProductDetailDto } from './dto/update-product-detail.dto.js';
import { GetProductDetailUseCase } from './use-case/get-product-detail.use-case.js';
import { MutateProductDetailUseCase } from './use-case/mutate-product-detail.use-case.js';

@Controller('businesses/:businessId/products')
export class ProductDetailController {
  constructor(
    private readonly getProductDetail: GetProductDetailUseCase,
    private readonly mutateProductDetail: MutateProductDetailUseCase,
  ) {}

  @Get(':productId/detail')
  @Header('Cache-Control', 'private, no-store')
  findOne(
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Query('gallery') gallery: unknown,
    @Req() request: AuthRequest,
  ) {
    return this.getProductDetail.execute(
      businessId,
      productId,
      actorReference(request.auth),
      gallery === 'full',
    );
  }

  @Put(':productId/detail')
  @Header('Cache-Control', 'private, no-store')
  update(
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Body() dto: UpdateProductDetailDto,
    @Req() request: AuthRequest,
  ) {
    return this.mutateProductDetail.execute(
      businessId,
      productId,
      dto,
      actorReference(request.auth),
    );
  }

  @Get(':productId/detail/changes/:intentId')
  @Header('Cache-Control', 'private, no-store')
  recover(
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Param('intentId') intentId: string,
    @Req() request: AuthRequest,
  ) {
    return this.mutateProductDetail.recover(
      businessId,
      productId,
      intentId,
      actorReference(request.auth),
    );
  }
}
