import { HttpException, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ecommerceError } from '../ecommerce-errors.js';
import { lockInventoryScope } from '../inventory/inventory-position.js';
import { CatalogScopeRepository } from '../storefront/catalog-scope.repository.js';
import type { CatalogScope } from '../storefront/storefront-catalog.types.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';
import { consumeBudget, type GuestHeaders } from './guest-session.js';

function missing(): never {
  throw ecommerceError(404, 'STORE_NOT_FOUND', 'store_not_found');
}

export interface AttemptContext {
  tx: EntityManager;
  scope: CatalogScope;
  active: boolean;
}

@Injectable()
export class AttemptScope {
  constructor(private readonly db: DataSource, private readonly scopes: CatalogScopeRepository) {}

  async execute<T>(headers: GuestHeaders, kind: 'observe' | 'launch' | 'redeem' | 'create',
    perform: (context: AttemptContext) => Promise<T>): Promise<T> {
    const host = normalizeStorefrontHost(headers.host);
    if (!host) missing();
    if ((kind !== 'observe' || headers.origin !== undefined) && headers.origin !== 'https://' + host)
      throw ecommerceError(403, 'ORIGIN_INVALID', 'guest_denied');
    try {
      const initial = await this.scopes.find(host);
      if (!initial || initial.host !== host) missing();
      if (kind === 'redeem') await consumeBudget(this.db, 'redeem:' + host, 30);
      else await consumeBudget(this.db, 'host:' + host, 1200);
      return await this.db.transaction('READ COMMITTED', async tx => {
        await tx.query("SET LOCAL lock_timeout='3s'");
        const active = await lockInventoryScope(tx, initial);
        const scope = await this.scopes.find(host, tx);
        if (!scope || scope.host !== host || scope.storeId !== initial.storeId ||
            scope.businessId !== initial.businessId) missing();
        return perform({ tx, scope, active });
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw ecommerceError(503, 'CHECKOUT_UNAVAILABLE', 'checkout_unavailable');
    }
  }
}
