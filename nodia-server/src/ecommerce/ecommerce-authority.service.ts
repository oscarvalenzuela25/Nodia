import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  lockAuthority,
  type ActorReference,
} from '../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../authorization/use-case/check-module-access.use-case.js';
import { resolveBusinessAccess } from '../business-access/business-access.js';
import { ecommerceError } from './ecommerce-errors.js';

export interface EcommerceTransaction {
  manager: EntityManager;
  businessId: string;
  actorId: string;
}

type EcommerceWork<T> = (scope: EcommerceTransaction) => Promise<T>;

@Injectable()
export class EcommerceAuthority {
  constructor(
    private readonly source: DataSource,
    private readonly modules: CheckModuleAccessUseCase,
  ) {}

  read<T>(actor: ActorReference, businessId: string, work: EcommerceWork<T>): Promise<T> {
    return this.run(actor, businessId, work, false);
  }

  write<T>(actor: ActorReference, businessId: string, work: EcommerceWork<T>): Promise<T> {
    return this.run(actor, businessId, work, true);
  }

  private async run<T>(
    actor: ActorReference,
    businessId: string,
    work: EcommerceWork<T>,
    write: boolean,
  ): Promise<T> {
    try {
      return await this.source.transaction(write ? 'READ COMMITTED' : 'REPEATABLE READ', async manager => {
        if (write) await lockAuthority(manager, false, actor?.statementTimeoutMs);
        const scope = await resolveBusinessAccess(manager, actor);
        await this.modules.execute(scope.userId, ['/business'], manager);
        // This parent lock orders every Ecommerce writer, including assignments and archiving.
        const [business]: { id: string }[] = await manager.query(
          `SELECT id::text AS id FROM businesses WHERE id=$1
           AND ($3::boolean OR owner_id=$2)${write ? ' FOR UPDATE' : ''}`,
          [businessId, scope.userId, scope.isSuperAdmin],
        );
        if (!business) throw new NotFoundException('business:resource_not_found');
        return work({ manager, businessId: business.id, actorId: scope.userId });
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
