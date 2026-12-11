import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { isUUID, validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { isProductMeasurementUnit } from '../../product/product-measurement-unit.js';
import { CreateEcommerceListingDto, type EcommerceListingDetailDto } from '../dto/ecommerce-listing.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { EcommerceListingRepository } from '../ecommerce-listing.repository.js';
import { prepareEcommerceListingGraph, type EcommerceListingGraph } from '../ecommerce-listing-policy.js';
import { persistEcommerceListing } from '../ecommerce-listing-write.js';
import type { ImportJob, ImportProposal, ResolvedTransferSku } from './catalog-import.repository.js';
import type { TransferGroup, TransferVariant } from './transfer-format.js';

interface LinkedSku {
  id: string;
  code: string | null;
  name: string;
  version: number;
  measurement_unit: string;
  listingId: string | null;
}

interface ExistingListing {
  id: string;
  version: string;
  slug: string;
  archived_at: Date | null;
}

type DraftSelection = CreateEcommerceListingDto['variants'][number]['values'][number];

const normalizeOption = (value: string) => value.normalize('NFC').toLowerCase().normalize('NFC');
const distinct = <T>(values: readonly T[]): T[] => [...new Set(values)];
const scopeIds = (scope: EcommerceStoreTransaction) => [scope.businessId, scope.store.id];

function reusedValues(
  selections: Map<string, Map<string, string>>,
  variant: TransferVariant,
  current?: EcommerceListingDetailDto,
): DraftSelection[] {
  return variant.options.map(({ name, value }) => {
    const optionKey = normalizeOption(name);
    const labels = selections.get(optionKey);
    const valueKey = normalizeOption(value);
    const oldOption = current?.options.find(option => normalizeOption(option.name) === optionKey);
    const oldValue = oldOption?.values.find(choice => normalizeOption(choice.label) === valueKey);
    return {
      ...(oldOption ? { optionId: oldOption.id } : { optionRef: optionKeyFor(selections, optionKey) }),
      ...(oldValue ? { valueId: oldValue.id } : { valueRef: optionKeyFor(labels, valueKey) }),
    };
  });
}

// The listing writer expects short local references. File labels themselves are never IDs.
function optionKeyFor(values: Map<string, unknown> | undefined, key: string): string {
  return String(values ? [...values.keys()].indexOf(key) : -1);
}

function combination(values: readonly { optionId: string; valueId: string }[]): string {
  return JSON.stringify(values.map(value => [value.optionId, value.valueId]).sort(([left], [right]) => left.localeCompare(right)));
}

function draftInput(
  scope: EcommerceStoreTransaction, proposal: ImportProposal, current?: EcommerceListingDetailDto,
): CreateEcommerceListingDto {
  const { group, skus } = proposal;
  const optionNames = new Map<string, string>();
  const selections = new Map<string, Map<string, string>>();
  for (const variant of group.variants) {
    for (const { name, value } of variant.options) {
      const key = normalizeOption(name);
      const labels = selections.get(key) ?? new Map<string, string>();
      if (!optionNames.has(key)) optionNames.set(key, name);
      const labelKey = normalizeOption(value);
      if (!labels.has(labelKey)) labels.set(labelKey, value);
      selections.set(key, labels);
    }
  }
  const options = [...selections].map(([key, choices], optionIndex) => {
    const oldOption = current?.options.find(option => normalizeOption(option.name) === key);
    return {
      ...(oldOption ? { id: oldOption.id } : { optionRef: String(optionIndex) }),
      name: optionNames.get(key)!,
      values: [...choices].map(([valueKey, label], valueIndex) => {
        const oldValue = oldOption?.values.find(value => normalizeOption(value.label) === valueKey);
        return { ...(oldValue ? { id: oldValue.id } : { valueRef: String(valueIndex) }), label };
      }),
    };
  });
  const variants = group.variants.map((variant, index) => {
    const productId = skus[index]?.productId;
    const values = reusedValues(selections, variant, current);
    const retained = values.flatMap(({ optionId, valueId }) => optionId && valueId ? [{ optionId, valueId }] : []);
    const expected = retained.length === values.length ? combination(retained) : undefined;
    const previous = expected === undefined ? undefined : current?.variants.find(
      item => item.productId === productId && combination(item.values) === expected,
    );
    const { lengthMm, widthMm, heightMm } = variant;
    const dimensionsMm = lengthMm && widthMm && heightMm ? { length: lengthMm, width: widthMm, height: heightMm } : undefined;
    return { id: previous?.id, productId, values, isActive: variant.active, weightGrams: variant.weightGrams, dimensionsMm };
  });
  const dto = plainToInstance(CreateEcommerceListingDto, {
    businessId: scope.businessId, slug: group.slug, title: group.title, summary: group.summary,
    descriptionMarkdown: group.descriptionMarkdown, seoTitle: group.seoTitle, seoDescription: group.seoDescription,
    options, variants,
  });
  if (validateSync(dto).length) throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  return dto;
}

function sameDraft(dto: CreateEcommerceListingDto, graph: EcommerceListingGraph, current: EcommerceListingDetailDto) {
  if (dto.slug !== current.slug || dto.title !== current.title || (dto.summary ?? null) !== current.summary ||
      (dto.descriptionMarkdown ?? null) !== current.descriptionMarkdown || (dto.seoTitle ?? null) !== current.seoTitle ||
      (dto.seoDescription ?? null) !== current.seoDescription ||
      graph.options.length !== current.options.length || graph.variants.length !== current.variants.length) return false;
  return graph.options.every((option, index) => {
    const previous = current.options[index];
    return option.id === previous.id && option.name === previous.name && option.values.length === previous.values.length &&
      option.values.every((value, valueIndex) =>
        value.id === previous.values[valueIndex].id && value.label === previous.values[valueIndex].label);
  }) && graph.variants.every((variant, index) => {
    const previous = current.variants[index];
    return variant.id === previous.id && variant.isActive === previous.isActive &&
      variant.weightGrams === previous.weightGrams &&
      variant.dimensionsMm?.length === previous.dimensionsMm?.length &&
      variant.dimensionsMm?.width === previous.dimensionsMm?.width &&
      variant.dimensionsMm?.height === previous.dimensionsMm?.height;
  });
}

function resolveSku(
  variant: TransferVariant, byId: ReadonlyMap<string, LinkedSku>, byCode: ReadonlyMap<string, LinkedSku[]>,
): { sku?: LinkedSku; code?: string } {
  if (variant.productId) {
    const sku = byId.get(variant.productId);
    if (!sku) return { code: 'SKU_NOT_FOUND' };
    if (variant.skuCode && variant.skuCode !== sku.code) return { code: 'SKU_MISMATCH' };
    return { sku };
  }
  const candidates = byCode.get(variant.skuCode ?? '') ?? [];
  if (candidates.length > 1) return { code: 'SKU_AMBIGUOUS' };
  return candidates.length ? { sku: candidates[0] } : { code: 'SKU_NOT_FOUND' };
}

type LinkRow = { external_key: string; listing_id: string; variant_id: string | null };

@Injectable()
export class CatalogImportListings {
  constructor(private readonly listings: EcommerceListingRepository) {}

  async plan(scope: EcommerceStoreTransaction, job: ImportJob, groups: TransferGroup[]): Promise<ImportProposal[]> {
    const variants = groups.flatMap(group => group.variants);
    const requestedIds = distinct(variants.map(variant => variant.productId).filter(isCatalogId));
    const requestedCodes = distinct(variants.flatMap(variant => variant.skuCode ? [variant.skuCode] : []));
    const skus: LinkedSku[] = await scope.manager.query(
      `SELECT sku.id::text,sku.code,sku.name,sku.version,sku.measurement_unit,variant.listing_id AS "listingId"
       FROM products sku LEFT JOIN ecommerce_variants variant
         ON (variant.business_id,variant.store_id,variant.product_id)=(sku.business_id,$2,sku.id)
           AND variant.is_active AND variant.archived_at IS NULL
       WHERE sku.business_id=$1 AND (sku.id=ANY($3::bigint[]) OR sku.code=ANY($4::varchar[]))
       ORDER BY sku.id`,
      [...scopeIds(scope), requestedIds, requestedCodes],
    );
    const byId = new Map(skus.map(sku => [sku.id, sku]));
    const byCode = new Map<string, LinkedSku[]>();
    for (const sku of skus) {
      if (!sku.code) continue;
      const matches = byCode.get(sku.code) ?? [];
      matches.push(sku);
      byCode.set(sku.code, matches);
    }
    const links: LinkRow[] = await scope.manager.query(
      `SELECT external_key,listing_id,variant_id FROM ecommerce_catalog_external_links
       WHERE (business_id,store_id,source_system,source_account_key)=($1,$2,$3,$4)
         AND record_kind='listing' AND external_key=ANY($5::varchar[])`,
      [...scopeIds(scope), job.format, job.source_account_key, groups.map(group => group.key)],
    );
    const linkedListings = new Map(links.map(link => [link.external_key, link.listing_id]));
    const localListingKeys = job.format === 'nodia_catalog_v1' && job.source_account_key === 'nodia'
      ? groups.map(group => group.key).filter(key => isUUID(key, '4')) : [];
    const existing: ExistingListing[] = await scope.manager.query(
      `SELECT id,version::text,slug,archived_at FROM ecommerce_listings
       WHERE (business_id,store_id)=($1,$2) AND (id=ANY($3::uuid[]) OR slug=ANY($4::varchar[]))`,
      [...scopeIds(scope), distinct([...links.map(link => link.listing_id), ...localListingKeys]), groups.map(group => group.slug)],
    );
    const byListing = new Map(existing.map(listing => [listing.id, listing]));
    const localKeys = new Set(localListingKeys);
    const slugs = new Map(existing.filter(listing => !listing.archived_at).map(listing => [listing.slug, listing]));
    const repeatedSlugs = new Map<string, number>();
    const claimedSkus = new Map<string, Set<string>>();
    const proposals = groups.map(group => {
      const referenced = linkedListings.get(group.key) ?? (localKeys.has(group.key) ? group.key : undefined);
      const listing = referenced ? byListing.get(referenced) : undefined;
      const matchingSlug = slugs.get(group.slug);
      if (group.currency !== scope.store.base_currency) group.issues.push({ code: 'CURRENCY_MISMATCH', field: 'currency' });
      if (listing?.archived_at) group.issues.push({ code: 'IMPORT_IDENTITY_CONFLICT', field: 'listing_key' });
      if (listing?.id === group.key && group.listingVersion && listing.version !== group.listingVersion) {
        group.issues.push({ code: 'IMPORT_REVIEW_CHANGED', field: 'listing_version' });
      }
      if (matchingSlug && matchingSlug.id !== listing?.id) group.issues.push({ code: 'SLUG_CONFLICT', field: 'slug' });
      if (group.slug) repeatedSlugs.set(group.slug, (repeatedSlugs.get(group.slug) ?? 0) + 1);
      const resolved = group.variants.map((variant): ResolvedTransferSku => {
        const { sku, code } = resolveSku(variant, byId, byCode);
        if (!sku) {
          group.issues.push({ code: code ?? 'SKU_NOT_FOUND', field: 'sku_code', line: variant.line });
          return { key: variant.key, skuCode: variant.skuCode, missing: code === 'SKU_NOT_FOUND' };
        }
        if (sku.listingId && sku.listingId !== listing?.id) {
          group.issues.push({ code: 'SKU_ALREADY_LINKED', field: 'sku_code', line: variant.line });
        }
        if (!isProductMeasurementUnit(sku.measurement_unit)) {
          group.issues.push({ code: 'INVALID_INPUT', field: 'product_id', line: variant.line });
        }
        if (variant.active) {
          const owners = claimedSkus.get(sku.id) ?? new Set<string>();
          if (owners.has(group.key)) group.issues.push({ code: 'SKU_DUPLICATE', field: 'sku_code', line: variant.line });
          owners.add(group.key);
          claimedSkus.set(sku.id, owners);
        }
        return { key: variant.key, productId: sku.id, skuCode: sku.code ?? undefined, name: sku.name, version: sku.version };
      });
      const proposal: ImportProposal = {
        group, skus: resolved, existingListing: listing ? { id: listing.id, version: listing.version } : undefined,
      };
      if (!group.issues.length) {
        try {
          prepareEcommerceListingGraph(draftInput(scope, proposal));
        } catch {
          group.issues.push({ code: 'VARIANT_COMBINATION_CONFLICT', field: 'options' });
        }
      }
      return proposal;
    });
    for (const proposal of proposals) {
      const { group, skus: resolved } = proposal;
      if ((repeatedSlugs.get(group.slug) ?? 0) > 1) group.issues.push({ code: 'SLUG_CONFLICT', field: 'slug' });
      if (resolved.some(sku => sku.productId && (claimedSkus.get(sku.productId)?.size ?? 0) > 1)) {
        group.issues.push({ code: 'SKU_DUPLICATE', field: 'sku_code' });
      }
    }
    return proposals;
  }

  async apply(scope: EcommerceStoreTransaction, job: ImportJob, proposal: ImportProposal) {
    const { group, skus, existingListing } = proposal;
    if (group.currency !== scope.store.base_currency) throw ecommerceError(409, 'CURRENCY_MISMATCH', 'import_review_changed');
    const listing = existingListing ? await this.listings.requireListing(scope, existingListing.id, true) : undefined;
    if (listing && (listing.archived_at || listing.version !== existingListing?.version)) {
      throw ecommerceError(409, 'IMPORT_REVIEW_CHANGED', 'import_review_changed');
    }
    const previous = listing ? await this.listings.detail(scope, listing) : undefined;
    const dto = draftInput(scope, proposal, previous);
    const graph = prepareEcommerceListingGraph(dto, previous);
    if (previous?.variants.some(variant => !graph.variants.some(item => item.id === variant.id))) {
      throw ecommerceError(409, 'IMPORT_IDENTITY_CONFLICT', 'import_identity_conflict');
    }

    const ids = distinct(dto.variants.map(variant => variant.productId));
    await this.listings.lockSkus(scope, ids);
    const observed: LinkedSku[] = await scope.manager.query(
      `SELECT id::text,code,version FROM products WHERE business_id=$1 AND id=ANY($2::bigint[])`,
      [scope.businessId, ids],
    );
    const current = new Map(observed.map(sku => [sku.id, sku]));
    if (skus.some(sku => {
      const actual = sku.productId ? current.get(sku.productId) : undefined;
      return !actual || actual.version !== sku.version || actual.code !== (sku.skuCode ?? null);
    })) throw ecommerceError(409, 'SKU_CHANGED', 'sku_changed');

    const reviewedCodes = distinct(group.variants.flatMap(variant =>
      !variant.productId && variant.skuCode ? [variant.skuCode] : []));
    if (reviewedCodes.length) {
      const currentCodes: { code: string; count: number }[] = await scope.manager.query(
        `SELECT code,count(*)::integer AS count FROM products WHERE business_id=$1 AND code=ANY($2::varchar[]) GROUP BY code`,
        [scope.businessId, reviewedCodes],
      );
      if (currentCodes.length !== reviewedCodes.length || currentCodes.some(item => item.count !== 1)) {
        throw ecommerceError(409, 'SKU_CHANGED', 'sku_changed');
      }
    }
    const targetId = listing && previous && sameDraft(dto, graph, previous)
      ? listing.id : await persistEcommerceListing(scope, dto, graph, listing);
    const result = await this.listings.requireListing(scope, targetId);
    await this.saveLinks(scope, job, proposal, targetId, graph);
    await writeEcommerceAudit(scope.manager, {
      businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
      action: 'import_listing', resourceType: 'listing', resourceId: targetId, version: result.version,
      changes: { importId: job.id, variantCount: graph.variants.length },
    });
    return { listingId: targetId, version: result.version };
  }

  private async saveLinks(
    scope: EcommerceStoreTransaction, job: ImportJob, proposal: ImportProposal, listingId: string, graph: EcommerceListingGraph,
  ) {
    const externalVariant = (variant: TransferVariant) => createHash('sha256')
      .update(JSON.stringify([proposal.group.key, variant.key])).digest('hex');
    const records = [
      { kind: 'listing', external: proposal.group.key, variant: null },
      ...proposal.group.variants.map((variant, index) => ({
        kind: 'variant', external: externalVariant(variant), variant: graph.variants[index].id,
      })),
    ];
    const [result]: { count: number }[] = await scope.manager.query(
      `WITH linked AS (
        INSERT INTO ecommerce_catalog_external_links
          (business_id,store_id,source_system,source_account_key,record_kind,external_key,listing_id,variant_id,last_import_id)
        SELECT $1,$2,$3,$4,item.kind,item.external,$5,item.variant,$6
        FROM jsonb_to_recordset($7::jsonb) AS item(kind varchar,external varchar,variant uuid)
        ON CONFLICT (store_id,source_system,source_account_key,record_kind,external_key)
        DO UPDATE SET last_import_id=excluded.last_import_id
        WHERE ecommerce_catalog_external_links.listing_id=excluded.listing_id
          AND ecommerce_catalog_external_links.variant_id IS NOT DISTINCT FROM excluded.variant_id
        RETURNING 1
      ) SELECT count(*)::integer AS count FROM linked`,
      [...scopeIds(scope), job.format, job.source_account_key, listingId, job.id, JSON.stringify(records)],
    );
    if (result.count !== records.length) throw ecommerceError(409, 'IMPORT_IDENTITY_CONFLICT', 'import_identity_conflict');
  }
}
