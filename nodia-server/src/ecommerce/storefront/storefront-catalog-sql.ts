import type { CatalogSort } from './catalog-query.js';

export const eligiblePrice = '(CASE WHEN sku.is_offer_enabled THEN sku.offer_price ELSE sku.sale_price END)';
export const visibleSku = `sku.is_active AND sku.is_publish AND ${eligiblePrice} BETWEEN 0 AND 2147483647`;
export const variantSku = 'JOIN products sku ON sku.business_id=variant.business_id AND sku.id=variant.product_id';
export const listingVariants = `variant.business_id=candidate.business_id AND variant.store_id=candidate.store_id
  AND variant.listing_id=candidate.listing_id AND variant.publication_id=candidate.publication_id`;
export const currentListing = `JOIN ecommerce_listings listing ON listing.business_id=candidate.business_id
  AND listing.store_id=candidate.store_id AND listing.id=candidate.listing_id
  AND listing.current_publication_id=candidate.publication_id AND listing.archived_at IS NULL`;
export const listingPublication = `JOIN ecommerce_catalog_publications publication ON publication.business_id=candidate.business_id
  AND publication.store_id=candidate.store_id AND publication.listing_id=candidate.listing_id
  AND publication.id=candidate.publication_id AND publication.snapshot_schema=1`;
export const visibleListing = `EXISTS (
  SELECT 1 FROM ecommerce_public_variants variant ${variantSku} WHERE ${listingVariants} AND ${visibleSku}
)`;
export const categoryVariant = `member.business_id=variant.business_id
  AND member.store_id=variant.store_id AND member.product_id=variant.product_id AND member.category_id=$3::uuid`;
export const categoryMembership = `EXISTS (
  SELECT 1 FROM ecommerce_public_variants variant ${variantSku}
  JOIN ecommerce_product_category_members member ON ${categoryVariant}
  WHERE ${listingVariants} AND ${visibleSku}
)`;
export const imageSource = `FROM ecommerce_publication_media link
  JOIN ecommerce_media_derivatives derivative ON derivative.business_id=link.business_id
    AND derivative.store_id=link.store_id AND derivative.listing_id=link.listing_id
    AND derivative.id=link.derivative_id AND derivative.rendition=link.rendition AND derivative.state='ready'`;
export const approvedImage = `link.business_id=candidate.business_id AND link.store_id=candidate.store_id
  AND link.listing_id=candidate.listing_id AND link.publication_id=candidate.publication_id AND link.rendition='web'`;
export const imageFields = `'/media/' || derivative.id::text || '/' || derivative.sha256 AS path,
  link.alt_text AS "altText", derivative.width, derivative.height`;
export const coverJoin = `LEFT JOIN LATERAL (
  SELECT ${imageFields} ${imageSource}
  WHERE ${approvedImage}
  ORDER BY link.position LIMIT 1
) cover ON true`;
export const priceJoin = `CROSS JOIN LATERAL (
  SELECT min(${eligiblePrice})::text AS amount, coalesce(min(${eligiblePrice})<>max(${eligiblePrice}), false) AS varies
  FROM ecommerce_public_variants variant ${variantSku}
  WHERE ${listingVariants} AND ${visibleSku}
) price`;

export const ordered: Record<CatalogSort, string> = {
  title: 'candidate.title_sort COLLATE "C", candidate.listing_id',
  newest: 'candidate.published_at DESC, candidate.listing_id',
  relevance: 'candidate.rank DESC, candidate.title_sort COLLATE "C", candidate.listing_id',
};
export const seek: Record<CatalogSort, string> = {
  title: '(candidate.title_sort COLLATE "C", candidate.listing_id) > (input.after_title, input.after_id)',
  newest: `(candidate.published_at<input.after_time OR
    (candidate.published_at=input.after_time AND candidate.listing_id>input.after_id))`,
  relevance: `(-candidate.rank, candidate.title_sort COLLATE "C", candidate.listing_id)
    > (-input.after_rank, input.after_title, input.after_id)`,
};
export const utcTimestamp = `'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'`;
