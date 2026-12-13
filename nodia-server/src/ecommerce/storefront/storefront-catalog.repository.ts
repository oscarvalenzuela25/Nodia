import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { catalogPageSize, type CatalogPosition, type CatalogQuery } from './catalog-query.js';
import {
  approvedImage, categoryMembership, coverJoin, currentListing, eligiblePrice, imageFields, imageSource,
  listingPublication, ordered, priceJoin, seek, utcTimestamp, variantSku, visibleListing, visibleSku,
} from './storefront-catalog-sql.js';
import { storefrontDiscoveryQuery } from './storefront-discovery-query.js';
import type {
  CatalogAttributeKind, CatalogScope, PublicCatalogAttribute, PublicCatalogCollection, PublicCatalogFacet, PublicCatalogImage,
} from './storefront-catalog.types.js';

interface CatalogListingRow {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  titleSort: string;
  publishedAt: string;
  rank: number;
  price: string | null;
  hasPriceRange: boolean;
  cover: PublicCatalogImage | null;
  variantId?: string | null;
  collectionPosition?: number | null;
}

interface CatalogDiscoveryRow {
  accepted: boolean;
  total: number;
  facets: (PublicCatalogFacet & { kind: CatalogAttributeKind })[];
  items: CatalogListingRow[];
}

interface CatalogCategoryRow {
  id: string;
  slug: string;
  title: string;
  hasListings: boolean;
}

interface CatalogDetailRow {
  id: string;
  publicationId: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  options: unknown;
}

interface CatalogVariantRow {
  variantId: string;
  values: unknown;
  price: string;
  availability: 'in_stock' | 'out_of_stock' | 'unavailable' | 'unknown';
}

function keys(scope: Pick<CatalogScope, 'businessId' | 'storeId'>): [string, string] {
  return [scope.businessId, scope.storeId];
}

@Injectable()
export class StorefrontCatalogRepository {
  list(
    manager: EntityManager,
    scope: Pick<CatalogScope, 'businessId' | 'storeId' | 'currency'>,
    query: CatalogQuery,
    categoryId: string | null,
    after?: CatalogPosition,
    includeCover = true,
  ) {
    const mode = 'page' in query ? { sort: 'title' as const, q: null, limit: catalogPageSize, page: query.page } :
      { sort: query.sort, q: query.q ?? null, limit: query.limit, page: 1 };
    const [rank, title, publishedAt, id] = after ?? [null, null, null, null];
    return manager.query<CatalogListingRow[]>(`
      WITH input AS (
        SELECT CASE WHEN $4::text IS NOT NULL
          THEN plainto_tsquery('simple', ecommerce_fold_catalog_text($4::text)) END AS terms,
          $5::uuid AS after_id, $6::text COLLATE "C" AS after_title,
          $7::timestamptz AS after_time, $8::double precision AS after_rank
      ), candidates AS (
        SELECT candidate.*, COALESCE(ts_rank_cd(candidate.search_vector,input.terms),0)::double precision AS rank
        FROM ecommerce_public_listings candidate
        ${currentListing}
        CROSS JOIN input
        WHERE candidate.business_id=$1 AND candidate.store_id=$2 AND $11::boolean
          AND (input.terms IS NULL OR candidate.search_vector @@ input.terms)
          AND ${visibleListing} AND ($3::uuid IS NULL OR ${categoryMembership})
      ), selected AS (
        SELECT candidate.* FROM candidates candidate CROSS JOIN input
        WHERE input.after_id IS NULL OR ${seek[mode.sort]}
        ORDER BY ${ordered[mode.sort]}
        LIMIT $9 OFFSET $10::bigint
      )
      SELECT candidate.listing_id AS id, candidate.slug, candidate.title, publication.snapshot->>'summary' AS summary,
        candidate.title_sort AS "titleSort", to_char(candidate.published_at AT TIME ZONE 'UTC',${utcTimestamp}) AS "publishedAt",
        candidate.rank, price.amount AS price, price.varies AS "hasPriceRange",
        ${includeCover ? 'row_to_json(cover)' : 'NULL'} AS cover
      FROM selected candidate
      ${listingPublication}
      ${priceJoin}
      ${includeCover ? coverJoin : ''}
      ORDER BY ${ordered[mode.sort]}
    `, [...keys(scope), categoryId, mode.q, id, title, publishedAt, rank, mode.limit + 1,
      ((BigInt(mode.page) - 1n) * BigInt(catalogPageSize)).toString(), scope.currency === 'CLP']);
  }

