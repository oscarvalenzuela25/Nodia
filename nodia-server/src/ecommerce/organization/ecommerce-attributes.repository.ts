import { Injectable } from '@nestjs/common';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { OptionValue, OrganizationAttributeValue, UsedTerm } from './attribute-policy.js';
import type { EcommerceAttributeDefinitionDto, EcommerceAttributeMappingDto, QuantityUnit } from './organization.dto.js';
import { organizationScope } from './organization-publication.js';

interface AttributeState {
  draftVersion: string;
  publishedVersion: string | null;
}

interface ManualRow {
  definitionId: string;
  variantId: string | null;
  termId: string | null;
  amount: string | null;
  unit: QuantityUnit | null;
}

const definitionFields = `id uuid,key text,label text,type text,scope text,"isVisible" boolean,
  "isFilterable" boolean,position smallint`;
const termFields = `"definitionId" uuid,id uuid,key text,label text,position smallint`;

@Injectable()
export class EcommerceAttributesRepository {
  async state(scope: EcommerceStoreTransaction): Promise<AttributeState> {
    const [row]: AttributeState[] = await scope.manager.query(
      `SELECT draft_version::text AS "draftVersion", published_version::text AS "publishedVersion"
       FROM ecommerce_attribute_state WHERE business_id=$1 AND store_id=$2`, organizationScope(scope),
    );
    return row ?? { draftVersion: '0', publishedVersion: null };
  }

  async definitions(scope: EcommerceStoreTransaction): Promise<EcommerceAttributeDefinitionDto[]> {
    return scope.manager.query(
      `SELECT definition.id, definition.key, definition.label, definition.kind AS type, definition.scope,
         definition.is_visible AS "isVisible", definition.is_filterable AS "isFilterable",
         coalesce(terms.records,'[]'::jsonb) AS terms
       FROM ecommerce_attribute_definitions definition
       LEFT JOIN LATERAL (
         SELECT jsonb_agg(jsonb_build_object('id',term.id,'key',term.key,'label',term.label)
           ORDER BY term.position,term.id) AS records
         FROM ecommerce_attribute_terms term WHERE term.business_id=definition.business_id
           AND term.store_id=definition.store_id AND term.definition_id=definition.id
       ) terms ON true
       WHERE definition.business_id=$1 AND definition.store_id=$2 ORDER BY definition.position,definition.id`,
      organizationScope(scope),
    );
  }

  usage(scope: EcommerceStoreTransaction): Promise<UsedTerm[]> {
    return scope.manager.query(
      `SELECT definition_id AS "definitionId", term_id AS "termId"
       FROM ecommerce_attribute_values WHERE business_id=$1 AND store_id=$2
       UNION
       SELECT definition_id, term_id
       FROM ecommerce_attribute_option_mappings WHERE business_id=$1 AND store_id=$2`,
      organizationScope(scope),
    );
  }

  async summary(scope: EcommerceStoreTransaction) {
    return {
      businessId: scope.businessId, storeId: scope.store.id, ...await this.state(scope),
      definitions: await this.definitions(scope),
    };
  }

  async replaceDefinitions(scope: EcommerceStoreTransaction, definitions: readonly EcommerceAttributeDefinitionDto[]) {
    const key = organizationScope(scope);
    const rows = definitions.map(({ terms: _terms, ...definition }, index) => ({ ...definition, position: index + 1 }));
    const terms = definitions.flatMap((definition) =>
      definition.terms.map((term, index) => ({ ...term, definitionId: definition.id, position: index + 1 })));
    await scope.manager.query(
      `DELETE FROM ecommerce_attribute_definitions WHERE business_id=$1 AND store_id=$2 AND NOT id=ANY($3::uuid[])`,
      [...key, rows.map(row => row.id)],
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_attribute_definitions
         (business_id,store_id,id,key,label,kind,scope,is_visible,is_filterable,position)
       SELECT $1,$2,id,key,label,type,scope,"isVisible","isFilterable",position
       FROM jsonb_to_recordset($3::jsonb) AS data(${definitionFields})
       ON CONFLICT (business_id,store_id,id) DO UPDATE SET key=EXCLUDED.key,label=EXCLUDED.label,kind=EXCLUDED.kind,
         scope=EXCLUDED.scope,is_visible=EXCLUDED.is_visible,is_filterable=EXCLUDED.is_filterable,position=EXCLUDED.position`,
      [...key, JSON.stringify(rows)],
    );
    const data = JSON.stringify(terms);
    await scope.manager.query(
      `DELETE FROM ecommerce_attribute_terms term WHERE term.business_id=$1 AND term.store_id=$2 AND NOT EXISTS (
         SELECT 1 FROM jsonb_to_recordset($3::jsonb) AS data(${termFields})
         WHERE data."definitionId"=term.definition_id AND data.id=term.id
       )`, [...key, data],
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_attribute_terms (business_id,store_id,definition_id,id,key,label,position)
       SELECT $1,$2,"definitionId",id,key,label,position FROM jsonb_to_recordset($3::jsonb) AS data(${termFields})
       ON CONFLICT (business_id,store_id,definition_id,id) DO UPDATE
       SET key=EXCLUDED.key,label=EXCLUDED.label,position=EXCLUDED.position`, [...key, data],
    );
  }

