import type { EntityManager } from 'typeorm';
import type { EcommerceRoutingEvent } from './entities/ecommerce-routing-event.entity.js';
import type { EcommerceStoreAudit } from './entities/ecommerce-store-audit.entity.js';

export async function writeEcommerceAudit(
  manager: EntityManager,
  event: {
    businessId: string;
    storeId: string;
    actorId: string | null;
    action: string;
    resourceType: EcommerceStoreAudit['resource_type'];
    resourceId: string;
    version: string;
    changes: Record<string, unknown>;
  },
): Promise<void> {
  await manager.query(
    `INSERT INTO ecommerce_store_audit
      (business_id,store_id,actor_id,action,resource_type,resource_id,version,changes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [event.businessId, event.storeId, event.actorId, event.action, event.resourceType, event.resourceId,
      event.version, JSON.stringify(event.changes)],
  );
}

export async function writeEcommerceRoutingEvent(
  manager: EntityManager,
  event: {
    businessId: string;
    storeId: string;
    reason: EcommerceRoutingEvent['reason'];
    hosts: string[];
  },
): Promise<void> {
  await manager.query(
    'INSERT INTO ecommerce_routing_events (business_id,store_id,reason,hosts) VALUES ($1,$2,$3,$4)',
    [event.businessId, event.storeId, event.reason, [...new Set(event.hosts)].sort()],
  );
}