  async discover(
    manager: EntityManager, scope: CatalogScope, query: CatalogQuery, categoryId: string | null,
    collectionId: string | null, after?: CatalogPosition,
  ): Promise<CatalogDiscoveryRow> {
    const mode = 'page' in query ? { sort: 'title' as const, q: null, limit: catalogPageSize, page: query.page } :
      { sort: query.sort, q: query.q ?? null, limit: query.limit, page: 1 };
    const [rank, title, publishedAt, id, position = null] = after ?? [null, null, null, null];
    const [result] = await manager.query<CatalogDiscoveryRow[]>(storefrontDiscoveryQuery(mode.sort, collectionId !== null), [
      ...keys(scope), categoryId, mode.q, id, title, publishedAt, rank, mode.limit + 1,
      ((BigInt(mode.page) - 1n) * BigInt(catalogPageSize)).toString(), scope.currency === 'CLP',
      collectionId, position, JSON.stringify(Object.fromEntries(query.filters ?? [])),
    ]);
    return result;
  }

  async find(manager: EntityManager, scope: CatalogScope, slug: string): Promise<CatalogDetailRow | undefined> {
    if (scope.currency !== 'CLP') return undefined;
    const [listing] = await manager.query<CatalogDetailRow[]>(`
      SELECT candidate.listing_id AS id, candidate.publication_id AS "publicationId", candidate.slug, candidate.title,
        publication.snapshot->>'summary' AS summary, publication.snapshot->>'descriptionMarkdown' AS description,
        publication.snapshot->>'seoTitle' AS "seoTitle", publication.snapshot->>'seoDescription' AS "seoDescription",
        publication.snapshot->'options' AS options
      FROM ecommerce_catalog_slug_aliases alias
      JOIN ecommerce_public_listings candidate ON candidate.business_id=alias.business_id
        AND candidate.store_id=alias.store_id AND candidate.listing_id=alias.resource_id
      ${currentListing}
      ${listingPublication}
      WHERE alias.business_id=$1 AND alias.store_id=$2 AND alias.resource_type='listing' AND alias.slug=$3
        AND ${visibleListing}
    `, [...keys(scope), slug]);
    return listing;
  }

  variants(manager: EntityManager, scope: CatalogScope, listing: CatalogDetailRow) {
    return manager.query<CatalogVariantRow[]>(`
      SELECT variant.variant_id AS "variantId", frozen.value->'values' AS values, ${eligiblePrice}::text AS price,
        CASE WHEN NOT sku.track_stock OR sku.stock IS NULL THEN 'unknown'
          WHEN sku.stock > 0 THEN 'in_stock' ELSE 'out_of_stock' END AS availability
      FROM ecommerce_public_variants variant ${variantSku}
      JOIN ecommerce_catalog_publications publication ON publication.business_id=variant.business_id
        AND publication.store_id=variant.store_id AND publication.listing_id=variant.listing_id
        AND publication.id=variant.publication_id
      JOIN LATERAL jsonb_array_elements(publication.snapshot->'variants') frozen(value)
        ON frozen.value->>'id'=variant.variant_id::text
      WHERE variant.business_id=$1 AND variant.store_id=$2 AND variant.listing_id=$3 AND variant.publication_id=$4
        AND ${visibleSku}
      ORDER BY variant.position,variant.variant_id
    `, [...keys(scope), listing.id, listing.publicationId]);
  }

  images(manager: EntityManager, scope: CatalogScope, listing: CatalogDetailRow) {
    return manager.query<PublicCatalogImage[]>(`
      SELECT ${imageFields} ${imageSource}
      WHERE link.business_id=$1 AND link.store_id=$2 AND link.listing_id=$3 AND link.publication_id=$4 AND link.rendition='web'
      ORDER BY link.position
    `, [...keys(scope), listing.id, listing.publicationId]);
  }

  async visibleImage(
    manager: EntityManager,
    scope: Pick<CatalogScope, 'businessId' | 'storeId' | 'currency'>,
    derivativeId: string,
    digest: string,
  ): Promise<{ objectKey: string; byteSize: number } | undefined> {
    if (scope.currency !== 'CLP') return undefined;
    const [image] = await manager.query<{ objectKey: string; byteSize: number }[]>(`
      SELECT image.* FROM ecommerce_public_listings candidate
      ${currentListing}
      ${listingPublication}
      CROSS JOIN LATERAL (
        SELECT derivative.object_key AS "objectKey", derivative.byte_size AS "byteSize"
        ${imageSource}
        WHERE ${approvedImage} AND derivative.id=$3 AND derivative.sha256=$4
          AND derivative.mime_type='image/jpeg'
      ) image
      WHERE candidate.business_id=$1 AND candidate.store_id=$2 AND ${visibleListing}
    `, [...keys(scope), derivativeId, digest]);
    return image;
  }

