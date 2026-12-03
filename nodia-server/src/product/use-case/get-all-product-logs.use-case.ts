import type { ActorReference } from '../../authorization/authority-transaction.js';
import { Injectable } from '@nestjs/common';
import { GetProductLogsDto } from '../dto/get-product-logs.dto.js';
import { ProductService, type ProductLogView } from '../product.service.js';

@Injectable()
export class GetAllProductLogsUseCase {
  constructor(private readonly productService: ProductService) {}

  async execute(queryParams: GetProductLogsDto, ...context: [actor?: ActorReference, view?: ProductLogView]) {
    return this.productService.findAllLogs(queryParams, ...context);
  }
}
