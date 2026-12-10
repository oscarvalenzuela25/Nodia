import { Injectable } from '@nestjs/common';
import type { StorefrontAliasDto, StorefrontBootstrapDto } from '../dto/storefront-bootstrap.dto.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';
import { parseStorefrontPublication } from '../storefront/storefront-projection.js';
import { StorefrontRepository } from '../storefront/storefront.repository.js';

function unavailable() {
  return ecommerceError(503, 'STOREFRONT_UNAVAILABLE', 'storefront_unavailable');
}

function notFound() {
  return ecommerceError(404, 'STORE_NOT_FOUND', 'store_not_found');
}

@Injectable()
export class ReadStorefrontBootstrapUseCase {
  constructor(private readonly storefront: StorefrontRepository) {}

  async execute(rawHost: unknown): Promise<StorefrontBootstrapDto | StorefrontAliasDto> {
    const hostname = normalizeStorefrontHost(rawHost);
    if (!hostname) throw notFound();

    const published = await this.storefront.findPublication(hostname).catch(() => {
      throw unavailable();
    });
    if (!published) throw notFound();

    const projection = parseStorefrontPublication(published.projection);
    if (!projection) throw unavailable();

    const { host, storeId, revision } = published;
    if (host !== hostname) return { canonicalHost: host };
    return { host, storeId, revision, ...projection, acceptsNewOrders: false };
  }
}
