import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import { resolveBusinessAccess } from '../../business-access/business-access.js';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { StorageService } from '../../common/storage/storage.service.js';
import { Product } from '../entities/product.entity.js';
import { catalogPrice } from '../product-catalog.js';

type ProductCover = {
  id: string;
  storage_key: string;
  mime_type: string;
  width: number;
  height: number;
  byte_size: number;
};

type ProductDetailImage = Omit<ProductCover, 'storage_key'> & {
  position: 1;
  url: string;
};

function projectDetail(product: Product, images: ProductDetailImage[]) {
  const { business, provider, price_update_rule, ocr_price_division } = product;
  return {
    product: {
      id: product.id,
      business_id: product.business_id,
      provider_id: provider?.id ?? null,
      code: product.code,
      measurement_unit: product.measurement_unit,
      barcode: product.barcode,
      name: product.name,
      alias: product.alias,
      cost_price: product.cost_price,
      cost_price_tax: product.cost_price_tax,
      sale_price: product.sale_price,
      offer_price: product.offer_price,
      is_offer_enabled: product.is_offer_enabled,
      ...catalogPrice(product),
      has_stock: product.has_stock,
      track_stock: product.track_stock,
      allow_zero_stock_sales: product.allow_zero_stock_sales,
      stock: product.stock,
      is_active: product.is_active,
      is_publish: product.is_publish,
      version: product.version,
      publication_version: product.publication_version,
      price_update_rule: price_update_rule && {
        target_product_id: price_update_rule.target_product_id,
        fields: price_update_rule.fields,
      },
      price_update_divisor: product.price_update_divisor,
      ocr_price_division: ocr_price_division && {
        divisor: ocr_price_division.divisor,
        fields: ocr_price_division.fields,
      },
      created_at: product.created_at,
      updated_at: product.updated_at,
    },
    business: { id: business.id, name: business.name },
    provider: provider ? { id: provider.id, name: provider.name } : null,
    images,
  };
}

@Injectable()
export class GetProductDetailUseCase {
  constructor(
    private readonly dataSource: DataSource,
    private readonly modules: CheckModuleAccessUseCase,
    private readonly storage: StorageService,
  ) {}

  async execute(businessId: string, productId: string, actor: ActorReference) {
    const initial = await this.readSnapshot(businessId, productId, actor);
    if (!initial.cover) return projectDetail(initial.product, []);

    const url = await this.storage
      .getSignedFileUrl(initial.cover.storage_key, 300)
      .catch(() => null);

    // Signing can outlive a change of owner, session, permission or cover.
    const current = await this.readSnapshot(businessId, productId, actor);
    const { product, cover } = current;
    if (
      cover?.id !== initial.cover.id ||
      cover.storage_key !== initial.cover.storage_key
    ) {
      return projectDetail(product, []);
    }
    if (url === null)
      throw new ServiceUnavailableException('product:image_busy');

    return projectDetail(product, [
      {
        id: cover.id,
        position: 1,
        url,
        mime_type: cover.mime_type,
        width: cover.width,
        height: cover.height,
        byte_size: cover.byte_size,
      },
    ]);
  }

  private readSnapshot(
    businessId: string,
    productId: string,
    actor: ActorReference,
  ) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const scope = await resolveBusinessAccess(manager, actor);
      await this.modules.execute(scope.userId, ['/business'], manager);
      if (!isUUID(businessId, 'loose') || !isCatalogId(productId))
        throw new NotFoundException('business:resource_not_found');

      const query = manager
        .createQueryBuilder(Product, 'product')
        .innerJoin('product.business', 'business')
        .leftJoin(
          'product.provider',
          'provider',
          'provider.business_id = product.business_id',
        )
        .addSelect([
          'business.id',
          'business.name',
          'provider.id',
          'provider.name',
        ])
        .where(
          'product.id = :productId AND product.business_id = :businessId',
          {
            productId,
            businessId,
          },
        );
      if (!scope.isSuperAdmin)
        query.andWhere('business.owner_id = :ownerId', {
          ownerId: scope.userId,
        });
      const product = await query.getOne();
      if (!product) throw new NotFoundException('business:resource_not_found');

      const [cover] = await manager.query<ProductCover[]>(
        `SELECT id::text, storage_key, mime_type, width, height, byte_size
         FROM product_images
         WHERE business_id = $1 AND product_id = $2 AND is_current AND status = 'ready'
           AND mime_type IS NOT NULL AND width IS NOT NULL
           AND height IS NOT NULL AND byte_size IS NOT NULL`,
        [businessId, productId],
      );
      return { product, cover };
    });
  }
}
