import { Injectable, NotFoundException } from '@nestjs/common';
import { isProductMeasurementUnit } from '../product/product-measurement-unit.js';
import type {
  EcommerceListingDetailDto, EcommerceListingOptionDto, EcommerceListingPageDto, EcommerceListingSummaryDto,
  EcommerceListingVariantDto, EcommerceSkuCandidatesPageDto, EcommerceVariantValueDto,
  ListEcommerceListingsDto, ListEcommerceSkuCandidatesDto,
} from './dto/ecommerce-listing.dto.js';
import type { EcommerceStoreTransaction } from './ecommerce-authority.service.js';
import { projectEcommerceSku, type EcommerceSkuRow } from './ecommerce-catalog-price.js';
import { ecommerceError } from './ecommerce-errors.js';
import { EcommerceListing } from './entities/ecommerce-listing.entity.js';

const skuFields = `sku.id::text AS id, sku.name, sku.code, sku.measurement_unit,
  sku.is_active, sku.is_publish, sku.track_stock, sku.allow_zero_stock_sales,
  sku.sale_price, sku.is_offer_enabled, sku.offer_price, link.id AS "linkedVariantId"`;
const activeSkuLink = `LEFT JOIN ecommerce_variants link ON link.business_id=sku.business_id
  AND link.store_id=$2 AND link.product_id=sku.id AND link.is_active`;

type ListingSummaryRow = Pick<EcommerceListing,
  'id' | 'business_id' | 'store_id' | 'version' | 'slug' | 'title' | 'archived_at'
>;

type CatalogVariantRow = EcommerceSkuRow & {
  variantId: string;
  listingId: string;
  variantActive: boolean;
  weightGrams: number | null;
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
};

function summary(listing: ListingSummaryRow, variants: CatalogVariantRow[], currency: string | null): EcommerceListingSummaryDto {
  const active = variants.filter(variant => variant.variantActive);
  const reasons = new Set(active.flatMap(variant => projectEcommerceSku(variant, currency).reasonCodes));
  if (!active.length) reasons.add('NO_ACTIVE_VARIANTS');
  return {
    id: listing.id,
    businessId: listing.business_id,
    storeId: listing.store_id,
    version: listing.version,
    slug: listing.slug,
    title: listing.title,
    state: listing.archived_at ? 'archived' : 'draft',
    variantCount: variants.length,
    reasonCodes: [...reasons].sort(),
  };
}

@Injectable()
export class EcommerceListingRepository {
  async candidates(scope: EcommerceStoreTransaction, query: ListEcommerceSkuCandidatesDto): Promise<EcommerceSkuCandidatesPageDto> {
    const limit = query.limit ?? 25;
    const rows: EcommerceSkuRow[] = await scope.manager.query(
      `SELECT ${skuFields}
       FROM products sku
       ${activeSkuLink}
       WHERE sku.business_id=$1 AND ($3::bigint IS NULL OR sku.id>$3)
         AND ($4::text='' OR strpos(lower(sku.name),lower($4))>0
           OR strpos(lower(sku.code),lower($4))>0 OR strpos(lower(sku.barcode),lower($4))>0)
       ORDER BY sku.id
       LIMIT $5`,
      [scope.businessId, scope.store.id, query.cursor ?? null, query.q ?? '', limit + 1],
    );
    const items = rows.slice(0, limit).map(row => projectEcommerceSku(row, scope.store.base_currency));
    return { items, nextCursor: rows.length > limit ? rows[limit - 1].id : null };
  }

