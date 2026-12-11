import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, type EntityManager } from 'typeorm';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { EcommerceListing } from '../entities/ecommerce-listing.entity.js';
import type { ListingProductImagesQueryDto, MediaSourceDto } from './ecommerce-media.dto.js';
import {
  maxPendingStoreMedia, mediaRendition, type EcommerceMediaState, type MediaImageMetadata, type MediaSlot,
} from './ecommerce-media-policy.js';

export interface MediaRow {
  business_id: string;
  store_id: string;
  listing_id: string;
  id: string;
  actor_id: string;
  source_type: 'owned_upload' | 'product_image';
  product_image_id: string | null;
  private_object_key: string | null;
  input_mime_type: string | null;
  input_byte_size: number | null;
  sha256: string | null;
  mime_type: string | null;
  byte_size: number | null;
  width: number | null;
  height: number | null;
  state: EcommerceMediaState;
  expires_at: Date;
  error_code: string | null;
  lease_token: string | null;
  unexpired: boolean;
  lease_active: boolean;
}

export interface GalleryMediaItem extends MediaSlot {
  width: number;
  height: number;
}

export interface MediaDerivative extends MediaImageMetadata {
  id: string;
  object_key: string;
}

export interface MediaJob extends MediaRow {
  lease_token: string;
}

type Scope = Pick<EcommerceStoreTransaction, 'businessId' | 'store'>;
type ScopeParameters = [string, string, string];

function ids(scope: Scope, listingId: string): ScopeParameters {
  return [scope.businessId, scope.store.id, listingId];
}

function jobScope(job: MediaRow): ScopeParameters {
  return [job.business_id, job.store_id, job.listing_id];
}

function jobParameters(job: MediaJob) {
  return [...jobScope(job), job.id, job.lease_token];
}

const mediaScope = 'media.business_id=$1 AND media.store_id=$2 AND media.listing_id=$3';
const activeLease = `${mediaScope} AND media.id=$4 AND media.lease_token=$5 AND media.lease_until>clock_timestamp()`;
const readyProductImage = `image.status='ready' AND (image.is_current OR image.gallery_position IS NOT NULL)
  AND image.mime_type='image/jpeg' AND image.sha256 IS NOT NULL AND image.byte_size IS NOT NULL
  AND image.width IS NOT NULL AND image.height IS NOT NULL
  AND product.is_active
  AND EXISTS (
    SELECT 1 FROM ecommerce_variants variant WHERE variant.business_id=$1
      AND variant.store_id=$2 AND variant.listing_id=$3 AND variant.product_id=image.product_id
      AND variant.is_active AND variant.archived_at IS NULL
  )`;
const mediaWithAvailability = `media.*, media.expires_at>clock_timestamp() AS unexpired,
  COALESCE(media.lease_until>clock_timestamp(), false) AS lease_active`;
const unavailableMedia = () => new NotFoundException('business:resource_not_found');

export function mediaStatus(row: MediaRow) {
  return {
    businessId: row.business_id,
    storeId: row.store_id,
    listingId: row.listing_id,
    uploadId: row.id,
    state: row.state,
    expiresAt: row.expires_at.toISOString(),
    ...(row.width !== null && row.height !== null ? { dimensions: { width: row.width, height: row.height } } : {}),
    ...(row.error_code ? { errorCode: row.error_code } : {}),
  };
}

export function mediaMetadata(row: MediaRow): MediaImageMetadata | undefined {
  return row.sha256 !== null && row.mime_type === 'image/jpeg' && row.byte_size !== null &&
      row.width !== null && row.height !== null
    ? { sha256: row.sha256, mime_type: row.mime_type, byte_size: row.byte_size, width: row.width, height: row.height }
    : undefined;
}

@Injectable()
export class EcommerceMediaRepository {
  constructor(private readonly dataSource: DataSource) {}

