import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { StorageModule } from '../common/storage/storage.module.js';
import { ProductImage } from '../product-image/entities/product-image.entity.js';
import { EcommerceStorefrontContentController } from './content/ecommerce-storefront-content.controller.js';
import { EcommerceListingMedia } from './entities/ecommerce-listing-media.entity.js';
import { EcommerceListingMediaPosition } from './entities/ecommerce-listing-media-position.entity.js';
import { EcommerceMediaDerivative } from './entities/ecommerce-media-derivative.entity.js';
import { EcommerceCatalogPublication } from './entities/ecommerce-catalog-publication.entity.js';
import { EcommercePublicationMedia } from './entities/ecommerce-publication-media.entity.js';
import { EcommercePublicationRequest } from './entities/ecommerce-publication-request.entity.js';
import { EcommerceOutbox } from './entities/ecommerce-outbox.entity.js';
import { EcommerceStoreCatalogState } from './entities/ecommerce-store-catalog-state.entity.js';
import { EcommerceMediaController } from './media/ecommerce-media.controller.js';
import { EcommerceMediaRepository } from './media/ecommerce-media.repository.js';
import { EcommerceMediaService } from './media/ecommerce-media.service.js';
import { EcommerceMediaWorker } from './media/ecommerce-media.worker.js';
import { EcommercePublicationRepository } from './publications/ecommerce-publication.repository.js';
import { EcommercePublicationsController } from './publications/ecommerce-publications.controller.js';
import { EcommercePublicationsUseCase } from './publications/ecommerce-publications.use-case.js';
import { EcommerceStorefrontMediaController } from './storefront/ecommerce-storefront-media.controller.js';
import { ReadEcommerceStorefrontMedia } from './use-case/read-ecommerce-storefront-media.use-case.js';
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
import { EcommerceStorefrontContentUseCase } from './use-case/ecommerce-storefront-content.use-case.js';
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
import { CatalogScopeRepository } from './storefront/catalog-scope.repository.js';
import { StorefrontCatalogController } from './storefront/storefront-catalog.controller.js';
import { StorefrontCatalogRepository } from './storefront/storefront-catalog.repository.js';
import { StorefrontController } from './storefront/storefront.controller.js';
import { StorefrontRepository } from './storefront/storefront.repository.js';
import { ReadStorefrontBootstrapUseCase } from './use-case/read-storefront-bootstrap.use-case.js';
import { ReadStorefrontCatalog } from './use-case/read-storefront-catalog.use-case.js';
import { CatalogExportUseCase } from './catalog-transfer/catalog-export.use-case.js';
import { CatalogImportListings } from './catalog-transfer/catalog-import-listings.js';
import { CatalogImportRepository } from './catalog-transfer/catalog-import.repository.js';
import { CatalogImportUseCase } from './catalog-transfer/catalog-import.use-case.js';
import { CatalogImportWorker } from './catalog-transfer/catalog-import.worker.js';
import { CatalogTransferController } from './catalog-transfer/catalog-transfer.controller.js';
import { ReadEcommerceStoreUseCase } from './use-case/read-ecommerce-store.use-case.js';

@Module({
  imports: [
    AuthorizationModule,
    StorageModule,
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
      EcommerceListingMedia,
      EcommerceListingMediaPosition,
      EcommerceMediaDerivative,
      EcommerceCatalogPublication,
      EcommercePublicationMedia,
      EcommercePublicationRequest,
      EcommerceOutbox,
      EcommerceStoreCatalogState,
      ProductImage,
    ]),
  ],
  controllers: [
    EcommerceController,
    CatalogTransferController,
    EcommerceStorefrontContentController,
    EcommerceReceiptController,
    EcommerceListingsController,
    EcommerceStoreAdminController,
    EcommerceDomainController,
    CategoryAssignmentController,
    StorefrontController,
    StorefrontCatalogController,
    EcommerceMediaController,
    EcommercePublicationsController,
    EcommerceStorefrontMediaController,
  ],
  providers: [
    EcommerceAuthority,
    CatalogImportRepository,
    CatalogImportListings,
    CatalogImportUseCase,
    CatalogImportWorker,
    CatalogExportUseCase,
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
    EcommerceStorefrontContentUseCase,
    EcommerceCategoriesUseCase,
    CategoryAssignmentUseCase,
    StorefrontAccessGuard,
    StorefrontRepository,
    ReadStorefrontBootstrapUseCase,
    CatalogScopeRepository,
    StorefrontCatalogRepository,
    ReadStorefrontCatalog,
    EcommerceMediaRepository,
    EcommerceMediaService,
    EcommerceMediaWorker,
    EcommercePublicationRepository,
    EcommercePublicationsUseCase,
    ReadEcommerceStorefrontMedia,
  ],
})
export class EcommerceModule {}
