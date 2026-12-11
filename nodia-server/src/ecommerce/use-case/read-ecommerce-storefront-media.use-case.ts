import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import { StorageService } from '../../common/storage/storage.service.js';
import { PRODUCT_IMAGE_LIMITS } from '../../product-image/product-image-content.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { normalizeStorefrontHost } from '../storefront/storefront-host.js';

interface VisibleDerivative {
  objectKey: string;
  byteSize: number;
}

function missing() {
  return ecommerceError(404, 'STOREFRONT_MEDIA_NOT_FOUND', 'media_not_found');
}

function unavailable() {
  return ecommerceError(503, 'STOREFRONT_MEDIA_UNAVAILABLE', 'media_unavailable');
}

@Injectable()
export class ReadEcommerceStorefrontMedia {
  constructor(private readonly database: DataSource, private readonly storage: StorageService) {}

  async execute(rawHost: unknown, derivativeId: string, digest: string): Promise<Buffer> {
    const host = normalizeStorefrontHost(rawHost);
    if (!host || !isUUID(derivativeId, '4') || !/^[0-9a-f]{64}$/.test(digest)) throw missing();
    const derivative = await this.findVisible(host, derivativeId, digest);
    if (!derivative) throw missing();

    if (derivative.byteSize < 1 || derivative.byteSize > PRODUCT_IMAGE_LIMITS.outputBytes) throw unavailable();
    const bytes = await this.storage.downloadFile(
      derivative.objectKey, derivative.byteSize, AbortSignal.timeout(4000),
    ).catch(async () => {
      if (!await this.findVisible(host, derivativeId, digest)) throw missing();
      throw unavailable();
    });
    if (bytes.length !== derivative.byteSize || createHash('sha256').update(bytes).digest('hex') !== digest) {
      throw unavailable();
    }

    const current = await this.findVisible(host, derivativeId, digest);
    if (!current || current.objectKey !== derivative.objectKey || current.byteSize !== bytes.length) throw missing();
    return bytes;
  }

  private async findVisible(host: string, derivativeId: string, digest: string): Promise<VisibleDerivative | undefined> {
    try {
      const [row]: VisibleDerivative[] = await this.database.query(
        `SELECT d.object_key AS "objectKey", d.byte_size AS "byteSize"
         FROM ecommerce_store_domains domain
         JOIN ecommerce_stores store ON store.business_id=domain.business_id AND store.id=domain.store_id
         JOIN ecommerce_media_derivatives d ON d.business_id=store.business_id AND d.store_id=store.id AND d.id=$2
         WHERE domain.hostname=$1 AND domain.state='active' AND domain.is_canonical
           AND store.state IN ('active','paused') AND store.base_currency='CLP'
           AND d.sha256=$3 AND d.state='ready' AND d.rendition='web' AND d.mime_type='image/jpeg'
           AND EXISTS (
             SELECT 1 FROM ecommerce_publication_media link
             JOIN ecommerce_listings listing ON listing.business_id=link.business_id AND listing.store_id=link.store_id
               AND listing.id=link.listing_id AND listing.current_publication_id=link.publication_id
             JOIN ecommerce_catalog_publications publication ON publication.business_id=listing.business_id
               AND publication.store_id=listing.store_id AND publication.listing_id=listing.id
               AND publication.id=listing.current_publication_id
             WHERE link.business_id=d.business_id AND link.store_id=d.store_id AND link.listing_id=d.listing_id
               AND link.derivative_id=d.id AND link.rendition=d.rendition AND listing.archived_at IS NULL
               AND publication.snapshot_schema=1
               AND EXISTS (
                 SELECT 1 FROM jsonb_to_recordset(publication.snapshot->'variants') AS variant("productId" bigint)
                 JOIN products sku ON sku.business_id=listing.business_id AND sku.id=variant."productId"
                 WHERE sku.is_active AND sku.is_publish
                   AND (CASE WHEN sku.is_offer_enabled THEN sku.offer_price ELSE sku.sale_price END)>=0
               )
           )`,
        [host, derivativeId, digest],
      );
      return row;
    } catch {
      throw unavailable();
    }
  }
}
