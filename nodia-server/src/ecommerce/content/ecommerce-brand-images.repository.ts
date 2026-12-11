import type { EcommerceBrandImageDto } from '../dto/ecommerce-storefront-content.dto.js';
import type { StorefrontImageDto } from '../dto/storefront-bootstrap.dto.js';
import type { EcommerceTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { EcommerceStore } from '../entities/ecommerce-store.entity.js';

interface BrandImageRow extends EcommerceBrandImageDto {
  objectKey: string;
  byte_size: number;
  sha256: string;
}

export function unavailableBrandImage(fields?: Record<string, string>) {
  return ecommerceError(404, 'BRAND_IMAGE_NOT_FOUND', 'brand_image_unavailable', fields);
}

export function storefrontImage({ path, altText, width, height }: BrandImageRow): StorefrontImageDto {
  return { path, altText, width, height };
}

export function readEcommerceBrandImages(
  { manager, businessId }: EcommerceTransaction,
  store: Pick<EcommerceStore, 'id' | 'base_currency' | 'state'>,
  filters: { ids?: readonly string[]; cursor?: string; limit: number },
) {
  if (store.base_currency !== 'CLP' || (store.state !== 'active' && store.state !== 'paused')) {
    return Promise.resolve<BrandImageRow[]>([]);
  }
  return manager.query<BrandImageRow[]>(`
    SELECT derivative.id, derivative.object_key AS "objectKey", derivative.byte_size, derivative.sha256,
      derivative.width, derivative.height, link.alt_text AS "altText",
      '/media/' || derivative.id::text || '/' || derivative.sha256 AS path, candidate.title AS "listingTitle"
    FROM ecommerce_media_derivatives derivative
    JOIN ecommerce_publication_media link ON link.business_id=derivative.business_id
      AND link.store_id=derivative.store_id AND link.listing_id=derivative.listing_id
      AND link.derivative_id=derivative.id AND link.rendition=derivative.rendition
    JOIN ecommerce_public_listings candidate ON candidate.business_id=link.business_id AND candidate.store_id=link.store_id
      AND candidate.listing_id=link.listing_id AND candidate.publication_id=link.publication_id
    JOIN ecommerce_listings listing ON listing.business_id=candidate.business_id AND listing.store_id=candidate.store_id
      AND listing.id=candidate.listing_id AND listing.current_publication_id=candidate.publication_id
      AND listing.archived_at IS NULL
    WHERE derivative.business_id=$1 AND derivative.store_id=$2
      AND derivative.state='ready' AND derivative.rendition='web' AND derivative.mime_type='image/jpeg'
      AND ($3::uuid[] IS NULL OR derivative.id=ANY($3))
      AND ($4::uuid IS NULL OR derivative.id>$4)
      AND EXISTS (
        SELECT 1 FROM ecommerce_public_variants variant
        JOIN products sku ON sku.business_id=variant.business_id AND sku.id=variant.product_id
        WHERE variant.business_id=candidate.business_id AND variant.store_id=candidate.store_id
          AND variant.listing_id=candidate.listing_id AND variant.publication_id=candidate.publication_id
          AND sku.is_active AND sku.is_publish
          AND (CASE WHEN sku.is_offer_enabled THEN sku.offer_price ELSE sku.sale_price END) BETWEEN 0 AND 2147483647
      )
    ORDER BY derivative.id
    LIMIT $5
  `, [businessId, store.id, filters.ids ?? null, filters.cursor ?? null, filters.limit]);
}
