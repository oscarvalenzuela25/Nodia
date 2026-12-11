import type { ActorReference } from '../../authorization/authority-transaction.js';
import type { EntityManager } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { BulkUpdateProductDto } from '../dto/bulk-update-product.dto.js';
import { rethrowProductUpdateError } from '../product-persistence-error.js';
import { ProductService } from '../product.service.js';

@Injectable()
export class UpdateBulkProductsUseCase {
  constructor(private readonly productService: ProductService) {}

  async execute(
    bulkDto: BulkUpdateProductDto,
    manager?: EntityManager,
    actor?: ActorReference,
    reviewedNativeTarget = false,
  ) {
    try {
      if (actor && reviewedNativeTarget)
        return await this.productService.updateBulkProducts(bulkDto, manager, actor, true);
      if (actor)
        return await this.productService.updateBulkProducts(bulkDto, manager, actor);
      return await (manager
        ? this.productService.updateBulkProducts(bulkDto, manager)
        : this.productService.updateBulkProducts(bulkDto));
    } catch (error) {
      rethrowProductUpdateError(error);
    }
  }
}