  async productSource(manager: EntityManager, scope: ScopeParameters, imageId: string, lock = false) {
    const [source] = await manager.query<(MediaImageMetadata & { storage_key: string })[]>(`
      SELECT image.sha256, image.mime_type, image.byte_size, image.width, image.height, image.storage_key
      FROM product_images image JOIN products product ON product.business_id=image.business_id AND product.id=image.product_id
      WHERE image.business_id=$1 AND image.id=$4 AND ${readyProductImage}
      ${lock ? 'FOR SHARE OF image' : ''}
    `, [...scope, imageId]);
    return source;
  }

  async productImages(scope: EcommerceStoreTransaction, listingId: string, query: ListingProductImagesQueryDto) {
    const limit = query.limit ?? 20;
    const rows = await scope.manager.query<{
      imageId: string; productId: string; productName: string; isCover: boolean; width: number; height: number;
    }[]>(`
      SELECT image.id AS "imageId", product.id::text AS "productId", product.name AS "productName",
        image.is_current AS "isCover", image.width, image.height
      FROM product_images image JOIN products product ON product.business_id=image.business_id AND product.id=image.product_id
      WHERE image.business_id=$1 AND ($4::uuid IS NULL OR image.id>$4::uuid) AND ${readyProductImage}
      ORDER BY image.id LIMIT $5
    `, [...ids(scope, listingId), query.cursor ?? null, limit + 1]);
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? items.at(-1)!.imageId : null };
  }

  async reserve(scope: EcommerceStoreTransaction, listingId: string, input: MediaSourceDto) {
    const mediaId = randomUUID();
    const key = ids(scope, listingId);
    const [{ count }] = await scope.manager.query<{ count: number }[]>(`
      SELECT count(*)::int AS count FROM ecommerce_listing_media media
      WHERE media.business_id=$1 AND media.store_id=$2 AND media.expires_at>clock_timestamp()
        AND media.state IN ('pending', 'uploaded', 'ready')
        AND NOT EXISTS (
          SELECT 1 FROM ecommerce_listing_media_positions slot
          WHERE slot.business_id=media.business_id AND slot.store_id=media.store_id AND slot.listing_id=media.listing_id
            AND slot.media_id=media.id
        )
    `, key.slice(0, 2));
    if (count >= maxPendingStoreMedia) throw ecommerceError(409, 'MEDIA_QUOTA_REACHED', 'media_quota_reached');
    const imported = input.kind === 'productImage';
    if (imported && !await this.productSource(scope.manager, key, input.imageId!, true)) throw unavailableMedia();
    const storageKey = imported ? null : `ecommerce/${key.join('/')}/source/${mediaId}.jpg`;
    const [inserted] = await scope.manager.query<MediaRow[]>(`
      INSERT INTO ecommerce_listing_media (
        business_id,store_id,listing_id,id,actor_id,source_type,private_object_key,product_image_id,
        input_mime_type,input_byte_size,state,expires_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,clock_timestamp()+interval '1 hour')
      RETURNING *
    `, [
      ...key, mediaId, scope.actorId, imported ? 'product_image' : 'owned_upload', storageKey,
      input.imageId ?? null, input.mimeType ?? null, input.byteSize ?? null, imported ? 'uploaded' : 'pending',
    ]);
    return inserted;
  }

  async gallery(scope: EcommerceStoreTransaction, listing: EcommerceListing) {
    const key = ids(scope, listing.id);
    const items = await scope.manager.query<GalleryMediaItem[]>(`
      SELECT slot.media_id AS "mediaId", slot.position, slot.alt_text AS "altText", media.width, media.height
      FROM ecommerce_listing_media_positions slot JOIN ecommerce_listing_media media
        ON media.business_id=slot.business_id AND media.store_id=slot.store_id
        AND media.listing_id=slot.listing_id AND media.id=slot.media_id
      WHERE slot.business_id=$1 AND slot.store_id=$2 AND slot.listing_id=$3
      ORDER BY slot.position
    `, key);
    const uploads = await scope.manager.query<MediaRow[]>(`
      SELECT ${mediaWithAvailability}
      FROM ecommerce_listing_media media
      WHERE ${mediaScope} AND media.actor_id=$4 AND media.expires_at>clock_timestamp() AND media.state<>'retired'
        AND NOT EXISTS (
          SELECT 1 FROM ecommerce_listing_media_positions slot
          WHERE slot.business_id=$1 AND slot.store_id=$2 AND slot.listing_id=$3 AND slot.media_id=media.id
        )
      ORDER BY media.created_at DESC,media.id LIMIT 20
    `, [...key, scope.actorId]);
    return {
      businessId: scope.businessId,
      storeId: scope.store.id,
      listingId: listing.id,
      listingVersion: listing.version,
      items,
      uploads: uploads.map(mediaStatus),
    };
  }

  async replace(scope: EcommerceStoreTransaction, listing: EcommerceListing, items: MediaSlot[]): Promise<boolean> {
    const key = ids(scope, listing.id);
    // Lock requested media first. Cleanup rechecks references after taking the same row lock.
    const media = await scope.manager.query<{ id: string; attachable: boolean }[]>(`
      SELECT media.id, media.state='ready' AND (
        media.expires_at>clock_timestamp() OR EXISTS (
          SELECT 1 FROM ecommerce_listing_media_positions slot
          WHERE slot.business_id=$1 AND slot.store_id=$2 AND slot.listing_id=$3 AND slot.media_id=media.id
        )
      ) AND EXISTS (
        SELECT 1 FROM ecommerce_media_derivatives derivative
        WHERE derivative.business_id=$1 AND derivative.store_id=$2 AND derivative.listing_id=$3
          AND derivative.media_id=media.id AND derivative.rendition=$5 AND derivative.state='ready'
      ) AS attachable
      FROM ecommerce_listing_media media WHERE ${mediaScope} AND media.id=ANY($4::uuid[])
      ORDER BY media.id FOR UPDATE OF media
    `, [...key, items.map(item => item.mediaId), mediaRendition]);
    if (media.length !== items.length) throw unavailableMedia();
    if (media.some(row => !row.attachable)) throw ecommerceError(409, 'MEDIA_NOT_READY', 'media_not_ready');
    const current = await scope.manager.query<MediaSlot[]>(`
      SELECT media_id AS "mediaId",position,alt_text AS "altText" FROM ecommerce_listing_media_positions
      WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 ORDER BY position
    `, key);
    if (current.length === items.length && current.every((slot, index) =>
      slot.mediaId === items[index].mediaId && slot.altText === items[index].altText &&
      slot.position === items[index].position,
    )) return false;

    const nextMediaIds = items.map(item => item.mediaId);
    await scope.manager.query(`
      UPDATE ecommerce_listing_media AS media SET expires_at=GREATEST(media.expires_at,clock_timestamp()+interval '1 hour'),
        updated_at=clock_timestamp()
      FROM ecommerce_listing_media_positions AS slot
      WHERE ${mediaScope} AND slot.business_id=$1 AND slot.store_id=$2 AND slot.listing_id=$3
        AND slot.media_id=media.id AND NOT (media.id=ANY($4::uuid[]))
    `, [...key, nextMediaIds]);
    await scope.manager.query(`
      DELETE FROM ecommerce_listing_media_positions WHERE business_id=$1 AND store_id=$2 AND listing_id=$3
    `, key);
    if (items.length) {
      await scope.manager.query(`
        INSERT INTO ecommerce_listing_media_positions (business_id,store_id,listing_id,media_id,position,alt_text)
        SELECT $1,$2,$3,slot.media_id,slot.position,slot.alt_text
        FROM unnest($4::uuid[],$5::smallint[],$6::text[]) AS slot(media_id,position,alt_text)
      `, [...key, nextMediaIds, items.map(item => item.position), items.map(item => item.altText)]);
    }
    const [{ version }] = await scope.manager.query<{ version: string }[]>(`
      WITH changed AS (
        UPDATE ecommerce_listings SET version=version+1,updated_at=clock_timestamp()
        WHERE business_id=$1 AND store_id=$2 AND id=$3 RETURNING version::text
      ) SELECT version FROM changed
    `, key);
    listing.version = version;
    return true;
  }

  async ownAttempt(scope: EcommerceStoreTransaction, listingId: string, mediaId: string, lock = false) {
    const [media] = await scope.manager.query<MediaRow[]>(`
      SELECT ${mediaWithAvailability} FROM ecommerce_listing_media media
      WHERE ${mediaScope} AND media.id=$4 AND media.actor_id=$5 ${lock ? 'FOR UPDATE' : ''}
    `, [...ids(scope, listingId), mediaId, scope.actorId]);
    if (!media) throw unavailableMedia();
    return media;
  }

  async preview(scope: EcommerceStoreTransaction, listingId: string, mediaId: string) {
    const [derivative] = await scope.manager.query<MediaDerivative[]>(`
      SELECT derivative.id,derivative.object_key,derivative.sha256,derivative.mime_type,derivative.byte_size,
        derivative.width,derivative.height
      FROM ecommerce_listing_media media JOIN ecommerce_media_derivatives derivative
        ON derivative.business_id=$1 AND derivative.store_id=$2 AND derivative.listing_id=$3
        AND derivative.media_id=media.id AND derivative.rendition=$6 AND derivative.state='ready'
      WHERE ${mediaScope} AND media.id=$4 AND media.state='ready' AND (
        (media.actor_id=$5 AND media.expires_at>clock_timestamp()) OR EXISTS (
          SELECT 1 FROM ecommerce_listing_media_positions slot
          WHERE slot.business_id=$1 AND slot.store_id=$2 AND slot.listing_id=$3 AND slot.media_id=media.id
        )
      )
    `, [...ids(scope, listingId), mediaId, scope.actorId, mediaRendition]);
    if (!derivative) throw unavailableMedia();
    return derivative;
  }

  async claimUpload(manager: EntityManager, media: MediaRow, metadata: MediaImageMetadata): Promise<MediaJob> {
    const [job] = await manager.query<MediaJob[]>(`
      WITH claimed AS (
        UPDATE ecommerce_listing_media media SET sha256=$5,mime_type=$6,byte_size=$7,width=$8,height=$9,
          lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '90 seconds',updated_at=clock_timestamp()
        WHERE ${mediaScope} AND media.id=$4 RETURNING ${mediaWithAvailability}
      ) SELECT * FROM claimed
    `, [...jobScope(media), media.id, metadata.sha256, metadata.mime_type, metadata.byte_size, metadata.width, metadata.height]);
    return job;
  }

  async claimPreparation(): Promise<MediaJob | undefined> {
    const [job] = await this.dataSource.query<MediaJob[]>(`
      WITH candidate AS MATERIALIZED (
        SELECT media.id FROM ecommerce_listing_media media
        JOIN ecommerce_stores store ON store.business_id=media.business_id AND store.id=media.store_id
        WHERE store.state<>'retired' AND media.expires_at>clock_timestamp()
          AND (media.state='uploaded' OR (media.state='pending' AND media.sha256 IS NOT NULL))
          AND media.retry_after<=clock_timestamp() AND (media.lease_until IS NULL OR media.lease_until<=clock_timestamp())
        ORDER BY media.retry_after,media.id LIMIT 1 FOR UPDATE OF media SKIP LOCKED
      ), claimed AS (
        UPDATE ecommerce_listing_media media SET lease_token=gen_random_uuid(),
          lease_until=clock_timestamp()+interval '90 seconds',updated_at=clock_timestamp()
        FROM candidate WHERE media.id=candidate.id RETURNING ${mediaWithAvailability}
      ) SELECT * FROM claimed
    `);
    return job;
  }

  async uploaded(job: MediaJob, manager: EntityManager | DataSource = this.dataSource) {
    await manager.query(`
      UPDATE ecommerce_listing_media media
      SET state='uploaded',retry_after=clock_timestamp(),updated_at=clock_timestamp(),lease_token=NULL,lease_until=NULL
      WHERE ${activeLease} AND media.state='pending'
    `, jobParameters(job));
  }

  async finishJob(job: MediaJob, errorCode?: string) {
    await this.dataSource.query(`
      UPDATE ecommerce_listing_media media
      SET state=CASE WHEN $6::text IS NOT NULL THEN 'rejected' ELSE media.state END,
        error_code=$6,retry_after=clock_timestamp()+interval '10 seconds',updated_at=clock_timestamp(),
        lease_token=NULL,lease_until=NULL
      WHERE ${activeLease}
    `, [...jobParameters(job), errorCode ?? null]);
  }

  getProductSource(job: MediaJob) {
    return this.dataSource.transaction(manager => this.productSource(manager, jobScope(job), job.product_image_id!));
  }

  async reserveDerivative(job: MediaJob, metadata: MediaImageMetadata) {
    const storageKey = `ecommerce/${jobScope(job).join('/')}/renditions/${job.id}/${metadata.sha256}.jpg`;
    return this.dataSource.transaction(async manager => {
      const [active] = await manager.query<{ id: string }[]>(`
        SELECT media.id FROM ecommerce_listing_media media WHERE ${activeLease} AND media.state='uploaded' FOR UPDATE
      `, jobParameters(job));
      if (!active) return undefined;
      await manager.query(`
        INSERT INTO ecommerce_media_derivatives (
          business_id,store_id,listing_id,media_id,rendition,object_key,sha256,mime_type,byte_size,width,height
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (media_id,rendition,sha256) DO NOTHING
      `, [...jobScope(job), job.id, mediaRendition, storageKey, metadata.sha256, metadata.mime_type, metadata.byte_size,
        metadata.width, metadata.height]);
      const [derivative] = await manager.query<MediaDerivative[]>(`
        SELECT id,object_key,sha256,mime_type,byte_size,width,height FROM ecommerce_media_derivatives
        WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND media_id=$4 AND rendition=$5 AND sha256=$6
      `, [...jobScope(job), job.id, mediaRendition, metadata.sha256]);
      return derivative;
    });
  }

  ready(job: MediaJob, derivative: MediaDerivative) {
    return this.dataSource.transaction(async manager => {
      const [current] = await manager.query<{ id: string }[]>(`
        SELECT media.id FROM ecommerce_listing_media media WHERE ${activeLease} AND media.state='uploaded' FOR UPDATE
      `, jobParameters(job));
      if (!current) return;
      if (job.product_image_id) {
        const source = await this.productSource(manager, jobScope(job), job.product_image_id, true);
        if (!source || source.sha256 !== derivative.sha256 || source.byte_size !== derivative.byte_size) {
          await manager.query(`
            UPDATE ecommerce_listing_media media SET state='rejected',error_code='MEDIA_SOURCE_UNAVAILABLE',
              lease_token=NULL,lease_until=NULL,updated_at=clock_timestamp()
            WHERE ${activeLease}
          `, jobParameters(job));
          return;
        }
      }
      // Both updates use the claimed row lock, so ready can never refer to an unverified derivative.
      await manager.query(`
        UPDATE ecommerce_media_derivatives SET state='ready',updated_at=clock_timestamp()
        WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND media_id=$4 AND id=$5
      `, [...jobScope(job), job.id, derivative.id]);
      await manager.query(`
        UPDATE ecommerce_listing_media media SET state='ready',sha256=$5,mime_type=$6,byte_size=$7,width=$8,height=$9,
          error_code=NULL,lease_token=NULL,lease_until=NULL,updated_at=clock_timestamp()
        WHERE ${mediaScope} AND media.id=$4
      `, [...jobScope(job), job.id, derivative.sha256, derivative.mime_type, derivative.byte_size,
        derivative.width, derivative.height]);
    });
  }

  claimCleanup() {
    return this.dataSource.transaction('READ COMMITTED', async manager => {
      const [media] = await manager.query<MediaRow[]>(`
        SELECT media.* FROM ecommerce_listing_media media
        WHERE media.expires_at<=clock_timestamp() AND media.retry_after<=clock_timestamp()
          AND (media.lease_until IS NULL OR media.lease_until<=clock_timestamp())
          AND NOT EXISTS (
            SELECT 1 FROM ecommerce_listing_media_positions slot WHERE slot.listing_id=media.listing_id AND slot.media_id=media.id
          ) AND NOT EXISTS (
            SELECT 1 FROM ecommerce_media_derivatives derivative JOIN ecommerce_publication_media published
              ON published.store_id=derivative.store_id AND published.derivative_id=derivative.id
            WHERE derivative.business_id=media.business_id AND derivative.store_id=media.store_id
              AND derivative.listing_id=media.listing_id AND derivative.media_id=media.id
          )
        ORDER BY media.retry_after,media.id LIMIT 1 FOR UPDATE OF media SKIP LOCKED
      `);
      if (!media) return undefined;
      const key = [...jobScope(media), media.id];
      // Use a fresh snapshot after locking. An attachment could have committed after candidate selection.
      const [{ referenced }] = await manager.query<{ referenced: boolean }[]>(`
        SELECT EXISTS (
          SELECT 1 FROM ecommerce_listing_media_positions
          WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND media_id=$4
        ) OR EXISTS (
          SELECT 1 FROM ecommerce_media_derivatives derivative JOIN ecommerce_publication_media published
            ON published.business_id=$1 AND published.store_id=$2 AND published.listing_id=$3
            AND published.derivative_id=derivative.id
          WHERE derivative.business_id=$1 AND derivative.store_id=$2 AND derivative.listing_id=$3
            AND derivative.media_id=$4
        ) AS referenced
      `, key);
      if (referenced) return undefined;
      const [job] = await manager.query<MediaJob[]>(`
        WITH claimed AS (
          UPDATE ecommerce_listing_media media SET state='retired',lease_token=gen_random_uuid(),
            lease_until=clock_timestamp()+interval '90 seconds',updated_at=clock_timestamp()
          WHERE ${mediaScope} AND media.id=$4 RETURNING ${mediaWithAvailability}
        ) SELECT * FROM claimed
      `, key);
      const keys = await manager.query<{ object_key: string }[]>(`
        WITH marked AS (
          UPDATE ecommerce_media_derivatives SET state='retiring',updated_at=clock_timestamp()
          WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND media_id=$4 RETURNING object_key
        ) SELECT object_key FROM marked
      `, key);
      const objects = keys.map(row => row.object_key);
      if (job.private_object_key && job.sha256 !== null) objects.push(job.private_object_key);
      return { job, objects };
    });
  }

  finishCleanup(job: MediaJob, confirmed: boolean, hasObjects: boolean) {
    return this.dataSource.transaction(async manager => {
      const [active] = await manager.query<{ id: string }[]>(`
        SELECT media.id FROM ecommerce_listing_media media WHERE ${activeLease} AND media.state='retired' FOR UPDATE
      `, jobParameters(job));
      if (!active) return;
      if (confirmed) {
        await manager.query(`
          UPDATE ecommerce_media_derivatives SET state='retired',updated_at=clock_timestamp()
          WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND media_id=$4
        `, [...jobScope(job), job.id]);
      }
      // A timed-out PUT can arrive after cleanup. Recheck tombstones that could have written an object.
      const due = confirmed ? (hasObjects ? "clock_timestamp()+interval '1 day'" : "'infinity'::timestamptz")
        : "clock_timestamp()+interval '1 minute'";
      await manager.query(`
        UPDATE ecommerce_listing_media media
        SET lease_token=NULL,lease_until=NULL,retry_after=${due},updated_at=clock_timestamp()
        WHERE ${mediaScope} AND media.id=$4
      `, [...jobScope(job), job.id]);
    });
  }
}
