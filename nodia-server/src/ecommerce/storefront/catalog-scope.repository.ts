import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { catalogSlug, record } from './catalog-query.js';
import type { CatalogChange, CatalogScope } from './storefront-catalog.types.js';

const changeLimit = 128;
const changeResponseBytes = 96 * 1024;

interface OutboxRow {
  revision: string;
  kind: string;
  payload: unknown;
}

function projectChange({ revision, kind, payload }: OutboxRow): CatalogChange {
  const change: CatalogChange = { revision, kind };
  if (!record(payload) || payload.schemaVersion !== 1) return change;
  if (catalogSlug(payload.slug)) change.slug = payload.slug;
  if (catalogSlug(payload.previousSlug)) change.previousSlug = payload.previousSlug;
  if (Array.isArray(payload.listingSlugs) && payload.listingSlugs.length <= 100 &&
      payload.listingSlugs.every(value => catalogSlug(value, 96))) {
    change.listingSlugs = payload.listingSlugs;
  }
  return change;
}

@Injectable()
export class CatalogScopeRepository {
  constructor(private readonly data: DataSource) {}

  async find(host: string, manager = this.data.manager): Promise<CatalogScope | undefined> {
    const [scope] = await manager.query<CatalogScope[]>(`
      SELECT store.business_id AS "businessId", store.id AS "storeId",
        canonical.hostname AS host, store.default_locale AS locale, store.base_currency AS currency,
        state.catalog_revision::text AS "catalogRevision",
        publication.revision::text AS "contentRevision", store.version::text AS "storeVersion"
      FROM ecommerce_store_domains requested
      JOIN ecommerce_stores store ON store.business_id=requested.business_id AND store.id=requested.store_id
      JOIN ecommerce_store_domains canonical ON canonical.business_id=store.business_id AND canonical.store_id=store.id
        AND canonical.is_canonical AND canonical.state='active'
      JOIN ecommerce_store_catalog_state state ON state.business_id=store.business_id AND state.store_id=store.id
      JOIN ecommerce_storefront_publications publication ON publication.business_id=store.business_id AND publication.store_id=store.id
      WHERE requested.hostname=$1 AND requested.state='active' AND store.state IN ('active','paused')
        AND store.default_locale IS NOT NULL AND store.base_currency IS NOT NULL
    `, [host]);
    return scope;
  }

  async changes(scope: CatalogScope, since: string | undefined): Promise<CatalogChange[] | null> {
    if (since === undefined) return null;
    const distance = BigInt(scope.catalogRevision) - BigInt(since);
    if (distance < 0 || distance > changeLimit) return null;
    if (distance === 0n) return [];
    const events = await this.data.query<OutboxRow[]>(`
      SELECT revision::text, event_type AS kind, payload
      FROM ecommerce_outbox
      WHERE business_id=$1 AND store_id=$2 AND revision>$3::bigint AND revision<=$4::bigint
      ORDER BY ecommerce_outbox.revision,id LIMIT $5
    `, [scope.businessId, scope.storeId, since, scope.catalogRevision, changeLimit + 1]);
    // A compacted or incomplete event range must invalidate the entire store.
    if (events.length > changeLimit || BigInt(new Set(events.map(event => event.revision)).size) !== distance) return null;
    const changes = events.map(projectChange);
    return Buffer.byteLength(JSON.stringify(changes)) <= changeResponseBytes ? changes : null;
  }

  async acknowledge(manager: EntityManager, scope: CatalogScope, revision: string): Promise<void> {
    await manager.query(`
      UPDATE ecommerce_outbox SET processed_at=clock_timestamp()
      WHERE business_id=$1 AND store_id=$2 AND revision<=$3::bigint AND processed_at IS NULL
    `, [scope.businessId, scope.storeId, revision]);
  }
}
