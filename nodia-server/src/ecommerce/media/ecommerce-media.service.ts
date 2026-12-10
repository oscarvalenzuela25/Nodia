import { Injectable, NotFoundException } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { StorageService } from '../../common/storage/storage.service.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { EcommerceListingRepository } from '../ecommerce-listing.repository.js';
import { assertEcommerceStoreConfigured, assertEcommerceVersion } from '../ecommerce-store-scope.js';
import type { ListingProductImagesQueryDto, ReserveListingMediaDto, SaveListingMediaDto } from './ecommerce-media.dto.js';
import {
  MediaContentMismatch, normalizeListingMedia, orderedMediaSlots, readVerifiedMedia,
} from './ecommerce-media-policy.js';
import { EcommerceMediaRepository, mediaStatus, type MediaRow } from './ecommerce-media.repository.js';

const intentConflict = () => ecommerceError(409, 'MEDIA_INTENT_CONFLICT', 'media_intent_conflict');
const storageUnavailable = () => ecommerceError(503, 'MEDIA_STORAGE_UNAVAILABLE', 'media_storage_unavailable');

function verifyFileReservation(row: MediaRow, file: Express.Multer.File | undefined) {
  if (!file) throw ecommerceError(400, 'MEDIA_INVALID', 'media_invalid');
  if (row.source_type !== 'owned_upload' || !row.private_object_key) throw intentConflict();
  if (row.input_mime_type !== file.mimetype || row.input_byte_size !== file.buffer?.length) {
    throw ecommerceError(409, 'MEDIA_METADATA_MISMATCH', 'media_metadata_mismatch');
  }
}

