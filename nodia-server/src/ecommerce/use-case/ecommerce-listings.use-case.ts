import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type {
  CreateEcommerceListingDto, ListEcommerceListingsDto, ListEcommerceSkuCandidatesDto, UpdateEcommerceListingDto,
} from '../dto/ecommerce-listing.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { prepareEcommerceListingGraph } from '../ecommerce-listing-policy.js';
import { EcommerceListingRepository } from '../ecommerce-listing.repository.js';
import { persistEcommerceListing } from '../ecommerce-listing-write.js';
import { assertEcommerceStoreConfigured, assertEcommerceVersion } from '../ecommerce-store-scope.js';
import type { EcommerceListing } from '../entities/ecommerce-listing.entity.js';

function catalogWriteError(error: unknown): never {
  if (error instanceof QueryFailedError && error.driverError.code === '23505') {
    switch (error.driverError.constraint) {
      case 'uq_ecommerce_listings_slug':
        throw ecommerceError(409, 'SLUG_CONFLICT', 'listing_slug_conflict', {
          slug: 'business:ecommerce.listing_slug_conflict',
        });
      case 'uq_ecommerce_variants_combination':
        throw ecommerceError(409, 'VARIANT_COMBINATION_CONFLICT', 'variant_combination_conflict');
      case 'uq_ecommerce_variants_product':
        throw ecommerceError(409, 'SKU_ALREADY_LINKED', 'sku_already_linked');
    }
  }
  throw error;
}

function assertCatalogWritable({ store }: EcommerceStoreTransaction): void {
  assertEcommerceStoreConfigured(store);
  if (store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
}

@Injectable()
export class EcommerceListingsUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly listings: EcommerceListingRepository,
  ) {}

  candidates(actor: ActorReference, storeId: string, query: ListEcommerceSkuCandidatesDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'catalog:write', scope =>
      this.listings.candidates(scope, query));
  }

  list(actor: ActorReference, storeId: string, query: ListEcommerceListingsDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'catalog:write', scope =>
      this.listings.list(scope, query));
  }

  detail(actor: ActorReference, businessId: string, storeId: string, listingId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'catalog:write', async scope => {
      const listing = await this.listings.requireListing(scope, listingId);
      return this.listings.detail(scope, listing);
    });
  }

  create(actor: ActorReference, storeId: string, requestKey: string, dto: CreateEcommerceListingDto) {
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, requestKey, operation: 'create_listing', command: dto,
    }, async () => {
      assertCatalogWritable(scope);
      return this.save(scope, dto, requestKey);
    })).catch(catalogWriteError);
  }

  update(actor: ActorReference, storeId: string, listingId: string, requestKey: string, dto: UpdateEcommerceListingDto) {
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, requestKey, operation: 'update_listing',
      command: { listingId: listingId.toLowerCase(), dto },
    }, async () => {
      assertCatalogWritable(scope);
      const current = await this.listings.requireListing(scope, listingId, true);
      if (current.archived_at) throw ecommerceError(409, 'LISTING_ARCHIVED', 'listing_archived');
      assertEcommerceVersion(current.version, dto.expectedVersion);
      return this.save(scope, dto, requestKey, current);
    })).catch(catalogWriteError);
  }

  private async save(
    scope: EcommerceStoreTransaction,
    dto: CreateEcommerceListingDto,
    requestKey: string,
    current?: EcommerceListing,
  ) {
    const previous = current ? await this.listings.detail(scope, current) : undefined;
    const graph = prepareEcommerceListingGraph(dto, previous);
    await this.listings.lockSkus(scope, [
      ...(previous?.variants.map(variant => variant.productId) ?? []),
      ...graph.variants.map(variant => variant.productId),
    ]);
    const listingId = await persistEcommerceListing(scope, dto, graph, current);
    const listing = await this.listings.requireListing(scope, listingId);
    const result = await this.listings.detail(scope, listing);
    await writeEcommerceAudit(scope.manager, {
      businessId: scope.businessId,
      storeId: scope.store.id,
      actorId: scope.actorId,
      action: current ? 'update_listing' : 'create_listing',
      resourceType: 'listing',
      resourceId: listingId,
      version: listing.version,
      changes: { variantCount: result.variantCount },
    });
    return { storeId: scope.store.id, result: { ...result, requestKey } };
  }
}
