import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EcommerceCatalogPriceDto, EcommerceListingDetailDto } from '../dto/ecommerce-listing.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import type { EcommerceListingRevisionDto, EcommercePublicationRequestDto } from './ecommerce-publication.dto.js';

interface ListingPublicationState {
  currentPublicationId: string | null;
  publishedSlug: string | null;
  hasCanonicalDomain: boolean;
}

export interface ListingPublicationImage {
  derivativeId: string;
  position: number;
  altText: string;
  width: number;
  height: number;
  rendition: string;
  sha256: string;
}

interface GalleryRow {
  position: number;
  altText: string;
  derivativeId: string | null;
  width: number | null;
  height: number | null;
  rendition: string | null;
  sha256: string | null;
}

interface PublicationSnapshot {
  schemaVersion: 1;
  title: string;
  summary: string | null;
  descriptionMarkdown: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  options: EcommerceListingDetailDto['options'];
  variants: {
    id: string;
    productId: string;
    values: EcommerceListingDetailDto['variants'][number]['values'];
    price: EcommerceCatalogPriceDto;
  }[];
  images: (ListingPublicationImage & { path: string })[];
}

export function catalogSnapshot(
  listing: EcommerceListingDetailDto,
  images: ListingPublicationImage[],
): PublicationSnapshot {
  return {
    schemaVersion: 1,
    title: listing.title,
    summary: listing.summary,
    descriptionMarkdown: listing.descriptionMarkdown,
    seoTitle: listing.seoTitle,
    seoDescription: listing.seoDescription,
    options: listing.options,
    variants: listing.variants.flatMap(({ id, productId, values, isActive, product }) =>
      isActive && product.publicationEligible && product.price
        ? [{ id, productId, values, price: product.price }]
        : []),
    images: images.map(image => ({
      ...image,
      path: `/media/${image.derivativeId}/${image.sha256}`,
    })),
  };
}

function listingKey(scope: EcommerceStoreTransaction, listingId: string) {
  return [scope.businessId, scope.store.id, listingId];
}

@Injectable()
export class EcommercePublicationRepository {
  async state(scope: EcommerceStoreTransaction, listingId: string): Promise<ListingPublicationState> {
    const [state]: ListingPublicationState[] = await scope.manager.query(
      `SELECT listing.current_publication_id AS "currentPublicationId", listing.published_slug AS "publishedSlug",
         EXISTS(SELECT 1 FROM ecommerce_store_domains domain
           WHERE domain.business_id=listing.business_id AND domain.store_id=listing.store_id
             AND domain.state='active' AND domain.is_canonical) AS "hasCanonicalDomain"
       FROM ecommerce_listings listing
       WHERE listing.business_id=$1 AND listing.store_id=$2 AND listing.id=$3`,
      listingKey(scope, listingId),
    );
    if (!state) throw new NotFoundException('business:resource_not_found');
    return state;
  }

  history(scope: EcommerceStoreTransaction, listingId: string): Promise<EcommerceListingRevisionDto[]> {
    return scope.manager.query(
      `SELECT id, revision::text, listing_version::text AS "listingVersion", public_slug AS slug,
         to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
       FROM ecommerce_catalog_publications
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3
       ORDER BY ecommerce_catalog_publications.revision DESC LIMIT 20`,
      listingKey(scope, listingId),
    );
  }

  async gallery(
    scope: EcommerceStoreTransaction, listingId: string,
  ): Promise<{ images: ListingPublicationImage[]; ready: boolean }> {
    const rows: GalleryRow[] = await scope.manager.query(
      `SELECT position.position, position.alt_text AS "altText", d.id AS "derivativeId",
         d.width, d.height, d.rendition, d.sha256
       FROM ecommerce_listing_media_positions position
       JOIN ecommerce_listing_media media ON media.business_id=position.business_id
         AND media.store_id=position.store_id AND media.listing_id=position.listing_id AND media.id=position.media_id
       LEFT JOIN ecommerce_media_derivatives d ON d.business_id=media.business_id AND d.store_id=media.store_id
         AND d.listing_id=media.listing_id AND d.media_id=media.id AND d.sha256=media.sha256
         AND d.rendition='web' AND d.state='ready' AND media.state='ready'
       WHERE position.business_id=$1 AND position.store_id=$2 AND position.listing_id=$3
       ORDER BY position.position`,
      listingKey(scope, listingId),
    );
    const images = rows.filter((row): row is ListingPublicationImage =>
      row.derivativeId !== null && row.width !== null && row.height !== null
        && row.rendition !== null && row.sha256 !== null);
    return { images, ready: images.length === rows.length };
  }

