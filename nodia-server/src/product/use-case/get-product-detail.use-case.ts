import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import { StorageService } from '../../common/storage/storage.service.js';
import {
  readProductGallery,
  type ProductGalleryMedia,
} from '../../product-image/product-gallery.js';
import { Product } from '../entities/product.entity.js';
import { catalogPrice } from '../product-catalog.js';
import { assertProductDetailAccess } from '../product-detail-authority.js';

type ProductDetailImage = Omit<ProductGalleryMedia, 'storage_key'> & {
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
      ocr_stock_multiplier: product.ocr_stock_multiplier ?? null,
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

  async execute(
    businessId: string,
    productId: string,
    actor: ActorReference,
    includeGallery = false,
  ) {
    const initial = await this.readSnapshot(
      businessId,
      productId,
      actor,
      includeGallery,
    );
    if (!initial.gallery.length) return projectDetail(initial.product, []);

    const signed = new Map(
      await Promise.all(
        initial.gallery.map(async ({ id, storage_key }) => {
          const url = await this.storage
            .getSignedFileUrl(storage_key, 300)
            .catch(() => null);
          return [id, { storage_key, url }] as const;
        }),
      ),
    );
    // Signing can outlive a change of owner, session, permission or gallery.
    // Only the latest authorized gallery can be associated with this version.
    const current = await this.readSnapshot(
      businessId,
      productId,
      actor,
      includeGallery,
    );
    return projectDetail(
      current.product,
      current.gallery.map(({ storage_key, ...image }) => {
        const candidate = signed.get(image.id);
        if (!candidate?.url || candidate.storage_key !== storage_key)
          throw new ServiceUnavailableException('product:image_busy');
        return { ...image, url: candidate.url };
      }),
    );
  }

  private readSnapshot(
    businessId: string,
    productId: string,
    actor: ActorReference,
    includeGallery: boolean,
  ) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await assertProductDetailAccess(
        manager,
        this.modules,
        actor,
        businessId,
        productId,
      );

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
      const product = await query.getOne();
      if (!product) throw new NotFoundException('business:resource_not_found');

      return {
        product,
        gallery: await readProductGallery(
          manager,
          businessId,
          productId,
          includeGallery,
        ),
      };
    });
  }
}
