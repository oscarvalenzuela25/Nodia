import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import { resolveBusinessAccess } from '../../business-access/business-access.js';
import type { ReadEcommerceStoreResponseDto } from '../dto/ecommerce-store.dto.js';
import { assertEcommerceReferenceOwner, ecommerceReferenceState, readEcommerceReference } from '../ecommerce-reference.js';
import { EcommerceService } from '../ecommerce.service.js';

@Injectable()
export class ReadEcommerceStoreUseCase {
  constructor(
    private readonly source: DataSource,
    private readonly modules: CheckModuleAccessUseCase,
    private readonly ecommerce: EcommerceService,
  ) {}

  execute(
    businessId: string,
    actor: ActorReference,
  ): Promise<ReadEcommerceStoreResponseDto> {
    // Session, module, ownership and the store use the same database snapshot.
    return this.source.transaction('REPEATABLE READ', async (manager) => {
      const scope = await resolveBusinessAccess(manager, actor);
      await this.modules.execute(scope.userId, ['/business'], manager);
      const store = await this.ecommerce.findForBusiness(
        manager,
        businessId,
        scope,
      );
      if (!store) throw new NotFoundException('business:resource_not_found');
      const reference = await readEcommerceReference(manager, store.businessId);
      assertEcommerceReferenceOwner(reference, scope.userId, scope.isSuperAdmin);
      return {
        store: store.id === null ? null : store,
        ...(reference && { reference: ecommerceReferenceState(reference) }),
      };
    });
  }
}