@Injectable()
export class EcommerceMediaService {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly listings: EcommerceListingRepository,
    private readonly media: EcommerceMediaRepository,
    private readonly storage: StorageService,
  ) {}

  read(actor: ActorReference, businessId: string, storeId: string, listingId: string) {
    return this.authority.readCatalog(actor, businessId, storeId, async scope =>
      this.media.gallery(scope, await this.listings.requireListing(scope, listingId)),
    );
  }

  productImages(actor: ActorReference, storeId: string, listingId: string, query: ListingProductImagesQueryDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'catalog:write', async scope => {
      const listing = await this.listings.requireListing(scope, listingId);
      return this.media.productImages(scope, listing.id, query);
    });
  }

  reserve(actor: ActorReference, storeId: string, listingId: string, requestKey: string, dto: ReserveListingMediaDto) {
    const source = dto.source;
    if ((source.kind === 'upload' && source.imageId !== undefined) ||
        (source.kind === 'productImage' && (source.mimeType !== undefined || source.byteSize !== undefined))) {
      throw ecommerceError(400, 'MEDIA_INVALID', 'media_invalid');
    }
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope =>
      runEcommerceCommand(scope, {
        storeId, requestKey, operation: 'reserve_listing_media', command: { listingId, ...dto },
      }, async () => {
        const listing = await this.editableListing(scope, listingId, dto.expectedVersion);
        const reserved = await this.media.reserve(scope, listing.id, source);
        return { storeId: scope.store.id, result: { ...mediaStatus(reserved), requestKey } };
      }),
    );
  }

  save(actor: ActorReference, storeId: string, listingId: string, requestKey: string, dto: SaveListingMediaDto) {
    const items = orderedMediaSlots(dto.items);
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope =>
      runEcommerceCommand(scope, {
        storeId, requestKey, operation: 'save_listing_media', command: { listingId, ...dto, items },
      }, async () => {
        const listing = await this.editableListing(scope, listingId, dto.expectedVersion);
        const changed = await this.media.replace(scope, listing, items);
        if (changed) {
          await writeEcommerceAudit(scope.manager, {
            businessId: scope.businessId,
            storeId: scope.store.id,
            actorId: scope.actorId,
            action: 'save_listing_media',
            resourceType: 'listing',
            resourceId: listing.id,
            version: listing.version,
            changes: { mediaCount: items.length },
          });
        }
        return { storeId: scope.store.id, result: { ...await this.media.gallery(scope, listing), requestKey } };
      }),
    );
  }

  status(actor: ActorReference, businessId: string, storeId: string, listingId: string, uploadId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'catalog:write', async scope => {
      await this.listings.requireListing(scope, listingId);
      return mediaStatus(await this.media.ownAttempt(scope, listingId, uploadId));
    });
  }

  async upload(
    actor: ActorReference, businessId: string, storeId: string, listingId: string, uploadId: string,
    file: Express.Multer.File | undefined,
  ) {
    await this.authority.readStore(actor, businessId, storeId, 'catalog:write', async scope => {
      await this.listings.requireListing(scope, listingId);
      verifyFileReservation(await this.media.ownAttempt(scope, listingId, uploadId), file);
    });
    const { buffer, ...metadata } = await normalizeListingMedia(file);
    const claim = await this.authority.writeCatalog(actor, businessId, storeId, async scope => {
      await this.editableListing(scope, listingId);
      const current = await this.media.ownAttempt(scope, listingId, uploadId, true);
      verifyFileReservation(current, file);
      if (current.sha256 !== null && current.sha256 !== metadata.sha256) throw intentConflict();
      if (current.state === 'ready' || current.state === 'uploaded') return { existing: current } as const;
      if (!current.unexpired || current.state !== 'pending') throw intentConflict();
      if (current.lease_active) return { existing: current } as const;
      return { job: await this.media.claimUpload(scope.manager, current, metadata), observeFirst: current.sha256 !== null } as const;
    });
    if (claim.existing) return mediaStatus(claim.existing);
    const { job } = claim;
    const key = job.private_object_key!;
    try {
      const stored = claim.observeFirst ? await readVerifiedMedia(this.storage, key, metadata) : undefined;
      if (!stored) {
        await this.storage.uploadFileOnce(key, buffer, metadata.mime_type, AbortSignal.timeout(20_000));
        if (!await readVerifiedMedia(this.storage, key, metadata)) throw storageUnavailable();
      }
    } catch (error) {
      if (error instanceof MediaContentMismatch) {
        await this.media.finishJob(job, 'MEDIA_CONTENT_MISMATCH');
        throw ecommerceError(409, 'MEDIA_CONTENT_MISMATCH', 'media_metadata_mismatch');
      }
      // The worker observes the same key before declaring upload success or another attempt can send.
      await this.media.finishJob(job);
      throw storageUnavailable();
    }
    return this.authority.writeCatalog(actor, businessId, storeId, async scope => {
      await this.editableListing(scope, listingId);
      await this.media.uploaded(job, scope.manager);
      return mediaStatus(await this.media.ownAttempt(scope, listingId, uploadId));
    });
  }

  async preview(actor: ActorReference, businessId: string, storeId: string, listingId: string, uploadId: string) {
    const visible = () => this.authority.readCatalog(actor, businessId, storeId, async scope => {
      await this.listings.requireListing(scope, listingId);
      return this.media.preview(scope, listingId, uploadId);
    });
    const media = await visible();
    let bytes: Buffer | undefined;
    try {
      bytes = await readVerifiedMedia(this.storage, media.object_key, media);
    } catch {
      throw storageUnavailable();
    }
    if (!bytes) throw storageUnavailable();
    if ((await visible()).id !== media.id) throw new NotFoundException('business:resource_not_found');
    return bytes;
  }

  private async editableListing(scope: EcommerceStoreTransaction, listingId: string, expectedVersion?: string) {
    assertEcommerceStoreConfigured(scope.store);
    if (scope.store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
    const listing = await this.listings.requireListing(scope, listingId, true);
    if (listing.archived_at) throw ecommerceError(409, 'LISTING_ARCHIVED', 'listing_archived');
    if (expectedVersion !== undefined) assertEcommerceVersion(listing.version, expectedVersion);
    return listing;
  }
}