  async advanceDraft(scope: EcommerceStoreTransaction): Promise<string> {
    const [{ draftVersion }]: { draftVersion: string }[] = await scope.manager.query(
      `INSERT INTO ecommerce_attribute_state (business_id,store_id,draft_version)
       VALUES ($1,$2,1) ON CONFLICT (store_id) DO UPDATE SET draft_version=ecommerce_attribute_state.draft_version+1
       RETURNING draft_version::text AS "draftVersion"`, organizationScope(scope),
    );
    return draftVersion;
  }

  async listing(scope: EcommerceStoreTransaction, listingId: string) {
    const key = [...organizationScope(scope), listingId];
    const values: ManualRow[] = await scope.manager.query(
      `SELECT definition_id AS "definitionId", variant_id AS "variantId", term_id AS "termId", amount, unit
       FROM ecommerce_attribute_values WHERE business_id=$1 AND store_id=$2 AND listing_id=$3
       ORDER BY definition_id,variant_id`, key,
    );
    const mappings: EcommerceAttributeMappingDto[] = await scope.manager.query(
      `SELECT definition_id AS "definitionId", option_id AS "optionId",
         jsonb_agg(jsonb_build_object('valueId',value_id,'termId',term_id) ORDER BY value_id) AS terms
       FROM ecommerce_attribute_option_mappings WHERE business_id=$1 AND store_id=$2 AND listing_id=$3
       GROUP BY definition_id,option_id ORDER BY definition_id,option_id`, key,
    );
    return {
      businessId: scope.businessId, storeId: scope.store.id, ...await this.state(scope), listingId,
      values: values.map(({ definitionId, variantId, termId, amount, unit }) => termId
        ? { definitionId, variantId, termId } : { definitionId, variantId, amount, unit }),
      mappings,
    };
  }

  async sources(scope: EcommerceStoreTransaction, listingId: string) {
    const key = [...organizationScope(scope), listingId];
    const variants: { id: string }[] = await scope.manager.query(
      `SELECT id FROM ecommerce_variants WHERE business_id=$1 AND store_id=$2 AND listing_id=$3 AND archived_at IS NULL`, key,
    );
    const options: OptionValue[] = await scope.manager.query(
      `SELECT value.option_id AS "optionId", value.id AS "valueId"
       FROM ecommerce_option_values value JOIN ecommerce_listing_options option ON option.business_id=value.business_id
         AND option.store_id=value.store_id AND option.listing_id=value.listing_id AND option.id=value.option_id
       WHERE value.business_id=$1 AND value.store_id=$2 AND value.listing_id=$3
         AND value.archived_at IS NULL AND option.archived_at IS NULL`, key,
    );
    return { variantIds: variants.map(variant => variant.id), options };
  }

