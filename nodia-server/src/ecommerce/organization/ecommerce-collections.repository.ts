import { Injectable } from '@nestjs/common';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type { ListEcommerceCollectionsDto, SaveEcommerceCollectionDto } from './organization.dto.js';
import { organizationScope } from './organization-publication.js';

export interface CollectionSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  version: string;
  state: 'draft' | 'published' | 'archived';
  publication: { version: string; slug: string } | null;
}

export interface CollectionMember {
  listingId: string;
  title: string;
  position: number;
  eligible: boolean;
}

const summary = `
  SELECT collection.id, collection.slug, collection.title, collection.description, collection.version::text,
    CASE WHEN collection.archived_at IS NOT NULL THEN 'archived'
      WHEN revision.version IS NOT NULL THEN 'published' ELSE 'draft' END AS state,
    CASE WHEN revision.version IS NOT NULL
      THEN jsonb_build_object('version', revision.version::text, 'slug', revision.slug) END AS publication
  FROM ecommerce_collections collection
  LEFT JOIN ecommerce_collection_revisions revision ON revision.business_id=collection.business_id
    AND revision.store_id=collection.store_id AND revision.collection_id=collection.id AND revision.version=collection.published_version
  WHERE collection.business_id=$1 AND collection.store_id=$2`;

@Injectable()
export class EcommerceCollectionsRepository {
  async page(scope: EcommerceStoreTransaction, { q, limit, cursor }: ListEcommerceCollectionsDto) {
    const size = Number(limit ?? 24);
    const rows: CollectionSummary[] = await scope.manager.query(
      `${summary}
         AND ($3::uuid IS NULL OR collection.id>$3)
         AND ($4::text IS NULL OR strpos(ecommerce_fold_catalog_text(collection.title), ecommerce_fold_catalog_text($4))>0
          OR strpos(collection.slug, ecommerce_fold_catalog_text($4))>0)
       ORDER BY collection.id LIMIT $5`,
      [...organizationScope(scope), cursor ?? null, q?.trim() || null, size + 1],
    );
    const items = rows.slice(0, size);
    const nextCursor = rows.length > size ? items[items.length - 1].id : null;
    return { businessId: scope.businessId, storeId: scope.store.id, items, nextCursor };
  }

  async requireCollection(scope: EcommerceStoreTransaction, id: string): Promise<CollectionSummary> {
    const [collection]: CollectionSummary[] = await scope.manager.query(
      summary + ' AND collection.id=$3', [...organizationScope(scope), id],
    );
    if (!collection) throw ecommerceError(404, 'COLLECTION_NOT_FOUND', 'collection_not_found');
    return collection;
  }

  async detail(scope: EcommerceStoreTransaction, collection: CollectionSummary) {
    return {
      businessId: scope.businessId, storeId: scope.store.id, ...collection,
      members: await this.members(scope, collection.id),
    };
  }

  async canCreate(scope: EcommerceStoreTransaction, limit: number): Promise<boolean> {
    const [{ count }]: { count: number }[] = await scope.manager.query(
      `SELECT count(*)::int AS count FROM ecommerce_collections WHERE business_id=$1 AND store_id=$2 AND archived_at IS NULL`,
      organizationScope(scope),
    );
    return count < limit;
  }

  async ensureSlug(scope: EcommerceStoreTransaction, slug: string, id?: string) {
    const [{ exists }]: { exists: boolean }[] = await scope.manager.query(
      `SELECT EXISTS (
          SELECT 1 FROM ecommerce_collections WHERE business_id=$1 AND store_id=$2 AND slug=$3
            AND id IS DISTINCT FROM $4::uuid
          UNION ALL
          SELECT 1 FROM ecommerce_public_collection_aliases WHERE business_id=$1 AND store_id=$2 AND slug=$3
            AND collection_id IS DISTINCT FROM $4::uuid
       )`, [...organizationScope(scope), slug, id ?? null],
    );
    if (exists) throw ecommerceError(409, 'COLLECTION_SLUG_CONFLICT', 'collection_slug_conflict');
  }

  async ensureMembers(scope: EcommerceStoreTransaction, memberIds: string[]) {
    const [{ count }]: { count: number }[] = await scope.manager.query(
      `SELECT count(*)::int AS count FROM ecommerce_listings
       WHERE business_id=$1 AND store_id=$2 AND id=ANY($3::uuid[])`,
      [...organizationScope(scope), memberIds],
    );
    if (count !== memberIds.length) throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  }

