import { HttpException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type { AvailabilityDto, InventoryPageDto, InventoryQueryDto } from '../dto/ecommerce-inventory.dto.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { readInventoryPage, readStorefrontAvailability } from '../inventory/read-availability.js';
import { CatalogScopeRepository } from '../storefront/catalog-scope.repository.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';

function unavailable(error: unknown): never {
  if (error instanceof HttpException) throw error;
  throw ecommerceError(503, 'INVENTORY_UNAVAILABLE', 'inventory_error');
}

@Injectable()
export class ReadInventoryUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly data: DataSource,
    private readonly scopes: CatalogScopeRepository,
  ) {}

  execute(actor: ActorReference, storeId: string, query: InventoryQueryDto): Promise<InventoryPageDto> {
    return this.authority.readStore(actor, query.businessId, storeId, 'inventory:read', scope =>
      readInventoryPage(scope.manager, { businessId: scope.businessId, storeId: scope.store.id }, query),
    ).catch(unavailable);
  }

  storefront(rawHost: unknown, variantIds: string[]): Promise<AvailabilityDto> {
    const host = normalizeStorefrontHost(rawHost);
    if (!host) throw ecommerceError(404, 'STORE_NOT_FOUND', 'store_not_found');
    return this.data.transaction('REPEATABLE READ', async manager => {
      const scope = await this.scopes.find(host, manager);
      if (!scope || scope.host !== host) throw ecommerceError(404, 'STORE_NOT_FOUND', 'store_not_found');
      return readStorefrontAvailability(manager, scope, variantIds);
    }).catch(unavailable);
  }
}
