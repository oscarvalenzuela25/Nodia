import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type { EcommerceListingDetailDto } from '../dto/ecommerce-listing.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { EcommerceListingRepository } from '../ecommerce-listing.repository.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import type {
  ChangeEcommerceListingPublicationDto, EcommerceEditorialVersionDto, EcommercePublicationRequestDto,
  EcommercePublicationSummaryDto, PublicationIssue,
} from './ecommerce-publication.dto.js';
import { catalogSnapshot, EcommercePublicationRepository } from './ecommerce-publication.repository.js';

function canPublishStorefrontListing(scope: EcommerceStoreTransaction, hasCanonicalDomain: boolean): boolean {
  if (scope.reference) {
    return scope.reference.activeStoreId === scope.store.id && scope.store.state === 'draft' && !hasCanonicalDomain;
  }
  return hasCanonicalDomain && (scope.store.state === 'active' || scope.store.state === 'paused');
}

function publicationIssues(
  listing: EcommerceListingDetailDto, canServeStore: boolean, eligibleVariants: number, mediaReady: boolean,
): PublicationIssue[] {
  const issues: PublicationIssue[] = [];
  if (listing.state === 'archived') issues.push('LISTING_ARCHIVED');
  if (!canServeStore) issues.push('STORE_NOT_READY');
  if (!eligibleVariants) issues.push('PUBLICATION_INELIGIBLE');
  if (!mediaReady) issues.push('MEDIA_NOT_READY');
  return issues;
}

function rejectPublication(issue: PublicationIssue): never {
  switch (issue) {
    case 'LISTING_ARCHIVED':
      throw ecommerceError(409, issue, 'listing_archived');
    case 'MEDIA_NOT_READY':
      throw ecommerceError(409, issue, 'media_not_ready');
    case 'STORE_NOT_READY':
      throw ecommerceError(409, issue, 'publication_store_not_ready');
    case 'PUBLICATION_INELIGIBLE':
      throw ecommerceError(409, issue, 'publication_ineligible');
  }
}

function translatePublicationConflict(error: unknown): never {
  if (error instanceof QueryFailedError && error.driverError.code === '23505' &&
      error.driverError.constraint === 'uq_ecommerce_listings_published_slug') {
    throw ecommerceError(409, 'PUBLICATION_SLUG_CONFLICT', 'publication_slug_conflict');
  }
  throw error;
}

@Injectable()
export class EcommercePublicationsUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly listings: EcommerceListingRepository,
    private readonly publications: EcommercePublicationRepository,
  ) {}

  summary(actor: ActorReference, businessId: string, storeId: string, listingId: string): Promise<EcommercePublicationSummaryDto> {
    return this.authority.readCatalog(actor, businessId, storeId, async scope => {
      const listing = await this.listings.requireListing(scope, listingId);
      const detail = await this.listings.detail(scope, listing);
      const state = await this.publications.state(scope, listing.id);
      const { images, ready } = await this.publications.gallery(scope, listing.id);
      const revisions = await this.publications.history(scope, listing.id);
      const { variants } = catalogSnapshot(detail, images);
      const canServe = canPublishStorefrontListing(scope, state.hasCanonicalDomain);
      return {
        businessId: scope.businessId, storeId: scope.store.id, listingId: listing.id,
        listingVersion: listing.version, storeState: scope.store.state, hasCanonicalDomain: state.hasCanonicalDomain,
        current: revisions.find(revision => revision.id === state.currentPublicationId) ?? null,
        revisions, eligibleVariants: variants.length,
        issues: publicationIssues(detail, canServe, variants.length, ready),
      };
    });
  }

  request(actor: ActorReference, businessId: string, storeId: string, listingId: string, id: string) {
    return this.authority.readStore(actor, businessId, storeId, 'catalog:publish', scope =>
      this.publications.request(scope, listingId, id));
  }

  archive(
    actor: ActorReference,
    storeId: string,
    listingId: string,
    requestKey: string,
    dto: EcommerceEditorialVersionDto,
  ) {
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation: 'archive_listing', requestKey,
      command: { listingId: listingId.toLowerCase(), expectedVersion: dto.expectedVersion },
    }, async () => {
      const listing = await this.listings.requireListing(scope, listingId, true);
      assertEcommerceVersion(listing.version, dto.expectedVersion);
      if (listing.archived_at) throw ecommerceError(409, 'LISTING_ARCHIVED', 'listing_archived');
      if (scope.store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
      const { currentPublicationId } = await this.publications.state(scope, listing.id);
      if (currentPublicationId) {
        throw ecommerceError(409, 'PUBLICATION_WITHDRAW_REQUIRED', 'publication_withdraw_required');
      }
      await this.publications.archive(scope, listing.id);
      const archived = await this.listings.requireListing(scope, listing.id);
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
        action: 'archive_listing', resourceType: 'listing', resourceId: archived.id,
        version: archived.version, changes: { state: 'archived' },
      });
      return { storeId: scope.store.id, result: { ...await this.listings.detail(scope, archived), requestKey } };
    }));
  }

  change(
    actor: ActorReference,
    storeId: string,
    listingId: string,
    requestKey: string,
    dto: ChangeEcommerceListingPublicationDto,
  ): Promise<EcommercePublicationRequestDto> {
    const publishing = dto.action === 'publish';
    const operation = publishing ? 'publish_listing' : 'withdraw_listing';
    return this.authority.writePublication(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation, requestKey,
      command: { listingId: listingId.toLowerCase(), expectedVersion: dto.expectedVersion, reason: dto.reason || null },
    }, async () => {
      const listing = await this.listings.requireListing(scope, listingId, true);
      assertEcommerceVersion(listing.version, dto.expectedVersion);
      const state = await this.publications.state(scope, listing.id);
      const version = (BigInt(listing.version) + 1n).toString();
      let publicationId = state.currentPublicationId;

      if (publishing) {
        const before = await this.listings.detail(scope, listing);
        await this.listings.lockSkus(scope, before.variants.filter(variant => variant.isActive).map(variant => variant.productId));
        const current = await this.listings.detail(scope, listing);
        const { images, ready } = await this.publications.gallery(scope, listing.id);
        const snapshot = catalogSnapshot(current, images);
        const canServe = canPublishStorefrontListing(scope, state.hasCanonicalDomain);
        const [issue] = publicationIssues(current, canServe, snapshot.variants.length, ready);
        if (issue) rejectPublication(issue);
        publicationId = await this.publications.createSnapshot(scope, current, version, snapshot);
      } else if (!publicationId) {
        throw ecommerceError(409, 'PUBLICATION_MISSING', 'publication_missing');
      }

      const publicSlug = publishing ? listing.slug : null;
      const catalogRevision = await this.publications.selectSnapshot(
        scope, listing.id, version, publishing ? publicationId : null, publicSlug,
      );
      const id = randomUUID();
      const result: EcommercePublicationRequestDto = {
        businessId: scope.businessId,
        storeId: scope.store.id,
        listingId: listing.id,
        requestKey,
        id,
        publicationRequestId: id,
        status: publishing ? 'published' : 'withdrawn',
        listingVersion: version,
        publicationId,
        catalogRevision,
        errorCode: null,
      };
      await this.publications.recordResult(scope, result, state, publicSlug);
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
        action: operation, resourceType: 'listing', resourceId: listing.id, version,
        changes: { publicationId, catalogRevision, ...(dto.reason ? { reason: dto.reason } : {}) },
      });
      return { storeId: scope.store.id, result };
    })).catch(translatePublicationConflict);
  }
}