  async createSnapshot(
    scope: EcommerceStoreTransaction,
    listing: EcommerceListingDetailDto,
    listingVersion: string,
    snapshot: PublicationSnapshot,
  ): Promise<string> {
    const publicationId = randomUUID();
    const key = listingKey(scope, listing.id);
    await scope.manager.query(
      `INSERT INTO ecommerce_catalog_publications
         (business_id,store_id,listing_id,id,listing_version,revision,public_slug,snapshot_schema,snapshot,created_by)
       VALUES ($1,$2,$3,$4,$5,
         (SELECT COALESCE(MAX(revision),0)+1 FROM ecommerce_catalog_publications
          WHERE business_id=$1 AND store_id=$2 AND listing_id=$3),
         $6,1,$7::jsonb,$8)`,
      [...key, publicationId, listingVersion, listing.slug, JSON.stringify(snapshot), scope.actorId],
    );
    if (snapshot.images.length) {
      await scope.manager.query(
        `INSERT INTO ecommerce_publication_media
           (business_id,store_id,listing_id,publication_id,derivative_id,position,rendition,alt_text)
         SELECT $1,$2,$3,$4,media."derivativeId",media.position,media.rendition,media."altText"
         FROM jsonb_to_recordset($5::jsonb)
           AS media("derivativeId" uuid,position smallint,rendition text,"altText" text)`,
        [...key, publicationId, JSON.stringify(snapshot.images)],
      );
    }
    return publicationId;
  }

  async archive(scope: EcommerceStoreTransaction, listingId: string): Promise<void> {
    const key = listingKey(scope, listingId);
    await scope.manager.query(
      `UPDATE ecommerce_listings SET archived_at=clock_timestamp(), version=version+1, updated_at=clock_timestamp()
       WHERE business_id=$1 AND store_id=$2 AND id=$3`,
      key,
    );
    await scope.manager.query(
      `UPDATE ecommerce_variants SET is_active=false
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND is_active`,
      key,
    );
  }

  async selectSnapshot(
    scope: EcommerceStoreTransaction,
    listingId: string,
    listingVersion: string,
    publicationId: string | null,
    slug: string | null,
  ): Promise<string> {
    await scope.manager.query(
      `UPDATE ecommerce_listings SET current_publication_id=$4, published_slug=$5, version=$6, updated_at=clock_timestamp()
       WHERE business_id=$1 AND store_id=$2 AND id=$3`,
      [...listingKey(scope, listingId), publicationId, slug, listingVersion],
    );
    const [row]: { revision: string }[] = await scope.manager.query(
      `WITH advanced AS (
         UPDATE ecommerce_stores SET catalog_revision=catalog_revision+1 WHERE business_id=$1 AND id=$2
         RETURNING catalog_revision
       ) SELECT catalog_revision::text AS revision FROM advanced`,
      [scope.businessId, scope.store.id],
    );
    return row.revision;
  }

  async recordResult(
    scope: EcommerceStoreTransaction,
    result: EcommercePublicationRequestDto,
    previous: ListingPublicationState,
    slug: string | null,
  ): Promise<void> {
    const key = listingKey(scope, result.listingId);
    await scope.manager.query(
      `INSERT INTO ecommerce_publication_requests
         (business_id,store_id,listing_id,id,actor_id,listing_version,request_key,state,publication_id,catalog_revision)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [...key, result.id, scope.actorId, result.listingVersion, result.requestKey,
        result.status, result.publicationId, result.catalogRevision],
    );
    const event = result.status === 'published' ? 'listing.published' : 'listing.withdrawn';
    await scope.manager.query(
      `INSERT INTO ecommerce_outbox (business_id,store_id,event_type,aggregate_id,effect_key,revision,payload)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [scope.businessId, scope.store.id, event, result.listingId, result.id, result.catalogRevision,
        JSON.stringify({
          schemaVersion: 1,
          listingId: result.listingId,
          listingVersion: result.listingVersion,
          catalogRevision: result.catalogRevision,
          publicationId: result.status === 'published' ? result.publicationId : null,
          previousPublicationId: previous.currentPublicationId,
          slug,
          previousSlug: previous.publishedSlug,
        })],
    );
  }

  async request(
    scope: EcommerceStoreTransaction, listingId: string, id: string,
  ): Promise<EcommercePublicationRequestDto> {
    const [row]: EcommercePublicationRequestDto[] = await scope.manager.query(
      `SELECT id, id AS "publicationRequestId", business_id AS "businessId", store_id AS "storeId",
         listing_id AS "listingId", request_key AS "requestKey", state AS status, listing_version::text AS "listingVersion",
         publication_id AS "publicationId", catalog_revision::text AS "catalogRevision", error_code AS "errorCode"
       FROM ecommerce_publication_requests
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND id=$4 AND actor_id=$5`,
      [...listingKey(scope, listingId), id, scope.actorId],
    );
    if (!row) throw new NotFoundException('business:resource_not_found');
    return row;
  }
}