  async save(scope: EcommerceStoreTransaction, { id, slug, title, description, memberIds }: SaveEcommerceCollectionDto & { id: string }) {
    const key = [...organizationScope(scope), id];
    await scope.manager.query(
      `INSERT INTO ecommerce_collections (business_id,store_id,id,slug,title,description)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (business_id,store_id,id) DO UPDATE SET slug=EXCLUDED.slug,title=EXCLUDED.title,
         description=EXCLUDED.description,version=ecommerce_collections.version+1`,
      [...key, slug, title, description],
    );
    await scope.manager.query(
      'DELETE FROM ecommerce_collection_members WHERE business_id=$1 AND store_id=$2 AND collection_id=$3', key,
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_collection_members (business_id,store_id,collection_id,listing_id,position)
       SELECT $1,$2,$3,item.id,item.position FROM unnest($4::uuid[]) WITH ORDINALITY item(id,position)`,
      [...key, memberIds],
    );
    return this.requireCollection(scope, id);
  }

  async ensurePublishable(scope: EcommerceStoreTransaction, collection: CollectionSummary) {
    const key = [...organizationScope(scope), collection.id];
    const [{ canonical }]: { canonical: boolean }[] = await scope.manager.query(
      `SELECT EXISTS (SELECT 1 FROM ecommerce_store_domains WHERE business_id=$1 AND store_id=$2
        AND is_canonical AND state='active') AS canonical`,
      organizationScope(scope),
    );
    const { state } = scope.store;
    const allowed = scope.reference
      ? scope.reference.activeStoreId === scope.store.id && state === 'draft' && !canonical
      : canonical && (state === 'active' || state === 'paused');
    if (!allowed) throw ecommerceError(409, 'STORE_NOT_READY', 'publication_store_not_ready');
    // Match SKU writers' ascending lock order before advancing the shared catalog revision.
    await scope.manager.query(
      `SELECT product.id FROM products product
       WHERE product.business_id=$1 AND product.id IN (
         SELECT variant.product_id FROM ecommerce_public_variants variant
         JOIN ecommerce_collection_members member ON member.business_id=variant.business_id AND member.store_id=variant.store_id
           AND member.listing_id=variant.listing_id
         WHERE member.business_id=$1 AND member.store_id=$2 AND member.collection_id=$3
       ) ORDER BY product.id FOR UPDATE OF product`, key,
    );
    if (!(await this.members(scope, collection.id)).some(member => member.eligible)) {
      throw ecommerceError(409, 'COLLECTION_PUBLICATION_EMPTY', 'collection_publication_empty');
    }
  }

  async publish(scope: EcommerceStoreTransaction, collection: CollectionSummary, version: string) {
    const key = [...organizationScope(scope), collection.id];
    await scope.manager.query(
      `INSERT INTO ecommerce_public_collection_aliases (business_id,store_id,collection_id,slug)
       VALUES ($1,$2,$3,$4) ON CONFLICT (store_id,slug) DO NOTHING`,
      [...key, collection.slug],
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_collection_revisions (business_id,store_id,collection_id,version,slug,title,description)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [...key, version, collection.slug, collection.title, collection.description],
    );
    await scope.manager.query(
      `INSERT INTO ecommerce_collection_revision_members (business_id,store_id,collection_id,version,listing_id,position)
       SELECT business_id,store_id,collection_id,$4,listing_id,position FROM ecommerce_collection_members
       WHERE business_id=$1 AND store_id=$2 AND collection_id=$3`,
      [...key, version],
    );
    await scope.manager.query(
      `UPDATE ecommerce_collections SET version=$4,published_version=$4
       WHERE business_id=$1 AND store_id=$2 AND id=$3`, [...key, version],
    );
  }

  async removePublication(scope: EcommerceStoreTransaction, id: string, version: string, archive: boolean) {
    await scope.manager.query(
      `UPDATE ecommerce_collections SET version=$4,published_version=NULL,
         archived_at=CASE WHEN $5 THEN clock_timestamp() END
       WHERE business_id=$1 AND store_id=$2 AND id=$3`,
      [...organizationScope(scope), id, version, archive],
    );
  }

  private members(scope: EcommerceStoreTransaction, id: string): Promise<CollectionMember[]> {
    return scope.manager.query(
      `SELECT member.listing_id AS "listingId", coalesce(public_listing.title, listing.title) AS title,
         member.position, listing.archived_at IS NULL AND EXISTS (
           SELECT 1 FROM ecommerce_public_variants variant
           JOIN products product ON product.business_id=variant.business_id AND product.id=variant.product_id
           WHERE variant.business_id=public_listing.business_id AND variant.store_id=public_listing.store_id
             AND variant.listing_id=public_listing.listing_id AND variant.publication_id=public_listing.publication_id
             AND product.is_active AND product.is_publish
             AND (CASE WHEN product.is_offer_enabled THEN product.offer_price ELSE product.sale_price END) BETWEEN 0 AND 2147483647
         ) AS eligible
       FROM ecommerce_collection_members member
       JOIN ecommerce_listings listing ON listing.business_id=member.business_id AND listing.store_id=member.store_id
         AND listing.id=member.listing_id
       LEFT JOIN ecommerce_public_listings public_listing ON public_listing.business_id=listing.business_id
         AND public_listing.store_id=listing.store_id AND public_listing.listing_id=listing.id
         AND public_listing.publication_id=listing.current_publication_id
       WHERE member.business_id=$1 AND member.store_id=$2 AND member.collection_id=$3
       ORDER BY member.position,member.listing_id`,
      [...organizationScope(scope), id],
    );
  }
}
