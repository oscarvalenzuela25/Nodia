import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { EntityManager } from 'typeorm';
import {
  lockAuthority,
  type ActorReference,
} from '../authorization/authority-transaction.js';
import type { CheckModuleAccessUseCase } from '../authorization/use-case/check-module-access.use-case.js';
import { resolveBusinessAccess } from '../business-access/business-access.js';
import { isCatalogId } from '../common/dto/catalog-id.dto.js';

export async function assertProductDetailAccess(
  manager: EntityManager,
  modules: CheckModuleAccessUseCase,
  actor: ActorReference,
  businessId: string,
  productId: string,
  lock = false,
) {
  if (lock) {
    if (!manager.queryRunner?.isTransactionActive)
      throw new ForbiddenException('authorization:transaction_required');
    await lockAuthority(manager, false, actor.statementTimeoutMs);
  }
  const scope = await resolveBusinessAccess(manager, actor);
  await modules.execute(scope.userId, ['/business'], manager);
  if (!isUUID(businessId, 'loose') || !isCatalogId(productId))
    throw new NotFoundException('business:resource_not_found');

  if (lock) {
    // Ownership changes take an exclusive business row lock. Keep that parent
    // stable before obtaining product or media locks in their established order.
    const [business]: { id: string }[] = await manager.query(
      `SELECT id FROM businesses
        WHERE id=$1 AND ($3::boolean OR owner_id=$2) FOR SHARE`,
      [businessId, scope.userId, scope.isSuperAdmin],
    );
    if (!business) throw new NotFoundException('business:resource_not_found');
  }

  const [product]: { id: string }[] = await manager.query(
    `SELECT product.id::text AS id FROM products product
      JOIN businesses business ON business.id=product.business_id
      WHERE product.business_id=$1 AND product.id=$2
        AND ($4::boolean OR business.owner_id=$3)`,
    [businessId, productId, scope.userId, scope.isSuperAdmin],
  );
  if (!product) throw new NotFoundException('business:resource_not_found');
  return scope;
}
