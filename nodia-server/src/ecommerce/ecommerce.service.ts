import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { BusinessAccessScope } from '../business-access/business-access.js';
import { Business } from '../business/entities/business.entity.js';
import type { EcommerceStoreSummaryDto } from './dto/ecommerce-store.dto.js';
import { hasEcommerceStoreAdministration } from './ecommerce-store-grants.js';
import { EcommerceStore } from './entities/ecommerce-store.entity.js';

type StoreLookup =
  | EcommerceStoreSummaryDto
  | { id: null; businessId: string; displayName: null };

@Injectable()
export class EcommerceService {
  async findForBusiness(
    manager: EntityManager,
    businessId: string,
    { userId, isSuperAdmin }: BusinessAccessScope,
  ): Promise<StoreLookup | undefined> {
    const storeForBusiness = () => manager
      .getRepository(Business)
      .createQueryBuilder('business')
      .leftJoin(EcommerceStore, 'store', 'store.business_id = business.id')
      .select('store.id', 'id')
      .addSelect('business.id', 'businessId')
      .addSelect('store.display_name', 'displayName')
      .where('business.id = :businessId', { businessId });

    const managed = await storeForBusiness()
      .andWhere('(:isSuperAdmin OR business.owner_id = :userId)', { isSuperAdmin, userId })
      .getRawOne<StoreLookup>();
    if (managed) return managed;
    if (!(await hasEcommerceStoreAdministration(manager))) return undefined;

    return storeForBusiness()
      .andWhere(
        `EXISTS (
          SELECT 1 FROM ecommerce_store_grants grants
          JOIN business_collaborators collaborator
            ON collaborator.business_id=grants.business_id AND collaborator.user_id=grants.user_id
          WHERE grants.business_id=business.id AND grants.store_id=store.id AND grants.user_id=:userId
            AND grants.capability='store:read' AND collaborator.is_active
        )`,
        { userId },
      )
      .getRawOne<StoreLookup>();
  }
}