  async replaceListing(
    scope: EcommerceStoreTransaction, listingId: string, values: readonly OrganizationAttributeValue[],
    mappings: readonly EcommerceAttributeMappingDto[],
  ) {
    const key = [...organizationScope(scope), listingId];
    await scope.manager.query(
      `DELETE FROM ecommerce_attribute_values WHERE business_id=$1 AND store_id=$2 AND listing_id=$3`, key,
    );
    await scope.manager.query(
      `DELETE FROM ecommerce_attribute_option_mappings WHERE business_id=$1 AND store_id=$2 AND listing_id=$3`, key,
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_attribute_values
         (business_id,store_id,listing_id,definition_id,variant_id,term_id,amount,unit,quantity_key,quantity_label)
       SELECT $1,$2,$3,"definitionId","variantId","termId",amount,unit,"quantityKey","quantityLabel"
       FROM jsonb_to_recordset($4::jsonb) AS value(
         "definitionId" uuid,"variantId" uuid,"termId" uuid,amount text,unit text,"quantityKey" text,"quantityLabel" text
       )`, [...key, JSON.stringify(values)],
    );
    const terms = mappings.flatMap(({ definitionId, optionId, terms }) =>
      terms.map(term => ({ definitionId, optionId, ...term })));
    await scope.manager.query(
      `INSERT INTO ecommerce_attribute_option_mappings
         (business_id,store_id,listing_id,definition_id,option_id,value_id,term_id)
       SELECT $1,$2,$3,"definitionId","optionId","valueId","termId"
       FROM jsonb_to_recordset($4::jsonb) AS map("definitionId" uuid,"optionId" uuid,"valueId" uuid,"termId" uuid)`,
      [...key, JSON.stringify(terms)],
    );
  }

  async publish(scope: EcommerceStoreTransaction, version: string) {
    const key = organizationScope(scope);
    const [{ invalid }]: { invalid: boolean }[] = await scope.manager.query(
      `SELECT EXISTS (
         SELECT 1 FROM ecommerce_attribute_option_mappings entry
         JOIN ecommerce_option_values value ON value.business_id=entry.business_id AND value.store_id=entry.store_id
           AND value.listing_id=entry.listing_id AND value.option_id=entry.option_id AND value.id=entry.value_id
         JOIN ecommerce_listing_options option ON option.business_id=value.business_id AND option.store_id=value.store_id
           AND option.listing_id=value.listing_id AND option.id=value.option_id
         JOIN ecommerce_listings listing ON listing.business_id=entry.business_id AND listing.store_id=entry.store_id
           AND listing.id=entry.listing_id
         JOIN ecommerce_attribute_definitions definition ON definition.business_id=entry.business_id
           AND definition.store_id=entry.store_id AND definition.id=entry.definition_id
         WHERE entry.business_id=$1 AND entry.store_id=$2 AND listing.archived_at IS NULL AND definition.is_visible
           AND (value.archived_at IS NOT NULL OR option.archived_at IS NOT NULL)
       ) AS invalid`, key,
    );
    if (invalid) throw ecommerceError(409, 'ATTRIBUTE_MAPPING_INVALID', 'attribute_mapping_invalid');
    await scope.manager.query(
      `DELETE FROM ecommerce_public_attribute_definitions WHERE business_id=$1 AND store_id=$2`, key,
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_public_attribute_definitions
         (business_id,store_id,definition_id,key,label,kind,scope,position,is_filterable)
       SELECT business_id,store_id,id,key,label,kind,scope,position,is_filterable FROM ecommerce_attribute_definitions
       WHERE business_id=$1 AND store_id=$2 AND is_visible`, key,
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_attribute_public_assignments
         (business_id,store_id,definition_id,listing_id,variant_id,value_key,label)
       SELECT entry.business_id,entry.store_id,entry.definition_id,entry.listing_id,entry.variant_id,
         coalesce(term.key,entry.quantity_key), coalesce(term.label,entry.quantity_label)
       FROM ecommerce_attribute_values entry
       JOIN ecommerce_public_attribute_definitions definition ON definition.business_id=entry.business_id
         AND definition.store_id=entry.store_id AND definition.definition_id=entry.definition_id
       JOIN ecommerce_listings listing ON listing.business_id=entry.business_id AND listing.store_id=entry.store_id
         AND listing.id=entry.listing_id AND listing.archived_at IS NULL
       LEFT JOIN ecommerce_attribute_terms term ON term.business_id=entry.business_id AND term.store_id=entry.store_id
         AND term.definition_id=entry.definition_id AND term.id=entry.term_id
       WHERE entry.business_id=$1 AND entry.store_id=$2`, key,
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_attribute_public_mappings
         (business_id,store_id,definition_id,listing_id,option_id,value_id,value_key,label)
       SELECT entry.business_id,entry.store_id,entry.definition_id,entry.listing_id,entry.option_id,entry.value_id,
         term.key,term.label
       FROM ecommerce_attribute_option_mappings entry
       JOIN ecommerce_public_attribute_definitions definition ON definition.business_id=entry.business_id
         AND definition.store_id=entry.store_id AND definition.definition_id=entry.definition_id
       JOIN ecommerce_listings listing ON listing.business_id=entry.business_id AND listing.store_id=entry.store_id
         AND listing.id=entry.listing_id AND listing.archived_at IS NULL
       JOIN ecommerce_attribute_terms term ON term.business_id=entry.business_id AND term.store_id=entry.store_id
         AND term.definition_id=entry.definition_id AND term.id=entry.term_id
       WHERE entry.business_id=$1 AND entry.store_id=$2`, key,
    );
    await scope.manager.query(
      `UPDATE ecommerce_attribute_state SET published_version=$3 WHERE business_id=$1 AND store_id=$2`, [...key, version],
    );
  }
}