  async list(scope: EcommerceStoreTransaction, query: ListEcommerceListingsDto): Promise<EcommerceListingPageDto> {
    const limit = query.limit ?? 25;
    const rows: ListingSummaryRow[] = await scope.manager.query(
      `SELECT listing.id, listing.business_id, listing.store_id, listing.version,
         listing.slug, listing.title, listing.archived_at
       FROM ecommerce_listings listing
       WHERE listing.business_id=$1 AND listing.store_id=$2
         AND ($3::uuid IS NULL OR listing.id>$3)
         AND ($4::text IS NULL OR (listing.archived_at IS NULL)=($4='draft'))
         AND ($5::text='' OR strpos(lower(listing.title),lower($5))>0 OR strpos(listing.slug,lower($5))>0 OR EXISTS (
           SELECT 1 FROM ecommerce_variants variant
           JOIN products sku ON sku.business_id=variant.business_id AND sku.id=variant.product_id
           WHERE variant.business_id=listing.business_id AND variant.store_id=listing.store_id
             AND variant.listing_id=listing.id AND variant.archived_at IS NULL
             AND (strpos(lower(sku.name),lower($5))>0 OR strpos(lower(sku.code),lower($5))>0
               OR strpos(lower(sku.barcode),lower($5))>0)
         ))
       ORDER BY listing.id
       LIMIT $6`,
      [scope.businessId, scope.store.id, query.cursor ?? null, query.status ?? null, query.q ?? '', limit + 1],
    );
    const page = rows.slice(0, limit);
    if (!page.length) return { items: [], nextCursor: null };

    const variants = await this.variants(scope, page.map(row => row.id));
    const byListing = new Map<string, CatalogVariantRow[]>();
    for (const variant of variants) {
      const group = byListing.get(variant.listingId) ?? [];
      group.push(variant);
      byListing.set(variant.listingId, group);
    }
    return {
      items: page.map(listing => summary(listing, byListing.get(listing.id) ?? [], scope.store.base_currency)),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async requireListing(scope: EcommerceStoreTransaction, id: string, lock = false): Promise<EcommerceListing> {
    const listing = await scope.manager.getRepository(EcommerceListing).findOne({
      where: { id, business_id: scope.businessId, store_id: scope.store.id },
      ...(lock ? { lock: { mode: 'pessimistic_write' } } : {}),
    });
    if (!listing) throw new NotFoundException('business:resource_not_found');
    return listing;
  }

  async detail(scope: EcommerceStoreTransaction, listing: EcommerceListing): Promise<EcommerceListingDetailDto> {
    const options = await this.options(scope, listing.id);
    const variants = await this.variants(scope, [listing.id]);
    const values = await this.variantValues(scope, listing.id, variants.map(variant => variant.variantId));
    const currency = scope.store.base_currency;
    return {
      ...summary(listing, variants, currency),
      summary: listing.summary,
      descriptionMarkdown: listing.description_markdown,
      seoTitle: listing.seo_title,
      seoDescription: listing.seo_description,
      options,
      variants: variants.map((variant): EcommerceListingVariantDto => ({
        id: variant.variantId,
        productId: variant.id,
        values: values.get(variant.variantId) ?? [],
        isActive: variant.variantActive,
        weightGrams: variant.weightGrams,
        dimensionsMm: variant.lengthMm !== null && variant.widthMm !== null && variant.heightMm !== null
          ? { length: variant.lengthMm, width: variant.widthMm, height: variant.heightMm }
          : null,
        product: projectEcommerceSku(variant, currency),
      })),
    };
  }

  async lockSkus(scope: EcommerceStoreTransaction, productIds: readonly string[]): Promise<void> {
    const ids = [...new Set(productIds)];
    const rows: { id: string; measurement_unit: unknown }[] = await scope.manager.query(
      `SELECT id::text, measurement_unit
       FROM products
       WHERE business_id=$1 AND id=ANY($2::bigint[])
       ORDER BY products.id FOR UPDATE`,
      [scope.businessId, ids],
    );
    if (rows.length !== ids.length) throw new NotFoundException('business:resource_not_found');
    if (rows.some(row => !isProductMeasurementUnit(row.measurement_unit))) {
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', {
        variants: 'business:ecommerce.invalid_input',
      });
    }
  }

  private variants(scope: EcommerceStoreTransaction, listingIds: readonly string[]): Promise<CatalogVariantRow[]> {
    return scope.manager.query(
      `SELECT ${skuFields}, variant.id AS "variantId", variant.listing_id AS "listingId",
         variant.is_active AS "variantActive", variant.weight_grams AS "weightGrams",
         variant.length_mm AS "lengthMm", variant.width_mm AS "widthMm", variant.height_mm AS "heightMm"
       FROM ecommerce_variants variant
       JOIN products sku ON sku.business_id=variant.business_id AND sku.id=variant.product_id
       ${activeSkuLink}
       WHERE variant.business_id=$1 AND variant.store_id=$2 AND variant.listing_id=ANY($3::uuid[])
         AND variant.archived_at IS NULL
       ORDER BY variant.listing_id, variant.position, variant.id`,
      [scope.businessId, scope.store.id, listingIds],
    );
  }

  private async options(scope: EcommerceStoreTransaction, listingId: string): Promise<EcommerceListingOptionDto[]> {
    const rows: { id: string; name: string; valueId: string; label: string }[] = await scope.manager.query(
      `SELECT option.id, option.name, value.id AS "valueId", value.label
       FROM ecommerce_listing_options option
       JOIN ecommerce_option_values value ON value.business_id=option.business_id AND value.store_id=option.store_id
         AND value.listing_id=option.listing_id AND value.option_id=option.id AND value.archived_at IS NULL
       WHERE option.business_id=$1 AND option.store_id=$2 AND option.listing_id=$3 AND option.archived_at IS NULL
       ORDER BY option.position, value.position`,
      [scope.businessId, scope.store.id, listingId],
    );
    const options = new Map<string, EcommerceListingOptionDto>();
    for (const { id, name, valueId, label } of rows) {
      const option = options.get(id) ?? { id, name, values: [] };
      option.values.push({ id: valueId, label });
      options.set(id, option);
    }
    return [...options.values()];
  }

  private async variantValues(
    scope: EcommerceStoreTransaction,
    listingId: string,
    variantIds: readonly string[],
  ): Promise<Map<string, EcommerceVariantValueDto[]>> {
    const rows: (EcommerceVariantValueDto & { variantId: string })[] = await scope.manager.query(
      `SELECT variant_id AS "variantId", option_id AS "optionId", option_value_id AS "valueId"
       FROM ecommerce_variant_values
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND variant_id=ANY($4::uuid[])
       ORDER BY option_id`,
      [scope.businessId, scope.store.id, listingId, variantIds],
    );
    const values = new Map<string, EcommerceVariantValueDto[]>();
    for (const { variantId, optionId, valueId } of rows) {
      const group = values.get(variantId) ?? [];
      group.push({ optionId, valueId });
      values.set(variantId, group);
    }
    return values;
  }
}
