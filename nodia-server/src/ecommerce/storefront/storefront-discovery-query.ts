import type { CatalogSort } from './catalog-query.js';
import {
  categoryVariant, coverJoin, currentListing, eligiblePrice, listingPublication, listingVariants,
  ordered, priceJoin, seek, utcTimestamp, variantSku, visibleSku,
} from './storefront-catalog-sql.js';

const visibleOptionsPerFacet = 100;

export function storefrontDiscoveryQuery(sort: CatalogSort, collection: boolean): string {
  const order = collection ? 'candidate.collection_position, candidate.listing_id' : ordered[sort];
  const position = collection
    ? '(candidate.collection_position,candidate.listing_id) > (input.after_position,input.after_id)'
    : seek[sort];
  return `
    WITH input AS (
      SELECT CASE WHEN $4::text IS NOT NULL
        THEN plainto_tsquery('simple', ecommerce_fold_catalog_text($4::text)) END AS terms,
        $5::uuid AS after_id, $6::text COLLATE "C" AS after_title,
        $7::timestamptz AS after_time, $8::double precision AS after_rank,
        $12::uuid AS collection_id, $13::integer AS after_position, $14::jsonb AS filters
    ), definitions AS MATERIALIZED (
      SELECT definition_id, key, label, kind, scope, position
      FROM ecommerce_public_attribute_definitions
      WHERE business_id=$1 AND store_id=$2 AND is_filterable
    ), requested_options AS (
      SELECT criterion.key, option.value_key
      FROM input CROSS JOIN LATERAL jsonb_each(input.filters) criterion(key, options_json)
      CROSS JOIN LATERAL jsonb_array_elements_text(criterion.options_json) option(value_key)
    ), selections AS MATERIALIZED (
      SELECT def.definition_id, requested.value_key, option.label, def.scope
      FROM requested_options requested
      JOIN definitions def ON def.key=requested.key
      JOIN LATERAL (
        SELECT value.label FROM ecommerce_public_attribute_values value
        WHERE value.business_id=$1 AND value.store_id=$2 AND value.definition_id=def.definition_id
          AND value.value_key=requested.value_key
        ORDER BY value.label COLLATE "C" LIMIT 1
      ) option ON true
    ), selected_definitions AS (
      SELECT DISTINCT definition_id,scope FROM selections
    ), criteria AS (
      SELECT (SELECT count(*) FROM selections) = (SELECT count(*) FROM requested_options) AS accepted,
        count(*)::int AS required, coalesce(bool_or(scope='variant'), false) AS variant_filter
      FROM selected_definitions
    ), candidates AS MATERIALIZED (
      SELECT candidate.business_id,candidate.store_id,candidate.listing_id,candidate.publication_id,
        candidate.slug,candidate.title,candidate.title_sort,candidate.published_at,member.position AS collection_position,
        coalesce(ts_rank_cd(candidate.search_vector,input.terms),0)::double precision AS rank
      FROM ecommerce_public_listings candidate
      ${currentListing}
      CROSS JOIN input CROSS JOIN criteria
      LEFT JOIN ecommerce_public_collection_members member ON member.business_id=candidate.business_id
        AND member.store_id=candidate.store_id AND member.collection_id=input.collection_id
        AND member.listing_id=candidate.listing_id
      WHERE criteria.accepted AND candidate.business_id=$1 AND candidate.store_id=$2 AND $11::boolean
        AND (input.terms IS NULL OR candidate.search_vector @@ input.terms)
        AND (input.collection_id IS NULL OR member.listing_id IS NOT NULL)
    ), skus AS MATERIALIZED (
      SELECT candidate.listing_id,variant.variant_id,${eligiblePrice} AS price
      FROM candidates candidate
      JOIN ecommerce_public_variants variant ON ${listingVariants}
      ${variantSku}
      WHERE ${visibleSku} AND ($3::uuid IS NULL OR EXISTS (
        SELECT 1 FROM ecommerce_product_category_members member WHERE ${categoryVariant}
      ))
    ), sku_values AS MATERIALIZED (
      SELECT sku.listing_id,sku.variant_id,value.definition_id,value.value_key,value.label
      FROM skus sku
      JOIN ecommerce_public_attribute_values value ON value.business_id=$1 AND value.store_id=$2
        AND value.listing_id=sku.listing_id AND (value.variant_id IS NULL OR value.variant_id=sku.variant_id)
      JOIN definitions def ON def.definition_id=value.definition_id
    ), matched_definitions AS MATERIALIZED (
      SELECT DISTINCT value.listing_id,value.variant_id,value.definition_id
      FROM sku_values value
      JOIN selections selection ON selection.definition_id=value.definition_id AND selection.value_key=value.value_key
    ), sku_matches AS MATERIALIZED (
      SELECT sku.*,coalesce(matched.definitions,0) AS matched
      FROM skus sku LEFT JOIN (
        SELECT listing_id,variant_id,count(*)::int AS definitions
        FROM matched_definitions GROUP BY listing_id,variant_id
      ) matched USING (listing_id,variant_id)
    ), matched_listings AS MATERIALIZED (
      SELECT sku.listing_id,min(sku.price)::text AS price,
        min(sku.price)<>max(sku.price) AS varies,
        CASE WHEN count(*)=1 THEN min(sku.variant_id::text) END AS variant_id
      FROM sku_matches sku CROSS JOIN criteria
      WHERE sku.matched=criteria.required GROUP BY sku.listing_id
    ), option_counts AS (
      SELECT value.definition_id,value.value_key,min(value.label COLLATE "C") AS label,
        count(DISTINCT value.listing_id) FILTER (WHERE
          sku.matched - (own_match.definition_id IS NOT NULL)::int =
          criteria.required - (own_selection.definition_id IS NOT NULL)::int)::int AS count,
        false AS selected
      FROM sku_values value JOIN sku_matches sku USING (listing_id,variant_id)
      CROSS JOIN criteria
      LEFT JOIN selected_definitions own_selection ON own_selection.definition_id=value.definition_id
      LEFT JOIN matched_definitions own_match ON own_match.listing_id=value.listing_id
        AND own_match.variant_id=value.variant_id AND own_match.definition_id=value.definition_id
      GROUP BY value.definition_id,value.value_key
      UNION ALL SELECT definition_id,value_key,label,0,true FROM selections
    ), options AS (
      SELECT definition_id,value_key,min(label COLLATE "C") AS label,max(count) AS count,bool_or(selected) AS selected
      FROM option_counts GROUP BY definition_id,value_key
    ), bounded_options AS (
      SELECT options.*, row_number() OVER (
        PARTITION BY definition_id ORDER BY selected, ecommerce_fold_catalog_text(label) COLLATE "C",value_key
      ) AS ordinal
      FROM options
    ), facets AS (
      SELECT def.key,def.label,def.kind,def.position,
        jsonb_agg(jsonb_build_object('value',option.value_key,'label',option.label,'count',option.count)
          ORDER BY ecommerce_fold_catalog_text(option.label) COLLATE "C",option.value_key) AS options
      FROM bounded_options option JOIN definitions def USING (definition_id)
      WHERE option.ordinal<=${visibleOptionsPerFacet} OR option.selected
      GROUP BY def.definition_id,def.key,def.label,def.kind,def.position
    ), selected AS (
      SELECT candidate.*,matched.price,matched.varies,matched.variant_id
      FROM candidates candidate JOIN matched_listings matched USING (listing_id)
      CROSS JOIN input
      WHERE input.after_id IS NULL OR ${position}
      ORDER BY ${order} LIMIT $9 OFFSET $10::bigint
    ), items AS (
      SELECT row_number() OVER (ORDER BY ${order}) AS ordinal, candidate.listing_id AS id,candidate.slug,candidate.title,
        publication.snapshot->>'summary' AS summary, candidate.title_sort AS "titleSort", candidate.rank,
        to_char(candidate.published_at AT TIME ZONE 'UTC',${utcTimestamp}) AS "publishedAt",
        candidate.collection_position AS "collectionPosition", row_to_json(cover) AS cover,
        CASE WHEN criteria.variant_filter THEN candidate.price ELSE price.amount END AS price,
        CASE WHEN criteria.variant_filter THEN candidate.varies ELSE price.varies END AS "hasPriceRange",
        CASE WHEN criteria.variant_filter THEN candidate.variant_id END AS "variantId"
      FROM selected candidate
      ${listingPublication}
      CROSS JOIN criteria
      ${priceJoin}
      ${coverJoin}
    )
    SELECT criteria.accepted,(SELECT count(*)::int FROM matched_listings) AS total,
      coalesce((SELECT jsonb_agg(to_jsonb(facet)-'position' ORDER BY facet.position,facet.key) FROM facets facet),'[]') AS facets,
      coalesce((SELECT jsonb_agg(to_jsonb(item)-'ordinal' ORDER BY item.ordinal) FROM items item),'[]') AS items
    FROM criteria
  `;
}
