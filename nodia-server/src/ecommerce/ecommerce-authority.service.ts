import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  lockAuthority,
  type ActorReference,
} from '../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../authorization/use-case/check-module-access.use-case.js';
import { resolveBusinessAccess } from '../business-access/business-access.js';
import { ecommerceError } from './ecommerce-errors.js';
import { assertEcommerceReferenceOwner, readEcommerceReference, type EcommerceReference } from './ecommerce-reference.js';
import { readEcommerceStoreGrants } from './ecommerce-store-grants.js';
import {
  ecommerceOwnerCapabilities, type EcommerceStaffCapability, type EcommerceStoreCapability,
} from './ecommerce-store-policy.js';
import { requireEcommerceStore } from './ecommerce-store-scope.js';
import type { EcommerceStore } from './entities/ecommerce-store.entity.js';

export interface EcommerceTransaction {
  manager: EntityManager;
  businessId: string;
  actorId: string;
  reference?: EcommerceReference;
}

export interface EcommerceStoreTransaction extends EcommerceTransaction {
  store: EcommerceStore;
  capabilities: EcommerceStoreCapability[];
  role?: 'owner' | 'super_admin' | 'collaborator';
}

type EcommerceWork<T> = (scope: EcommerceTransaction) => Promise<T>;
type EcommerceStoreWork<T> = (scope: EcommerceStoreTransaction) => Promise<T>;

@Injectable()
export class EcommerceAuthority {
  constructor(
    private readonly source: DataSource,
    private readonly modules: CheckModuleAccessUseCase,
  ) {}

  read<T>(actor: ActorReference, businessId: string, work: EcommerceWork<T>): Promise<T> {
    return this.run(actor, businessId, false, false, work);
  }

  write<T>(actor: ActorReference, businessId: string, work: EcommerceWork<T>): Promise<T> {
    return this.run(actor, businessId, true, false, work);
  }

  writeOperator<T>(actor: ActorReference, businessId: string, work: EcommerceWork<T>): Promise<T> {
    return this.run(actor, businessId, true, false, async (scope, _isManager, isSuperAdmin) => {
      if (!isSuperAdmin) throw ecommerceError(403, 'MANAGED_PAGES_OPERATOR_REQUIRED', 'managed_pages_operator_required');
      return work(scope);
    });
  }

  readStore<T>(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    capability: EcommerceStaffCapability,
    work: EcommerceStoreWork<T>,
  ): Promise<T> {
    return this.runStore(actor, businessId, storeId, capability, false, work);
  }

  writeStore<T>(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    work: EcommerceStoreWork<T>,
  ): Promise<T> {
    return this.runStore(actor, businessId, storeId, 'store:manage', true, work);
  }

  writeOrder<T>(actor: ActorReference, businessId: string, storeId: string,
    capability: 'orders:fulfill' | 'orders:cancel', work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, capability, true, work);
  }

  writeAftercare<T>(actor: ActorReference, businessId: string, storeId: string,
    capability: 'returns:manage' | 'refunds:manage' | 'refunds:reconcile', work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, capability, true, work);
  }

  writeSettlement<T>(actor: ActorReference, businessId: string, storeId: string,
    capability: 'settlements:import' | 'settlements:resolve', work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, capability, true, work);
  }

  writeCommunication<T>(actor: ActorReference, businessId: string, storeId: string,
    capability: 'notifications:resend' | 'fiscal:register', work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, capability, true, work);
  }

  writePrivacy<T>(actor: ActorReference, businessId: string, storeId: string, work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, 'privacy:manage', true, work);
  }

  writeCatalog<T>(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    work: EcommerceStoreWork<T>,
  ): Promise<T> {
    return this.runStore(actor, businessId, storeId, 'catalog:write', true, work);
  }

  readCatalog<T>(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    work: EcommerceStoreWork<T>,
  ): Promise<T> {
    return this.runStore(actor, businessId, storeId, ['catalog:write', 'catalog:publish'], false, work);
  }

  writePublication<T>(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    work: EcommerceStoreWork<T>,
  ): Promise<T> {
    return this.runStore(actor, businessId, storeId, 'catalog:publish', true, work);
  }

  readContent<T>(actor: ActorReference, businessId: string, storeId: string, work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, 'content:publish', false, work, false);
  }

  writeContent<T>(actor: ActorReference, businessId: string, storeId: string, work: EcommerceStoreWork<T>): Promise<T> {
    return this.runStore(actor, businessId, storeId, 'content:publish', true, work, false);
  }

  private runStore<T>(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    capability: EcommerceStoreCapability | readonly EcommerceStaffCapability[],
    write: boolean,
    work: EcommerceStoreWork<T>,
    allowCollaborator = true,
  ): Promise<T> {
    return this.run(actor, businessId, write, allowCollaborator, async (scope, isManager, isSuperAdmin) => {
      const store = await requireEcommerceStore(scope, storeId, write);
      const capabilities: EcommerceStoreCapability[] = isManager
        ? [...ecommerceOwnerCapabilities]
        : await readEcommerceStoreGrants(scope.manager, scope.businessId, store.id, scope.actorId);
      if (!capabilities.includes('store:read')) throw new NotFoundException('business:resource_not_found');
      const allowed = typeof capability === 'string'
        ? capabilities.includes(capability)
        : capability.some(option => capabilities.includes(option));
      if (!allowed) {
        throw ecommerceError(403, 'STORE_CAPABILITY_REQUIRED', 'store_capability_required');
      }
      return work({ ...scope, store, capabilities,
        role: isSuperAdmin ? 'super_admin' : isManager ? 'owner' : 'collaborator' });
    });
  }

  private async run<T>(
    actor: ActorReference,
    businessId: string,
    write: boolean,
    allowCollaborator: boolean,
    work: (scope: EcommerceTransaction, isManager: boolean, isSuperAdmin: boolean) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.source.transaction(write ? 'READ COMMITTED' : 'REPEATABLE READ', async manager => {
        if (write) await lockAuthority(manager, false, actor?.statementTimeoutMs);
        const scope = await resolveBusinessAccess(manager, actor);
        await this.modules.execute(scope.userId, ['/business'], manager);
        // Membership and Ecommerce writes share this business lock. Read delegated grants after it.
        const [business]: { id: string; isManager: boolean }[] = await manager.query(
          `SELECT business.id::text AS id, ($3::boolean OR business.owner_id=$2) AS "isManager"
           FROM businesses business
           WHERE business.id=$1 AND ($3::boolean OR business.owner_id=$2 OR ($4::boolean AND EXISTS (
             SELECT 1 FROM business_collaborators collaborator
             WHERE collaborator.business_id=business.id AND collaborator.user_id=$2 AND collaborator.is_active
           )))${write ? ' FOR UPDATE OF business' : ''}`,
          [businessId, scope.userId, scope.isSuperAdmin, allowCollaborator],
        );
        if (!business) throw new NotFoundException('business:resource_not_found');
        const reference = await readEcommerceReference(manager, business.id);
        assertEcommerceReferenceOwner(reference, scope.userId, scope.isSuperAdmin);
        return work(
          { manager, businessId: business.id, actorId: scope.userId, ...(reference && { reference }) },
          business.isManager,
          scope.isSuperAdmin,
        );
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error &&
          (error.code === '55P03' || error.code === '57014')) {
        throw ecommerceError(503, 'TEMPORARILY_UNAVAILABLE', 'busy');
      }
      throw error;
    }
  }
}
