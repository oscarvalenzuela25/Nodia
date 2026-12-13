import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EcommerceStoreDomain } from '../entities/ecommerce-store-domain.entity.js';
import { EcommerceStorefrontPublication } from '../entities/ecommerce-storefront-publication.entity.js';

interface PublishedStorefrontRow {
  host: string;
  storeId: string;
  revision: string;
  projection: unknown;
  catalogDiscovery?: boolean;
}

@Injectable()
export class StorefrontRepository {
  constructor(
    @InjectRepository(EcommerceStoreDomain)
    private readonly domains: Repository<EcommerceStoreDomain>,
  ) {}

  findPublication(host: string, discovery: boolean): Promise<PublishedStorefrontRow | undefined> {
    const query = this.domains.createQueryBuilder('domain')
      .innerJoin('domain.store', 'store')
      .innerJoin(
        EcommerceStorefrontPublication,
        'publication',
        'publication.business_id = store.business_id AND publication.store_id = store.id',
      )
      .innerJoin(
        EcommerceStoreDomain,
        'canonical',
        'canonical.business_id = domain.business_id AND canonical.store_id = domain.store_id'
          + " AND canonical.state = 'active' AND canonical.is_canonical",
      )
      .select('canonical.hostname', 'host')
      .addSelect('store.id', 'storeId')
      .addSelect('CAST(publication.revision AS text)', 'revision')
      .addSelect('publication.projection', 'projection')
      .where('domain.hostname = :host', { host })
      // Repeat the partial-index predicate so Postgres can use it for the host lookup.
      .andWhere("domain.state <> 'revoked' AND domain.state = 'active'")
      .andWhere("store.state IN ('active', 'paused')");
    if (discovery) query.addSelect("to_regclass('ecommerce_public_collections') IS NOT NULL", 'catalogDiscovery');
    return query.getRawOne<PublishedStorefrontRow>();
  }
}
