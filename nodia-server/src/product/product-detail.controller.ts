import { Controller, Get, Header, Param, Req } from '@nestjs/common';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { GetProductDetailUseCase } from './use-case/get-product-detail.use-case.js';

@Controller('businesses/:businessId/products')
export class ProductDetailController {
  constructor(private readonly getProductDetail: GetProductDetailUseCase) {}

  @Get(':productId/detail')
  @Header('Cache-Control', 'private, no-store')
  findOne(
    @Param('businessId') businessId: string,
    @Param('productId') productId: string,
    @Req() request: AuthRequest,
  ) {
    return this.getProductDetail.execute(
      businessId,
      productId,
      actorReference(request.auth),
    );
  }
}
