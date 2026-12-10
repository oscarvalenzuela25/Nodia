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
import { ReadEcommerceStoreUseCase } from './use-case/read-ecommerce-store.use-case.js';

@Module({
  imports: [
    AuthorizationModule,
    TypeOrmModule.forFeature([EcommerceStore, EcommerceStoreContent, EcommerceCategory]),
  ],
  controllers: [EcommerceController, EcommerceReceiptController, CategoryAssignmentController],
  providers: [
    EcommerceAuthority,
    EcommerceService,
    ReadEcommerceStoreUseCase,
    ReadEcommerceReceiptUseCase,
    EcommerceStoreDraftUseCase,
    EcommerceCategoriesUseCase,
    CategoryAssignmentUseCase,
  ],
})
export class EcommerceModule {}
