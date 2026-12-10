import { NotFoundException } from '@nestjs/common';
import type { EcommerceAdminStoreDto, EcommerceStoreStaffDto } from './dto/ecommerce-store-admin.dto.js';
import type { EcommerceTransaction } from './ecommerce-authority.service.js';
import { ecommerceError } from './ecommerce-errors.js';
import type { EcommerceStaffCapability, EcommerceStoreCapability } from './ecommerce-store-policy.js';
import { requireEcommerceStore } from './ecommerce-store-scope.js';
import { EcommerceStore } from './entities/ecommerce-store.entity.js';

export const ecommerceStaffPageSize = 50;

export async function projectEcommerceAdminStore(
  { manager, businessId }: EcommerceTransaction,
  store: EcommerceStore,
  capabilities: readonly EcommerceStoreCapability[],
): Promise<EcommerceAdminStoreDto> {
  const [publicState]: { hasPublication: boolean; canonicalHostname: string | null }[] = await manager.query(
    `SELECT EXISTS (
       SELECT 1 FROM ecommerce_storefront_publications WHERE business_id=$1 AND store_id=$2
     ) AS "hasPublication", (
       SELECT hostname FROM ecommerce_store_domains
       WHERE business_id=$1 AND store_id=$2 AND state='active' AND is_canonical
     ) AS "canonicalHostname"`,
    [businessId, store.id],
  );
  return {
    id: store.id,
    businessId,
    displayName: store.display_name,
    version: store.version,
    state: store.state,
    defaultLocale: store.default_locale,
    baseCurrency: store.base_currency,
    timeZone: store.time_zone,
    templateKey: store.template_key,
    templateVersion: store.template_version,
    capabilities: [...capabilities],
    ...publicState,
  };
}

export type EcommerceStoreChanges = Partial<Pick<EcommerceStore,
  'display_name' | 'default_locale' | 'time_zone' | 'template_key' | 'template_version' | 'state'
>>;

export async function updateEcommerceStore(
  scope: EcommerceTransaction,
  store: EcommerceStore,
  changes: EcommerceStoreChanges,
): Promise<EcommerceStore> {
  const { manager, businessId, actorId } = scope;
  const result = await manager.getRepository(EcommerceStore).update(
    { business_id: businessId, id: store.id, version: store.version },
    {
      ...changes,
      version: () => 'version + 1',
      updated_by: actorId,
      updated_at: () => 'clock_timestamp()',
    },
  );
  if (result.affected !== 1) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
  return requireEcommerceStore(scope, store.id);
}

export async function listEcommerceStoreStaff(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
  cursor: string | null,
): Promise<EcommerceStoreStaffDto[]> {
  return manager.query(
    `SELECT collaborator.user_id::text AS "userId", member.name,
       coalesce(array_agg(grants.capability ORDER BY grants.capability DESC) FILTER (WHERE grants.capability IS NOT NULL),
         ARRAY[]::varchar[]) AS capabilities
     FROM business_collaborators collaborator
     JOIN users member ON member.id=collaborator.user_id AND member.is_active
     JOIN businesses business ON business.id=collaborator.business_id
     LEFT JOIN ecommerce_store_grants grants
       ON grants.business_id=collaborator.business_id AND grants.store_id=$2 AND grants.user_id=collaborator.user_id
     WHERE collaborator.business_id=$1 AND collaborator.is_active AND collaborator.user_id<>business.owner_id
       AND ($3::bigint IS NULL OR collaborator.user_id>$3)
     GROUP BY collaborator.user_id,member.name
     ORDER BY collaborator.user_id
     LIMIT $4`,
    [businessId, storeId, cursor, ecommerceStaffPageSize + 1],
  );
}

export async function replaceEcommerceStoreGrants(
  { manager, businessId, actorId }: EcommerceTransaction,
  storeId: string,
  userId: string,
  capabilities: EcommerceStaffCapability[],
): Promise<EcommerceStoreStaffDto> {
  const [member]: { name: string | null }[] = await manager.query(
    `SELECT member.name FROM business_collaborators collaborator
     JOIN businesses business ON business.id=collaborator.business_id
     JOIN users member ON member.id=collaborator.user_id AND member.is_active
     WHERE collaborator.business_id=$1 AND collaborator.user_id=$2
       AND collaborator.is_active AND collaborator.user_id<>business.owner_id`,
    [businessId, userId],
  );
  if (!member) throw new NotFoundException('business:resource_not_found');
  await manager.query(
    'DELETE FROM ecommerce_store_grants WHERE business_id=$1 AND store_id=$2 AND user_id=$3',
    [businessId, storeId, userId],
  );
  if (capabilities.length) {
    await manager.query(
      `INSERT INTO ecommerce_store_grants (business_id,store_id,user_id,capability,granted_by)
       SELECT $1,$2,$3,capability,$5 FROM unnest($4::varchar[]) AS capability`,
      [businessId, storeId, userId, capabilities, actorId],
    );
  }
  return { userId, name: member.name, capabilities };
}

export async function readEcommerceActiveHosts(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
): Promise<string[]> {
  const domains: { hostname: string }[] = await manager.query(
    `SELECT hostname FROM ecommerce_store_domains WHERE business_id=$1 AND store_id=$2 AND state='active'`,
    [businessId, storeId],
  );
  return domains.map(domain => domain.hostname);
}

export async function revokeEcommerceStoreDomains(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
): Promise<void> {
  await manager.query(
    `UPDATE ecommerce_store_domains
       SET state='revoked', is_canonical=false, version=version+1, revoked_at=clock_timestamp(), updated_at=clock_timestamp(),
         verification_queued_at=NULL, verification_lease_id=NULL, verification_lease_until=NULL
       WHERE business_id=$1 AND store_id=$2 AND state<>'revoked'`,
    [businessId, storeId],
  );
}
