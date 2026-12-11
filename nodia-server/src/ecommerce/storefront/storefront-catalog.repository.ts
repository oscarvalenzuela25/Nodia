import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { catalogPageSize, type CatalogPosition, type CatalogQuery, type CatalogSort } from './catalog-query.js';
import type { CatalogScope, PublicCatalogImage } from './storefront-catalog.types.js';

const eligiblePrice = '(CASE WHEN sku.is_offer_enabled THEN sku.offer_price ELSE sku.sale_price END)';
const visibleSku = `sku.is_active AND sku.is_publish AND ${eligiblePrice} BETWEEN 0 AND 2147483647`;
const variantSku = 'JOIN products sku ON sku.business_id=variant.business_id AND sku.id=variant.product_id';
const listingVariants = `variant.business_id=candidate.business_id AND variant.store_id=candidate.store_id
  AND variant.listing_id=candidate.listing_id AND variant.publication_id=candidate.publication_id`;
const currentListing = `JOIN ecommerce_listings listing ON listing.business_id=candidate.business_id
  AND listing.store_id=candidate.store_id AND listing.id=candidate.listing_id
  AND listing.current_publication_id=candidate.publication_id AND listing.archived_at IS NULL`;
const listingPublication = `JOIN ecommerce_catalog_publications publication ON publication.business_id=candidate.business_id
  AND publication.store_id=candidate.store_id AND publication.listing_id=candidate.listing_id
  AND publication.id=candidate.publication_id AND publication.snapshot_schema=1`;
const visibleListing = `EXISTS (
  SELECT 1 FROM ecommerce_public_variants variant ${variantSku} WHERE ${listingVariants} AND ${visibleSku}
)`;
const categoryMembership = `EXISTS (
  SELECT 1 FROM ecommerce_public_variants variant ${variantSku}
  JOIN ecommerce_product_category_members member ON member.business_id=variant.business_id
    AND member.store_id=variant.store_id AND member.product_id=variant.product_id
  WHERE ${listingVariants} AND ${visibleSku} AND member.category_id=$3::uuid
)`;
const imageSource = `FROM ecommerce_publication_media link
  JOIN ecommerce_media_derivatives derivative ON derivative.business_id=link.business_id
    AND derivative.store_id=link.store_id AND derivative.listing_id=link.listing_id
    AND derivative.id=link.derivative_id AND derivative.rendition=link.rendition AND derivative.state='ready'`;
const approvedImage = `link.business_id=candidate.business_id AND link.store_id=candidate.store_id
  AND link.listing_id=candidate.listing_id AND link.publication_id=candidate.publication_id AND link.rendition='web'`;
const imageFields = `'/media/' || derivative.id::text || '/' || derivative.sha256 AS path,
  link.alt_text AS "altText", derivative.width, derivative.height`;

const ordered: Record<CatalogSort, string> = {
  title: 'candidate.title_sort COLLATE "C", candidate.listing_id',
  newest: 'candidate.published_at DESC, candidate.listing_id',
  relevance: 'candidate.rank DESC, candidate.title_sort COLLATE "C", candidate.listing_id',
};
const seek: Record<CatalogSort, string> = {
  title: '(candidate.title_sort COLLATE "C", candidate.listing_id) > (input.after_title, input.after_id)',
  newest: `(candidate.published_at<input.after_time OR
    (candidate.published_at=input.after_time AND candidate.listing_id>input.after_id))`,
  relevance: `(-candidate.rank, candidate.title_sort COLLATE "C", candidate.listing_id)
    > (-input.after_rank, input.after_title, input.after_id)`,
};

const utcTimestamp = `'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'`;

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
      CROSS JOIN LATERAL (
        SELECT min(${eligiblePrice})::text AS amount, coalesce(min(${eligiblePrice})<>max(${eligiblePrice}), false) AS varies
        FROM ecommerce_public_variants variant ${variantSku}
        WHERE ${listingVariants} AND ${visibleSku}
      ) price
      ${includeCover ? `LEFT JOIN LATERAL (
        SELECT ${imageFields} ${imageSource}
        WHERE ${approvedImage}
        ORDER BY link.position LIMIT 1
      ) cover ON true` : ''}
      ORDER BY ${ordered[mode.sort]}
    `, [...keys(scope), categoryId, mode.q, id, title, publishedAt, rank, mode.limit + 1,
      ((BigInt(mode.page) - 1n) * BigInt(catalogPageSize)).toString(), scope.currency === 'CLP']);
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

  listingUrls(manager: EntityManager, scope: CatalogScope) {
    return manager.query<{ slug: string; lastModified: string }[]>(`
      SELECT candidate.slug,to_char(candidate.published_at AT TIME ZONE 'UTC',${utcTimestamp}) AS "lastModified"
      FROM ecommerce_public_listings candidate ${currentListing}
      WHERE candidate.business_id=$1 AND candidate.store_id=$2 AND $3::boolean AND ${visibleListing}
      ORDER BY candidate.slug COLLATE "C"
    `, [...keys(scope), scope.currency === 'CLP']);
  }
}