  categories(manager: EntityManager, scope: CatalogScope, slug?: string) {
    return manager.query<CatalogCategoryRow[]>(`
      SELECT category.id, category.slug, category.name AS title, $4::boolean AND EXISTS (
        SELECT 1 FROM ecommerce_product_category_members member
        JOIN ecommerce_public_variants variant ON variant.business_id=member.business_id
          AND variant.store_id=member.store_id AND variant.product_id=member.product_id
        ${variantSku}
        JOIN ecommerce_listings listing ON listing.business_id=variant.business_id AND listing.store_id=variant.store_id
          AND listing.id=variant.listing_id AND listing.current_publication_id=variant.publication_id
          AND listing.archived_at IS NULL
        WHERE member.business_id=category.business_id AND member.store_id=category.store_id
          AND member.category_id=category.id AND ${visibleSku}
      ) AS "hasListings"
      FROM ecommerce_categories category
      WHERE category.business_id=$1 AND category.store_id=$2 AND category.is_active
        AND ($3::text IS NULL OR EXISTS (
          SELECT 1 FROM ecommerce_catalog_slug_aliases alias
          WHERE alias.business_id=category.business_id AND alias.store_id=category.store_id
            AND alias.resource_type='category' AND alias.slug=$3 AND alias.resource_id=category.id
        ))
      ORDER BY ecommerce_fold_catalog_text(category.name) COLLATE "C",category.id
    `, [...keys(scope), slug ?? null, scope.currency === 'CLP']);
  }

  collections(manager: EntityManager, scope: CatalogScope, slug?: string) {
    return manager.query<PublicCatalogCollection[]>(`
      SELECT collection.collection_id AS id,collection.slug,collection.title,collection.description,
        $4::boolean AND EXISTS (
          SELECT 1 FROM ecommerce_public_collection_members member
          JOIN ecommerce_public_listings candidate ON candidate.business_id=member.business_id
            AND candidate.store_id=member.store_id AND candidate.listing_id=member.listing_id
          ${currentListing}
          WHERE member.business_id=collection.business_id AND member.store_id=collection.store_id
            AND member.collection_id=collection.collection_id AND ${visibleListing}
        ) AS "hasListings"
      FROM ecommerce_public_collections collection
      WHERE collection.business_id=$1 AND collection.store_id=$2
        AND ($3::text IS NULL OR collection.slug=$3 OR EXISTS (
          SELECT 1 FROM ecommerce_public_collection_aliases alias
          WHERE alias.business_id=collection.business_id AND alias.store_id=collection.store_id
            AND alias.collection_id=collection.collection_id AND alias.slug=$3
        ))
      ORDER BY ecommerce_fold_catalog_text(collection.title) COLLATE "C",collection.collection_id
    `, [...keys(scope), slug ?? null, scope.currency === 'CLP']);
  }

  attributes(
    manager: EntityManager, scope: CatalogScope, listingId: string, variantIds: string[],
  ): Promise<(PublicCatalogAttribute & { variantId: string | null; kind: CatalogAttributeKind })[]> {
    return manager.query(`
      SELECT def.key,def.label,def.kind,value.label AS value,value.variant_id AS "variantId"
      FROM ecommerce_public_attribute_definitions def
      JOIN ecommerce_public_attribute_values value ON value.business_id=def.business_id
        AND value.store_id=def.store_id AND value.definition_id=def.definition_id
      WHERE def.business_id=$1 AND def.store_id=$2 AND value.listing_id=$3
        AND (value.variant_id IS NULL OR value.variant_id=ANY($4::uuid[]))
      ORDER BY def.position,def.key,value.variant_id
    `, [...keys(scope), listingId, variantIds]);
  }

  listingUrls(manager: EntityManager, scope: CatalogScope) {
    return manager.query<{ slug: string; lastModified: string }[]>(`
      SELECT candidate.slug,to_char(candidate.published_at AT TIME ZONE 'UTC',${utcTimestamp}) AS "lastModified"
      FROM ecommerce_public_listings candidate ${currentListing}
      WHERE candidate.business_id=$1 AND candidate.store_id=$2 AND $3::boolean AND ${visibleListing}
      ORDER BY candidate.slug COLLATE "C"
    `, [...keys(scope), scope.currency === 'CLP']);
  }
}
