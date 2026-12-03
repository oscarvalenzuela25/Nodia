import type { ActorReference } from '../../authorization/authority-transaction.js';
import { Injectable } from '@nestjs/common';
import { ProductService, type ProductLogView } from '../product.service.js';

@Injectable()
export class GetProductLogByIdUseCase {
  constructor(private readonly productService: ProductService) {}

  async execute(id: string, ...context: [actor?: ActorReference, view?: ProductLogView]) {
    return this.productService.findOneLog(id, ...context);
  }
}
