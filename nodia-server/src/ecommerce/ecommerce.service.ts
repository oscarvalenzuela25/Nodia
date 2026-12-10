import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { BusinessAccessScope } from '../business-access/business-access.js';
import { Business } from '../business/entities/business.entity.js';
import type { EcommerceStoreSummaryDto } from './dto/ecommerce-store.dto.js';
import { EcommerceStore } from './entities/ecommerce-store.entity.js';

type StoreLookup =
  | EcommerceStoreSummaryDto
  | { id: null; businessId: string; displayName: null };

@Injectable()
export class EcommerceService {
  findForBusiness(
    manager: EntityManager,
    businessId: string,
    { userId, isSuperAdmin }: BusinessAccessScope,
  ): Promise<StoreLookup | undefined> {
    return manager
      .getRepository(Business)
      .createQueryBuilder('business')
      .leftJoin(EcommerceStore, 'store', 'store.business_id = business.id')
      .select('store.id', 'id')
      .addSelect('business.id', 'businessId')
      .addSelect('store.display_name', 'displayName')
      .where('business.id = :businessId', { businessId })
      .andWhere('(:isSuperAdmin OR business.owner_id = :userId)', {
        isSuperAdmin,
        userId,
      })
      .getRawOne<StoreLookup>();
  }
}
