import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { CategoryAssignmentController } from './category-assignment.controller.js';
import { EcommerceAuthority } from './ecommerce-authority.service.js';
import { EcommerceReceiptController } from './ecommerce-receipt.controller.js';
import { CategoryAssignmentUseCase } from './use-case/category-assignment.use-case.js';
import { EcommerceCategoriesUseCase } from './use-case/ecommerce-categories.use-case.js';
import { EcommerceStoreDraftUseCase } from './use-case/ecommerce-store-draft.use-case.js';
import { ReadEcommerceReceiptUseCase } from './use-case/read-ecommerce-receipt.use-case.js';
import { EcommerceController } from './ecommerce.controller.js';
import { EcommerceService } from './ecommerce.service.js';
import { EcommerceCategory } from './entities/ecommerce-category.entity.js';
import { EcommerceStoreContent } from './entities/ecommerce-store-content.entity.js';
import { EcommerceStore } from './entities/ecommerce-store.entity.js';
import { EcommerceStoreDomain } from './entities/ecommerce-store-domain.entity.js';
import { EcommerceStorefrontPublication } from './entities/ecommerce-storefront-publication.entity.js';
import { StorefrontAccessGuard } from './storefront/storefront-access.guard.js';
import { StorefrontController } from './storefront/storefront.controller.js';
import { StorefrontRepository } from './storefront/storefront.repository.js';
import { ReadStorefrontBootstrapUseCase } from './use-case/read-storefront-bootstrap.use-case.js';
import { ReadEcommerceStoreUseCase } from './use-case/read-ecommerce-store.use-case.js';

@Module({
  imports: [
    AuthorizationModule,
    TypeOrmModule.forFeature([
      EcommerceStore,
      EcommerceStoreContent,
      EcommerceCategory,
      EcommerceStoreDomain,
      EcommerceStorefrontPublication,
    ]),
  ],
  controllers: [
    EcommerceController,
    EcommerceReceiptController,
    CategoryAssignmentController,
    StorefrontController,
  ],
  providers: [
    EcommerceAuthority,
    EcommerceService,
    ReadEcommerceStoreUseCase,
    ReadEcommerceReceiptUseCase,
    EcommerceStoreDraftUseCase,
    EcommerceCategoriesUseCase,
    CategoryAssignmentUseCase,
    StorefrontAccessGuard,
    StorefrontRepository,
    ReadStorefrontBootstrapUseCase,
  ],
})
export class EcommerceModule {}
