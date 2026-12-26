import { CommunicationController } from './notifications/communication.controller.js';
import { PrivacyController } from './privacy/privacy.controller.js';
import { PrivacyPilot } from './privacy/privacy-pilot.js';
import { PrivacyUseCase } from './use-case/privacy.use-case.js';
import { CommunicationUseCase } from './use-case/communication.use-case.js';
import { FiscalPilot, FiscalService } from './fiscal/fiscal.js';
import { NotificationWorker } from './notifications/notification-worker.js';
import { NotificationPilot } from './notifications/notification-pilot.js';
import { SettlementController } from './settlements/settlement.controller.js';
import { SettlementUseCase } from './use-case/settlement.use-case.js';
import { SettlementWorker } from './settlements/settlement-worker.js';
import { SettlementUploadInterceptor } from './settlements/settlement-upload.interceptor.js';
import { AftercareController } from './aftercare/aftercare.controller.js';
import { AftercareUseCase } from './use-case/aftercare.use-case.js';
import { RefundWorker } from './aftercare/refund-worker.js';
import { OrderController } from './orders/order.controller.js';
import { OrderReadUseCase } from './use-case/order-read.use-case.js';
import { OrderCommandUseCase } from './use-case/order-command.use-case.js';
import { FintocRefunds } from './checkout/fintoc/refunds.js';
import { FintocSandboxPilot } from './checkout/fintoc/sandbox-pilot.js';
import { FintocDispatch } from './checkout/fintoc/fintoc-dispatch.js';
import { FintocSettlement } from './checkout/fintoc/fintoc-settlement.js';
import { FintocEndpoints, FintocInbox } from './checkout/fintoc/fintoc-inbox.js';
import { FintocReconciliation } from './checkout/fintoc/fintoc-reconciliation.js';
import { FintocCheckoutSessions, FintocHttp, FintocTestConnections } from './checkout/fintoc/fintoc-sessions.js';
import { AttemptPilot } from './checkout/attempt-pilot.js';
import { AttemptScope } from './checkout/attempt-scope.js';
import { AttemptWorker } from './checkout/attempt.worker.js';
import { AttemptAccessController } from './checkout/attempt-access.controller.js';
import { CreateAttemptController } from './checkout/create-attempt.controller.js';
import { AttemptAccessUseCase } from './use-case/attempt-access.use-case.js';
import { CreateAttemptUseCase } from './use-case/create-attempt.use-case.js';
import { CartPilot } from './checkout/cart-pilot.js';
import { GuestCartController, PrivateCartHeaders } from './checkout/guest-cart.controller.js';
import { CartExpiryWorker } from './checkout/cart-expiry.worker.js';
import { GuestCartUseCase } from './use-case/guest-cart.use-case.js';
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
import { ReferencePreviewController } from './reference/reference-preview.controller.js';
import { ReadReferencePreviewUseCase } from './reference/read-reference-preview.use-case.js';
import { EcommerceReferenceSettingsController } from './reference/reference-settings.controller.js';
import { EcommerceReferenceSettingsUseCase } from './reference/reference-settings.use-case.js';
import { EcommerceAttributesRepository } from './organization/ecommerce-attributes.repository.js';
import { EcommerceAttributesUseCase } from './organization/ecommerce-attributes.use-case.js';
import { EcommerceCollectionsRepository } from './organization/ecommerce-collections.repository.js';
import { EcommerceCollectionsUseCase } from './organization/ecommerce-collections.use-case.js';
import { EcommerceOrganizationController } from './organization/ecommerce-organization.controller.js';

import { InventoryExpiryWorker } from './inventory/inventory-expiry.worker.js';
import { CheckoutConfigController } from './checkout/config.controller.js';
import { CheckoutConfigUseCase } from './use-case/checkout-config.use-case.js';
import { InventoryController } from './inventory/inventory.controller.js';
import { ReadInventoryUseCase } from './use-case/read-inventory.use-case.js';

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
    ReferencePreviewController,
    EcommerceReferenceSettingsController,
    EcommerceOrganizationController,
    CheckoutConfigController,
    OrderController,
    AftercareController,
    SettlementController,
    CommunicationController,
    PrivacyController,
    InventoryController,
    GuestCartController,
    AttemptAccessController,
    CreateAttemptController,
  ],
  providers: [
    EcommerceAuthority,
    CatalogImportRepository,
    CatalogImportListings,
    CatalogImportUseCase,
    CatalogImportWorker,
    InventoryExpiryWorker,
    CartPilot,
    AttemptPilot,
    FintocEndpoints,
    FintocInbox,
    FintocRefunds,
    FintocSandboxPilot,
    FintocDispatch,
    FintocSettlement,
    FintocReconciliation,
    FintocTestConnections,
    FintocHttp,
    FintocCheckoutSessions,
    AttemptScope,
    AttemptWorker,
    AttemptAccessUseCase,
    CreateAttemptUseCase,
    GuestCartUseCase,
    PrivateCartHeaders,
    CartExpiryWorker,
    CheckoutConfigUseCase,
    OrderReadUseCase,
    OrderCommandUseCase,
    AftercareUseCase,
    SettlementUseCase,
    CommunicationUseCase,
    PrivacyUseCase,
    PrivacyPilot,
    FiscalPilot,
    FiscalService,
    NotificationPilot,
    NotificationWorker,
    SettlementWorker,
    SettlementUploadInterceptor,
    RefundWorker,
    ReadInventoryUseCase,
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
    ReadReferencePreviewUseCase,
    EcommerceReferenceSettingsUseCase,
    EcommerceAttributesRepository,
    EcommerceAttributesUseCase,
    EcommerceCollectionsRepository,
    EcommerceCollectionsUseCase,
  ],
  exports: [FintocInbox],
})
export class EcommerceModule {}
