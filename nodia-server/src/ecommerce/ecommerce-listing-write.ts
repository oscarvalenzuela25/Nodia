import { randomUUID } from 'node:crypto';
import type { CreateEcommerceListingDto } from './dto/ecommerce-listing.dto.js';
import type { EcommerceStoreTransaction } from './ecommerce-authority.service.js';
import { EcommerceListing } from './entities/ecommerce-listing.entity.js';
import { EcommerceVariantValue } from './entities/ecommerce-variant-value.entity.js';
import type { EcommerceListingGraph } from './ecommerce-listing-policy.js';

export async function persistEcommerceListing(
  { manager, businessId, store }: EcommerceStoreTransaction,
  dto: CreateEcommerceListingDto,
  graph: EcommerceListingGraph,
  current?: EcommerceListing,
): Promise<string> {
  const listingId = current?.id ?? randomUUID();
  const scope = { business_id: businessId, store_id: store.id };
  const listing = manager.getRepository(EcommerceListing);
  const fields = {
    slug: dto.slug,
    title: dto.title,
    summary: dto.summary ?? null,
    description_markdown: dto.descriptionMarkdown ?? null,
    seo_title: dto.seoTitle ?? null,
    seo_description: dto.seoDescription ?? null,
  };

  const key = [businessId, store.id, listingId];
  if (current) {
    await listing.update({ ...scope, id: listingId }, {
      ...fields, version: () => 'version + 1', updated_at: () => 'clock_timestamp()',
    });
    // Clear live unique slots before restoring the new order. Archived rows keep old references intact.
    await manager.query(
      `UPDATE ecommerce_variants SET archived_at=transaction_timestamp(), is_active=false
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND archived_at IS NULL`,
      key,
    );
    await manager.query(
      `UPDATE ecommerce_option_values SET archived_at=transaction_timestamp()
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND archived_at IS NULL`,
      key,
    );
    await manager.query(
      `UPDATE ecommerce_listing_options SET archived_at=transaction_timestamp()
       WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND archived_at IS NULL`,
      key,
    );
  } else {
    await listing.insert({ ...scope, ...fields, id: listingId });
  }

  if (graph.options.length) {
    const options = graph.options.map(({ id, name, normalizedName, position }) => ({
      id, name, normalized_name: normalizedName, position,
    }));
    const values = graph.options.flatMap(option => option.values.map(value => ({
      id: value.id, option_id: option.id, label: value.label, normalized_value: value.normalizedValue,
      position: value.position,
    })));
    await manager.query(
      `INSERT INTO ecommerce_listing_options (business_id,store_id,listing_id,id,name,normalized_name,position)
       SELECT $1,$2,$3,incoming.id,incoming.name,incoming.normalized_name,incoming.position
       FROM jsonb_to_recordset($4::jsonb) AS incoming(id uuid,name text,normalized_name text,position smallint)
       ON CONFLICT (id) DO UPDATE SET name=excluded.name, normalized_name=excluded.normalized_name,
         position=excluded.position, archived_at=NULL
       WHERE ecommerce_listing_options.business_id=$1 AND ecommerce_listing_options.store_id=$2
         AND ecommerce_listing_options.listing_id=$3`,
      [...key, JSON.stringify(options)],
    );
    await manager.query(
      `INSERT INTO ecommerce_option_values (business_id,store_id,listing_id,option_id,id,label,normalized_value,position)
       SELECT $1,$2,$3,incoming.option_id,incoming.id,incoming.label,incoming.normalized_value,incoming.position
       FROM jsonb_to_recordset($4::jsonb)
         AS incoming(id uuid,option_id uuid,label text,normalized_value text,position smallint)
       ON CONFLICT (id) DO UPDATE SET label=excluded.label, normalized_value=excluded.normalized_value,
         position=excluded.position, archived_at=NULL
       WHERE ecommerce_option_values.business_id=$1 AND ecommerce_option_values.store_id=$2
         AND ecommerce_option_values.listing_id=$3 AND ecommerce_option_values.option_id=excluded.option_id`,
      [...key, JSON.stringify(values)],
    );
  }

  const variants = graph.variants.map(variant => ({
    id: variant.id, product_id: variant.productId, combination_key: variant.combinationKey,
    position: variant.position, is_active: variant.isActive, weight_grams: variant.weightGrams,
    length_mm: variant.dimensionsMm?.length ?? null, width_mm: variant.dimensionsMm?.width ?? null,
    height_mm: variant.dimensionsMm?.height ?? null,
  }));
  await manager.query(
    `INSERT INTO ecommerce_variants (
       business_id,store_id,listing_id,id,product_id,combination_key,position,
       is_active,weight_grams,length_mm,width_mm,height_mm
     )
     SELECT $1,$2,$3,incoming.id,incoming.product_id,incoming.combination_key,incoming.position,
       incoming.is_active,incoming.weight_grams,incoming.length_mm,incoming.width_mm,incoming.height_mm
     FROM jsonb_to_recordset($4::jsonb)
       AS incoming(id uuid,product_id bigint,combination_key text,position smallint,
         is_active boolean,weight_grams int,length_mm int,width_mm int,height_mm int)
     ON CONFLICT (id) DO UPDATE SET position=excluded.position, is_active=excluded.is_active,
       weight_grams=excluded.weight_grams, length_mm=excluded.length_mm,
       width_mm=excluded.width_mm, height_mm=excluded.height_mm, archived_at=NULL
     WHERE ecommerce_variants.business_id=$1 AND ecommerce_variants.store_id=$2
       AND ecommerce_variants.listing_id=$3 AND ecommerce_variants.product_id=excluded.product_id
       AND ecommerce_variants.combination_key=excluded.combination_key`,
    [...key, JSON.stringify(variants)],
  );

  const newSelections = graph.variants.filter(variant => variant.create).flatMap(variant =>
    variant.values.map(value => ({
      ...scope, listing_id: listingId, variant_id: variant.id, option_id: value.optionId, option_value_id: value.valueId,
    })),
  );
  if (newSelections.length) await manager.getRepository(EcommerceVariantValue).insert(newSelections);
  return listingId;
}
