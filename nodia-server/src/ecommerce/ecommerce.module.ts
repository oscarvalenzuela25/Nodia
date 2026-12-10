import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { CategoryAssignmentController } from './category-assignment.controller.js';
import { EcommerceDomainController } from './domains/ecommerce-domain.controller.js';
import { EcommerceDomainVerificationWorker } from './domains/ecommerce-domain-verification-worker.service.js';
import { EcommerceDomainVerifier } from './domains/ecommerce-domain-verifier.service.js';
import { EcommerceDomainsService } from './domains/ecommerce-domains.service.js';
import { EcommerceAuthority } from './ecommerce-authority.service.js';
import { EcommerceListingsController } from './ecommerce-listings.controller.js';
import { EcommerceListingRepository } from './ecommerce-listing.repository.js';
import { EcommerceListingsUseCase } from './use-case/ecommerce-listings.use-case.js';
import { EcommerceListing } from './entities/ecommerce-listing.entity.js';
import { EcommerceListingOption } from './entities/ecommerce-listing-option.entity.js';
import { EcommerceOptionValue } from './entities/ecommerce-option-value.entity.js';
import { EcommerceVariant } from './entities/ecommerce-variant.entity.js';
import { EcommerceVariantValue } from './entities/ecommerce-variant-value.entity.js';
import { EcommerceReceiptController } from './ecommerce-receipt.controller.js';
import { EcommerceStoreAdminController } from './ecommerce-store-admin.controller.js';
import { EcommerceStoreAdminUseCase } from './use-case/ecommerce-store-admin.use-case.js';
import { CategoryAssignmentUseCase } from './use-case/category-assignment.use-case.js';
import { EcommerceCategoriesUseCase } from './use-case/ecommerce-categories.use-case.js';
import { EcommerceStoreDraftUseCase } from './use-case/ecommerce-store-draft.use-case.js';
import { ReadEcommerceReceiptUseCase } from './use-case/read-ecommerce-receipt.use-case.js';
import { EcommerceController } from './ecommerce.controller.js';
import { EcommerceService } from './ecommerce.service.js';
import { EcommerceCategory } from './entities/ecommerce-category.entity.js';
import { EcommerceRoutingEvent } from './entities/ecommerce-routing-event.entity.js';
import { EcommerceStoreAudit } from './entities/ecommerce-store-audit.entity.js';
import { EcommerceStoreGrant } from './entities/ecommerce-store-grant.entity.js';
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
      EcommerceStoreGrant,
      EcommerceStoreAudit,
      EcommerceRoutingEvent,
      EcommerceStorefrontPublication,
      EcommerceListing,
      EcommerceListingOption,
      EcommerceOptionValue,
      EcommerceVariant,
      EcommerceVariantValue,
    ]),
  ],
  controllers: [
    EcommerceController,
    EcommerceReceiptController,
    EcommerceListingsController,
    EcommerceStoreAdminController,
    EcommerceDomainController,
    CategoryAssignmentController,
    StorefrontController,
  ],
  providers: [
    EcommerceAuthority,
    EcommerceListingRepository,
    EcommerceListingsUseCase,
    EcommerceService,
    EcommerceStoreAdminUseCase,
    EcommerceDomainsService,
    EcommerceDomainVerifier,
    EcommerceDomainVerificationWorker,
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
