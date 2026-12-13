import { normalizeCatalogSalePrice } from './product-sale-price.js';
import { normalizeOcrPriceDivision } from './product-ocr-price-division.js';
import { invalidOcrStockMultiplier, isOcrStockMultiplier } from './product-ocr-stock-multiplier.js';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Optional,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
import { Product } from './entities/product.entity.js';
import { applyCatalogBalanceChanges } from '../ecommerce/inventory/business-balance.js';
import { ProductLog } from './entities/product-log.entity.js';
import { normalizeProductAlias } from './product-alias.js';
import { applyProductLookupFilters } from './product-lookup-filters.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { BulkCreateProductDto } from './dto/bulk-create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { BulkUpdateProductDto } from './dto/bulk-update-product.dto.js';
import { GetProductsDto } from './dto/get-products.dto.js';
import { CreateProductLogDto } from './dto/create-product-log.dto.js';
import { BulkCreateProductLogDto } from './dto/bulk-create-product-log.dto.js';
import { UpdateProductLogDto } from './dto/update-product-log.dto.js';
import { BulkUpdateProductLogDto } from './dto/bulk-update-product-log.dto.js';
import { GetProductLogsDto } from './dto/get-product-logs.dto.js';
import {
  applyRansack,
  validateRansackEnvelope,
} from '../common/utils/ransack-query.builder.js';
import { RANSACK_POLICIES } from '../common/utils/ransack-query.policies.js';
import { stockQuantityMillis, stockQuantityTransformer } from '../common/utils/stock-quantity.js';
import type { ActorReference } from '../authorization/authority-transaction.js';
import {
  assertBusinessesAccess,
  resolveBusinessAccess,
  scopeBusinessQuery,
} from '../business-access/business-access.js';
import {
  GetProductsResponse,
  GetProductLogsResponse,
} from './types/product.types.js';
import {
  catalogPrice,
  checkProductVersion,
  productSnapshot,
  rejectRetiredProductFields,
  validateBarcode,
  validateCatalogProduct,
} from './product-catalog.js';
import { CheckModuleAccessUseCase } from '../authorization/use-case/check-module-access.use-case.js';
import { StorageService } from '../common/storage/storage.service.js';
import { applyProductGallery } from '../product-image/product-gallery.js';
import {
  normalizeProductCode,
  validateProductMeasurementUnit,
  type ProductMeasurementUnit,
} from './product-measurement-unit.js';
import type {
  OcrProductItem,
  OcrSavedProduct,
} from './ocr-confirmation-products.js';
import { defaultTrackStock, resolveOcrStockWrite, validateProductStockWrite } from './product-stock.js';
import { CashWriteRejection } from '../business-cash/use-case/execute-cash-mutation.use-case.js';
import {
  divideProductPriceUpdate,
  normalizeProductPriceUpdateDivisor,
  normalizeProductPriceUpdateRule,
  PRODUCT_PRICE_UPDATE_FIELDS,
  type ProductPriceUpdateField,
  type ProductPriceUpdateIntent,
  type ProductPriceUpdateRule,
} from './product-price-update-rule.js';
import {
  assertAcyclicProductPriceRules,
  assertPriceUpdateTarget,
  lockProductPriceGraph,
  priceRuleTargetIds,
} from './product-price-update-persistence.js';

type ProductReference = Pick<Product, 'id' | 'business_id' | 'provider_id'> & {
  price_update_target_id?: string | null;
};
type ProductProvider = { business_id: string; provider_id?: string | null };
type ProductUpdate = UpdateProductDto & { id: string };
type ProductStage = { candidate: Product; changedFields: string[] };
type StagedPriceProduct = ProductStage & { source: 'create' | 'update' | 'price_rule' | 'publication' };
export type ProductLogView = 'all' | 'commercial';
type OcrCatalogIntent = Pick<OcrProductItem,
  'track_stock' | 'stock_action' | 'allow_zero_stock_sales' | 'ocr_price_division' | 'ocr_stock_multiplier' | 'price_update_rule'
>;
type OcrProductScope = {
  businessId: string;
  references: readonly ProductProvider[];
  priceIntents: readonly ProductPriceUpdateIntent[];
};

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductLog)
    private readonly productLogRepository: Repository<ProductLog>,
    private readonly modules: CheckModuleAccessUseCase,
    @Optional() private readonly storage?: StorageService,
  ) {}

  private async authorizeBusinesses(manager: EntityManager, actor: ActorReference, ids: readonly string[], options: { lock?: boolean } = {}) {
    const scope = await assertBusinessesAccess(manager, actor, ids, options);
    await this.modules.execute(actor.userId, ['/business'], manager);
    return scope;
  }

  private actor(actor?: ActorReference): ActorReference {
    if (!actor) throw new UnauthorizedException('auth:session_expired');
    return actor;
  }

  /** Log-only writers hold parent SHARE locks; none upgrades or updates the product. */
  private async authorizeProducts(
    manager: EntityManager,
    ids: readonly string[],
    actor?: ActorReference,
  ): Promise<void> {
    const current = this.actor(actor);
    await this.authorizeBusinesses(manager, current, [], { lock: true });
    const productIds = [...new Set(ids.map((id) => this.referenceId(id)))];
    const candidates = await this.productReferences(manager, productIds);
    await this.authorizeBusinesses(
      manager,
      current,
      [...candidates.values()].map((product) => product.business_id),
      { lock: true },
    );
    const products: ProductReference[] = await manager.query(
      'SELECT p.id::text,p.business_id::text,p.provider_id::text FROM products p WHERE p.id=ANY($1::bigint[]) ORDER BY p.id FOR SHARE OF p',
      [productIds],
    );
    if (products.length !== productIds.length)
      throw new NotFoundException('Product not found');
    this.assertSameProductBusinesses(products, candidates);
  }

  private async productReferences(
    manager: EntityManager,
    ids: readonly string[],
  ): Promise<Map<string, ProductReference>> {
    if (!ids.length) return new Map();
    const rows: ProductReference[] = await manager.query(
      `SELECT p.id::text,p.business_id::text,p.provider_id::text,
        p.price_update_target_product_id::text AS price_update_target_id
        FROM products p WHERE p.id=ANY($1::bigint[])`,
      [ids],
    );
    return new Map(rows.map((row) => [row.id, row]));
  }

  private assertSameProductBusinesses(
    products: readonly ProductReference[],
    candidates: ReadonlyMap<string, ProductReference>,
  ): void {
    if (
      products.some((product) => product.business_id !== candidates.get(product.id)?.business_id)
    )
      throw new ConflictException('product:version_conflict');
  }

  private requireTransaction(manager: EntityManager): void {
    if (!manager.queryRunner?.isTransactionActive)
      throw new BadRequestException(
        'Product effect requires an active transaction',
      );
  }

  private async assertMovable(
    manager: EntityManager,
    product: Product,
    businessId: string,
  ): Promise<void> {
    if (product.business_id === businessId) return;
    const [priceLinks]: { present: boolean }[] = await manager.query(`
      SELECT EXISTS(SELECT 1 FROM products WHERE business_id=$1 AND price_update_target_product_id=$2) AS present
    `, [product.business_id, product.id]);
    if (product.price_update_rule || priceLinks?.present)
      throw new ConflictException('product:business_locked');
    const images: { present: boolean }[] = await manager.query(
      'SELECT EXISTS(SELECT 1 FROM product_images WHERE product_id=$1) AS present',
      [product.id],
    );
    if (images[0]?.present)
      throw new ConflictException('product:business_locked');
    const tables: { present: boolean }[] = await manager.query(
      "SELECT to_regclass('sale_items') IS NOT NULL AS present",
    );
    if (tables[0]?.present) {
      const sales: { present: boolean }[] = await manager.query(
        'SELECT EXISTS(SELECT 1 FROM sale_items WHERE product_id=$1) AS present',
        [product.id],
      );
      if (sales[0]?.present)
        throw new ConflictException('product:business_locked');
    }
  }

  private productResponse(product: Product): Product {
    return Object.assign(product, catalogPrice(product));
  }

  private catalogFields<
    T extends { code?: string | null; alias?: string | null; measurement_unit?: ProductMeasurementUnit },
  >(attributes: T, create = false): T {
    rejectRetiredProductFields(attributes);
    const normalized = { ...attributes };
    for (const field of Object.keys(normalized) as (keyof T)[]) {
      if (normalized[field] === undefined) delete normalized[field];
    }
    if (create || attributes.alias !== undefined)
      normalized.alias = normalizeProductAlias(attributes.alias) ?? null;
    else delete normalized.alias;
    if (create || attributes.code !== undefined)
      normalized.code = normalizeProductCode(attributes.code);
    else delete normalized.code;
    if (create && normalized.measurement_unit === undefined)
      normalized.measurement_unit = 'unit';
    else if (normalized.measurement_unit === undefined)
      delete normalized.measurement_unit;
    if (normalized.measurement_unit !== undefined)
      validateProductMeasurementUnit(normalized.measurement_unit);
    return normalized;
  }

  private async persist<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      const driver =
        error && typeof error === 'object' && 'driverError' in error
          ? error.driverError
          : error;
      if (
        driver &&
        typeof driver === 'object' &&
        'code' in driver &&
        driver.code === '23505'
      ) {
        const constraint =
          'constraint' in driver ? driver.constraint : undefined;
        throw new ConflictException(
          constraint === 'uq_products_business_barcode'
            ? 'product:barcode_conflict'
            : 'product:code_conflict',
        );
      }
      throw error;
    }
  }

  private async decorateProducts(
    products: Product[],
    images: boolean,
    actor: ActorReference,
  ): Promise<Product[]> {
    await this.authorizeBusinesses(this.productRepository.manager, actor, [...new Set(products.map(product => product.business_id))]);
    const result = products.map((product) => this.productResponse(product));
    if (!images || !products.length) return result;
    const previous: (Omit<ProductLog, 'stock'> & { stock: number | string })[] =
      await this.productRepository.manager.query(
      `SELECT DISTINCT ON (pl.product_id) pl.* FROM product_logs pl
        JOIN products p ON p.id=pl.product_id
        WHERE pl.product_id=ANY($1::bigint[]) AND (pl.sale_price,pl.cost_price,pl.cost_price_tax,pl.measurement_unit) IS DISTINCT FROM
          (p.sale_price,p.cost_price,p.cost_price_tax,p.measurement_unit)
          AND pl.source NOT IN ('manual','publication')
        ORDER BY pl.product_id,pl.created_at DESC,pl.id DESC`, [products.map((product) => product.id)],
    );
    const previousByProduct = new Map(previous.map((log) => [
      String(log.product_id),
      { ...log, stock: stockQuantityTransformer.from(log.stock) },
    ]));
    for (const product of result) product.previous_price_snapshot = previousByProduct.get(product.id) ?? null;
    if (!this.storage) {
      await this.authorizeBusinesses(this.productRepository.manager, actor, [...new Set(products.map(product => product.business_id))]);
      return result;
    }
    const rows: {
      id: string;
      product_id: string;
      storage_key: string;
      mime_type: string;
      width: number;
      height: number;
      byte_size: number;
    }[] = await this.productRepository.manager.query(
      `SELECT id::text,product_id::text,storage_key,mime_type,width,height,byte_size
        FROM product_images WHERE product_id=ANY($1::bigint[]) AND is_current=true AND status='ready'`,
      [products.map((product) => product.id)],
    );
    const byId = new Map(rows.map((row) => [row.product_id, row]));
    for (const product of result) {
      const row = byId.get(product.id);
      product.image = row
        ? {
            id: row.id,
            url: await this.storage.getSignedFileUrl(row.storage_key, 300),
            mime_type: row.mime_type,
            width: row.width,
            height: row.height,
            byte_size: row.byte_size,
          }
        : null;
    }
    await this.authorizeBusinesses(this.productRepository.manager, actor, [...new Set(products.map(product => product.business_id))]);
    return result;
  }

  async availabilitySummary(
    businessId: string,
    activity: 'active' | 'inactive' | 'all',
    actor: ActorReference,
  ) {
    await this.authorizeBusinesses(
      this.productRepository.manager,
      this.actor(actor),
      [businessId],
    );
    if (!['active', 'inactive', 'all'].includes(activity))
      throw new BadRequestException('product:invalid_activity');
    const [row]: Record<string, string>[] =
      await this.productRepository.manager.query(
        `SELECT count(*)::text AS total,
      count(*) FILTER(WHERE has_stock=true)::text AS available,
      count(*) FILTER(WHERE has_stock=false)::text AS unavailable,
      count(*) FILTER(WHERE has_stock IS NULL)::text AS unknown,
      count(*) FILTER(WHERE track_stock)::text AS tracked,
      count(*) FILTER(WHERE track_stock AND stock > 0)::text AS in_stock,
      count(*) FILTER(WHERE track_stock AND stock = 0)::text AS out_of_stock,
      count(*) FILTER(WHERE NOT track_stock)::text AS untracked
      FROM products WHERE business_id=$1 AND ($2::text='all' OR is_active=($2::text='active'))`,
        [businessId, activity],
      );
    const counts: Record<string, number> = {};
    for (const field of [
      'total', 'available', 'unavailable', 'unknown',
      'tracked', 'in_stock', 'out_of_stock', 'untracked',
    ]) {
      if (
        !row ||
        !/^[0-9]+$/.test(row[field]) ||
        !Number.isSafeInteger(Number(row[field]))
      )
        throw new BadRequestException('product:invalid_aggregate');
      counts[field] = Number(row[field]);
    }
    return { ...counts, activity };
  }

  async findByBarcode(
    businessId: string,
    barcode: string,
    actor?: ActorReference,
  ): Promise<Product> {
    if (typeof barcode !== 'string') throw new BadRequestException('product:invalid_barcode');
    validateBarcode(barcode);
    const current = this.actor(actor);
    await this.authorizeBusinesses(this.productRepository.manager, current, [
      businessId,
    ]);
    const product = await this.productRepository.findOneBy({
      business_id: businessId,
      barcode,
    });
    if (!product) throw new NotFoundException('product:not_found');
    return (await this.decorateProducts([product], true, this.actor(actor)))[0];
  }

  private referenceId(value: string): string {
    if (
      typeof value !== 'string' ||
      value.length > 19 ||
      !/^[0-9]+$/.test(value) ||
      BigInt(value) < 1n ||
      BigInt(value) > 9223372036854775807n
    )
      throw new BadRequestException('Invalid product or provider ID');
    return BigInt(value).toString();
  }

  private logId(value: string): string {
    if (
      typeof value !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      )
    )
      throw new BadRequestException('Invalid product log ID');
    return value.toLowerCase();
  }

  /** Individual and legacy bulk writers share the same relation barrier. */
  private async validateReferenceSet(
    manager: EntityManager,
    references: readonly ProductProvider[],
    previousProviders: readonly (string | null)[] = [],
    concealProvider = false,
  ): Promise<void> {
    if (
      references.some(
        (item) => typeof item.business_id !== 'string' || !item.business_id,
      )
    )
      throw new BadRequestException('Invalid business ID');
    // Business existence, current ownership and parent locks were checked together.
    const providerIds = [
      ...new Set(
        [...previousProviders, ...references.map((item) => item.provider_id)]
          .filter((id): id is string => id != null)
          .map((id) => this.referenceId(id)),
      ),
    ].sort((a, b) =>
      BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0,
    );
    if (!providerIds.length) return;
    const providers: { id: string; business_id: string }[] =
      await manager.query(
        'SELECT p.id::text,p.business_id::text FROM providers p WHERE p.id=ANY($1::bigint[]) ORDER BY p.id FOR SHARE OF p',
        [providerIds],
      );
    const byId = new Map(
      providers.map((provider) => [provider.id, provider.business_id]),
    );
    if (
      references.some(
        (item) =>
          item.provider_id != null &&
          byId.get(this.referenceId(item.provider_id))?.toLowerCase() !==
            item.business_id.toLowerCase(),
      )
    ) {
      if (concealProvider)
        throw new NotFoundException('business:resource_not_found');
      throw new BadRequestException(
        'Provider does not belong to this business',
      );
    }
  }

  private async validateReferences(
    manager: EntityManager,
    businessId: string,
    providerId: string | null | undefined,
  ): Promise<void> {
    return this.validateReferenceSet(manager, [
      { business_id: businessId, provider_id: providerId },
    ]);
  }

  private async lockProductUpdates(
    manager: EntityManager,
    actor: ActorReference,
    items: readonly ProductUpdate[],
    {
      ocr,
      reviewedNativeTarget = false,
      detailBusinessId,
    }: {
      ocr?: OcrProductScope;
      reviewedNativeTarget?: boolean;
      detailBusinessId?: string;
    } = {},
  ): Promise<Map<string, Product>> {
    await this.authorizeBusinesses(manager, actor, [], { lock: true });
    const ids = items.map((item) => this.referenceId(item.id));
    if (new Set(ids).size !== ids.length)
      throw new BadRequestException(
        'A product may appear only once in a bulk update',
      );
    const before = await this.productReferences(manager, ids);
    const exactBusinessId = ocr?.businessId ?? detailBusinessId;
    for (const id of ids) {
      const product = before.get(id);
      if (exactBusinessId && product?.business_id !== exactBusinessId)
        throw new NotFoundException('business:resource_not_found');
      if (!product)
        throw new NotFoundException(`Product with ID "${id}" not found`);
    }
    const destinations = items.map((item, index) => {
      const product = before.get(ids[index])!;
      return {
        business_id: item.business_id ?? product.business_id,
        provider_id:
          item.provider_id === undefined ? product.provider_id : item.provider_id,
      };
    });
    const current = [...before.values()];
    const references = [...destinations, ...(ocr?.references ?? [])];
    const businessIds = [...current, ...references].map((item) => item.business_id);
    await this.authorizeBusinesses(manager, actor, businessIds, { lock: true });
    await this.validateReferenceSet(
      manager,
      references,
      current.map((item) => item.provider_id),
      ocr !== undefined,
    );
    if (!ocr && !reviewedNativeTarget && items.some((item) =>
      item.price_update_rule !== undefined || item.price_update_divisor !== undefined,
    ))
      throw new ConflictException('product:price_update_target_conflict');
    const editsGraph = reviewedNativeTarget && items.some((item, index) =>
      item.price_update_rule !== undefined || (
        item.business_id !== undefined && item.business_id !== before.get(ids[index])?.business_id
      ),
    );
    if (editsGraph || ocr?.priceIntents.some((intent) => intent.rule_scope === 'permanent'))
      await lockProductPriceGraph(manager, businessIds);
    const targetIds = priceRuleTargetIds(ocr?.priceIntents ?? []);
    if (reviewedNativeTarget) {
      for (const [index, item] of items.entries()) {
        if (item.price_update_rule != null)
          targetIds.push(normalizeProductPriceUpdateRule(item.price_update_rule).target_product_id);
        const target = before.get(ids[index])?.price_update_target_id;
        if (target && PRODUCT_PRICE_UPDATE_FIELDS.some((field) => item[field] !== undefined))
          targetIds.push(target);
      }
    }
    const locked = await this.lockPriceProducts(manager, ids, targetIds, businessIds);
    for (const id of ids) {
      const product = locked.get(id);
      if (!product)
        throw new NotFoundException(
          exactBusinessId
            ? 'business:resource_not_found'
            : `Product with ID "${id}" not found`,
        );
      const observed = before.get(id)!;
      if (
        product.business_id !== observed.business_id ||
        product.provider_id !== observed.provider_id ||
        (!ocr && (product.price_update_rule?.target_product_id ?? null) !== (observed.price_update_target_id ?? null))
      )
        throw new ConflictException('product:version_conflict');
    }
    return locked;
  }

  private async lockPriceProducts(
    manager: EntityManager,
    ids: readonly string[],
    targets: readonly string[],
    businessIds: readonly string[],
  ): Promise<Map<string, Product>> {
    if (!ids.length && !targets.length) return new Map();
    const selection = manager.getRepository(Product).createQueryBuilder('product')
      .where('product.id IN (:...ids)', { ids: [...new Set([...ids, ...targets])] });
    if (targets.length)
      selection.andWhere('product.business_id IN (:...priceBusinessIds)', {
        priceBusinessIds: [...new Set(businessIds)],
      });
    const products = await selection.orderBy('product.id', 'ASC')
      .setLock('pessimistic_write').getMany();
    return new Map(products.map((product) => [product.id, product]));
  }

  private productCreation(dto: CreateProductDto) {
    if (dto.is_publish !== undefined && dto.is_publish !== false)
      throw new BadRequestException('product:invalid_publication');
    const attributes = normalizeCatalogSalePrice(this.catalogFields(dto, true));
    const price_update_rule = dto.price_update_rule == null
      ? null
      : normalizeProductPriceUpdateRule(dto.price_update_rule);
    validateCatalogProduct(attributes);
    validateProductStockWrite(undefined, attributes);
    return {
      ...attributes,
      barcode: dto.barcode ?? null,
      offer_price: dto.offer_price ?? null,
      is_offer_enabled: dto.is_offer_enabled ?? false,
      has_stock: dto.has_stock ?? null,
      track_stock: dto.track_stock ?? defaultTrackStock,
      allow_zero_stock_sales: dto.allow_zero_stock_sales ?? false,
      price_update_rule,
      price_update_divisor: normalizeProductPriceUpdateDivisor(dto.price_update_divisor),
      ocr_price_division: null,
      ocr_stock_multiplier: null,
      stock: dto.stock ?? 0,
      is_active: dto.is_active ?? true,
      is_publish: false,
      publication_version: 1,
      version: 1,
    };
  }

  private async productUpdate(
    manager: EntityManager,
    product: Product,
    dto: UpdateProductDto,
    ocrIntent?: OcrCatalogIntent,
    effectiveDetailPatch = false,
  ): Promise<ProductStage> {
    const {
      expected_version,
      expected_publication_version,
      price_update_target_expected_version: _targetVersion,
      ...suppliedAttributes
    } = dto;
    const attributes = normalizeCatalogSalePrice(
      this.catalogFields(suppliedAttributes),
    );
    if (
      Object.hasOwn(attributes, 'has_stock') &&
      typeof attributes.has_stock !== 'boolean'
    )
      throw new BadRequestException('product:invalid_availability');
    if (effectiveDetailPatch) {
      // A unit change requires an explicitly reviewed quantity, even when the
      // same numeric amount counts as the new unit.
      validateProductStockWrite(product, attributes);
      const changingUnit =
        attributes.measurement_unit !== undefined &&
        attributes.measurement_unit !== product.measurement_unit;
      for (const field of Object.keys(attributes) as (keyof typeof attributes)[]) {
        if (
          field !== 'is_publish' &&
          !(field === 'stock' && changingUnit) &&
          attributes[field] === product[field]
        )
          delete attributes[field];
      }
      if (Object.keys(attributes).length === 0)
        return { candidate: product, changedFields: [] };
    }
    const writesPublication = Object.hasOwn(attributes, 'is_publish');
    if (!writesPublication && expected_publication_version !== undefined)
      throw new BadRequestException('product:invalid_publication');
    const hasOcrCatalogWrite =
      ocrIntent?.track_stock !== undefined ||
      ocrIntent?.stock_action !== undefined ||
      ocrIntent?.allow_zero_stock_sales !== undefined ||
      ocrIntent?.ocr_price_division !== undefined ||
      ocrIntent?.ocr_stock_multiplier !== undefined ||
      ocrIntent?.price_update_rule !== undefined;
    const requiresVersion = writesPublication || [
      'alias',
      'barcode',
      'offer_price',
      'is_offer_enabled',
      'has_stock',
      'measurement_unit',
      'track_stock',
      'allow_zero_stock_sales',
      'price_update_rule',
      'price_update_divisor',
      'ocr_price_division',
      'ocr_stock_multiplier',
      'stock',
    ].some((key) => Object.hasOwn(attributes, key)) || hasOcrCatalogWrite;
    checkProductVersion(product, expected_version, requiresVersion);
    let publicationVersion = product.publication_version;
    if (writesPublication) {
      const editorialOnly = !hasOcrCatalogWrite && Object.keys(attributes).length === 1;
      if (typeof attributes.is_publish !== 'boolean')
        throw new BadRequestException('product:invalid_publication');
      checkProductVersion({ version: publicationVersion }, expected_publication_version, true);
      if (attributes.is_publish === product.is_publish) {
        delete attributes.is_publish;
        if (editorialOnly)
          return { candidate: product, changedFields: [] };
      } else {
        if (publicationVersion >= 2147483647)
          throw new ConflictException('product:version_conflict');
        publicationVersion++;
        if (editorialOnly) {
          // The POS uses the catalog version to confirm an open cart.
          const candidate = Object.assign(new Product(), product, {
            is_publish: attributes.is_publish,
            publication_version: publicationVersion,
          });
          return { candidate, changedFields: ['is_publish'] };
        }
      }
    }
    if (product.version >= 2147483647)
      throw new ConflictException('product:version_conflict');
    if (ocrIntent) {
      if (
        ocrIntent.stock_action?.mode === 'add' &&
        attributes.measurement_unit !== undefined &&
        attributes.measurement_unit !== product.measurement_unit
      )
        throw new BadRequestException('product:stock_quantity_required');
      Object.assign(attributes, resolveOcrStockWrite(
        product,
        ocrIntent.track_stock,
        ocrIntent.stock_action,
      ));
      if (ocrIntent.allow_zero_stock_sales !== undefined)
        attributes.allow_zero_stock_sales = ocrIntent.allow_zero_stock_sales;
      if (ocrIntent.ocr_price_division !== undefined)
        attributes.ocr_price_division = ocrIntent.ocr_price_division;
      if (ocrIntent.ocr_stock_multiplier !== undefined)
        attributes.ocr_stock_multiplier = ocrIntent.ocr_stock_multiplier;
    }
    validateProductStockWrite(product, attributes);
    if (attributes.price_update_rule != null)
      attributes.price_update_rule = normalizeProductPriceUpdateRule(attributes.price_update_rule);
    if (attributes.price_update_divisor !== undefined)
      attributes.price_update_divisor = normalizeProductPriceUpdateDivisor(attributes.price_update_divisor);
    if (attributes.ocr_price_division !== undefined)
      attributes.ocr_price_division = normalizeOcrPriceDivision(attributes.ocr_price_division);
    if (attributes.ocr_stock_multiplier != null && !isOcrStockMultiplier(attributes.ocr_stock_multiplier))
      throw new BadRequestException(invalidOcrStockMultiplier);
    await this.assertMovable(
      manager,
      product,
      attributes.business_id ?? product.business_id,
    );
    const candidate = Object.assign(new Product(), product, attributes, {
      version: (product.version ?? 1) + 1,
      publication_version: publicationVersion,
    });
    validateCatalogProduct(candidate);
    return {
      candidate,
      changedFields: (Object.keys(attributes) as (keyof typeof attributes)[]).filter(
        (field) => !effectiveDetailPatch || attributes[field] !== product[field],
      ),
    };
  }

  private async stagePriceUpdate(
    manager: EntityManager,
    locked: ReadonlyMap<string, Product>,
    affected: Set<string>,
    source: Product,
    rule: ProductPriceUpdateRule,
    divisor: number,
    expectedVersion: number | undefined,
  ): Promise<StagedPriceProduct | undefined> {
    const target = locked.get(rule.target_product_id);
    assertPriceUpdateTarget(source, target);
    if (affected.has(target.id))
      throw new ConflictException('product:price_update_overlap');
    if (!Number.isInteger(expectedVersion) || target.version !== expectedVersion)
      throw new ConflictException('product:price_update_target_conflict');
    affected.add(target.id);
    const changes: Partial<Pick<Product, ProductPriceUpdateField>> = {};
    for (const field of rule.fields) {
      const price = divideProductPriceUpdate(field, source[field], divisor);
      if (target[field] !== price) changes[field] = price;
    }
    if (!Object.keys(changes).length) return undefined;
    const stage = await this.productUpdate(manager, target, {
      ...changes,
      expected_version: expectedVersion,
    });
    return { ...stage, source: 'price_rule' };
  }

  private async validatePriceGraphChanges(
    manager: EntityManager,
    locked: ReadonlyMap<string, Product>,
    stages: readonly ProductStage[],
  ): Promise<void> {
    const stagedById = new Map(stages.map(({ candidate }) => [candidate.id, candidate]));
    const changes = stages.flatMap(({ candidate, changedFields }) => {
      if (!changedFields.includes('price_update_rule')) return [];
      const rule = candidate.price_update_rule;
      if (rule)
        assertPriceUpdateTarget(candidate, stagedById.get(rule.target_product_id) ?? locked.get(rule.target_product_id));
      return candidate.id
        ? [{ source_id: candidate.id, target_id: rule?.target_product_id ?? null }]
        : [];
    });
    await assertAcyclicProductPriceRules(manager, changes);
  }

  private async stageCatalogPriceUpdates(
    manager: EntityManager,
    locked: ReadonlyMap<string, Product>,
    stages: readonly ProductStage[],
    commands: readonly UpdateProductDto[],
    reviewedNativeTarget: boolean,
  ): Promise<StagedPriceProduct[]> {
    await this.validatePriceGraphChanges(manager, locked, stages);
    const affected = new Set(stages.map(({ candidate }) => candidate.id));
    const updates: StagedPriceProduct[] = [];
    for (const [index, { candidate }] of stages.entries()) {
      const previous = locked.get(candidate.id)!;
      const rule = previous.price_update_rule;
      const fields = rule?.fields.filter((field) => candidate[field] !== previous[field]);
      if (!rule || !fields?.length) continue;
      if (!reviewedNativeTarget)
        throw new ConflictException('product:price_update_target_conflict');
      const command = commands[index];
      if (command.price_update_rule !== undefined || command.price_update_divisor !== undefined)
        throw new ConflictException('product:price_update_overlap');
      checkProductVersion(previous, command.expected_version, true);
      const effect = await this.stagePriceUpdate(
        manager, locked, affected, candidate, { ...rule, fields },
        previous.price_update_divisor, commands[index].price_update_target_expected_version,
      );
      if (effect) updates.push(effect);
    }
    return updates;
  }

  private async validatePriceRulesForCreation(
    manager: EntityManager,
    products: readonly Omit<Product, 'id'>[],
  ): Promise<void> {
    const withRules = products.filter(({ price_update_rule }) => price_update_rule !== null);
    if (!withRules.length) return;
    const businessIds = withRules.map((product) => product.business_id);
    await lockProductPriceGraph(manager, businessIds);
    const rules = withRules.map(({ price_update_rule }) => price_update_rule);
    const locked = await this.lockPriceProducts(manager, [], priceRuleTargetIds(rules), businessIds);
    for (const source of withRules)
      assertPriceUpdateTarget({ id: '', business_id: source.business_id }, locked.get(source.price_update_rule!.target_product_id));
  }

  private ocrPriceSettings(intent: ProductPriceUpdateIntent | undefined) {
    if (!intent) return {};
    const { target_product_id, fields, divisor, rule_scope, divisor_scope } = intent;
    return {
      ...(rule_scope === 'permanent' ? { price_update_rule: { target_product_id, fields } } : {}),
      ...(divisor_scope === 'permanent' ? { price_update_divisor: divisor } : {}),
    };
  }

  /** Keep the same catalog validators and derived logs as native writers. */
  async prepareOcrConfirmation(
    manager: EntityManager,
    businessId: string,
    providerId: string | null,
    items: readonly OcrProductItem[],
    actor: ActorReference,
  ): Promise<() => Promise<OcrSavedProduct[]>> {
    this.requireTransaction(manager);
    try {
      const invoice = { business_id: businessId, provider_id: providerId };
      const priceIntents = items.flatMap(({ price_update_rule }) => price_update_rule ? [price_update_rule] : []);
      const updates = items.flatMap((item) =>
        item.kind === 'create'
          ? []
          : [{
              id: item.product_id,
              expected_version: item.expected_version,
              expected_publication_version: item.expected_publication_version,
              ...(item.kind === 'update' ? item.product : item.changes),
              ...this.ocrPriceSettings(item.price_update_rule),
            }],
      );
      const explicitCreateProviders = items.flatMap((item) =>
        item.kind === 'create' && item.product.provider_id !== undefined
          ? [{ business_id: businessId, provider_id: item.product.provider_id }]
          : [],
      );
      const locked = await this.lockProductUpdates(manager, actor, updates, {
        ocr: { businessId, references: [invoice, ...explicitCreateProviders], priceIntents },
      });
      const updateById = new Map(
        updates.map(({ id, ...attributes }) => [id, attributes]),
      );
      const products = manager.getRepository(Product);
      const logs = manager.getRepository(ProductLog);
      const staged: StagedPriceProduct[] = [];
      for (const item of items) {
        if (item.kind === 'create') {
          const input = {
            ...invoice,
            ...item.product,
            ...this.ocrPriceSettings(item.price_update_rule),
            ...resolveOcrStockWrite(undefined, item.track_stock, item.stock_action),
            ...(item.allow_zero_stock_sales === undefined
              ? {}
              : { allow_zero_stock_sales: item.allow_zero_stock_sales }),
          };
          const preference = {
            ...(item.ocr_price_division === undefined ? {} : { ocr_price_division: item.ocr_price_division }),
            ...(item.ocr_stock_multiplier === undefined ? {} : { ocr_stock_multiplier: item.ocr_stock_multiplier }),
          };
          staged.push({
            candidate: products.create({ ...this.productCreation(input), ...preference }),
            changedFields: [...Object.keys(input), ...Object.keys(preference)],
            source: 'create',
          });
          continue;
        }
        const previous = locked.get(item.product_id)!;
        const update = await this.productUpdate(
          manager,
          previous,
          updateById.get(item.product_id)!,
          item,
        );
        staged.push({ ...update, source: update.candidate.version === previous.version ? 'publication' : 'update' });
      }
      await this.validatePriceGraphChanges(manager, locked, staged);
      const affected = new Set(updates.map(({ id }) => id));
      const allStages = [...staged];
      for (const [index, { price_update_rule: rule }] of items.entries()) {
        if (!rule) continue;
        const target = await this.stagePriceUpdate(
          manager, locked, affected, staged[index].candidate, rule, rule.divisor, rule.target_expected_version,
        );
        if (target) allStages.push(target);
      }
      return async () => {
        try {
          const logIds = await applyCatalogBalanceChanges(manager, actor.userId, 'ocr_adjust', locked, allStages);
          const saved = await this.persist(() => products.save(allStages.map((entry) => entry.candidate)));
          await logs.save(saved.flatMap((product, index) => {
            const { source, changedFields } = allStages[index];
            if (source === 'publication' && !changedFields.length) return [];
            const log = logs.create(productSnapshot(product, source, actor.userId, changedFields));
            const logId = logIds.get(product.id);
            if (logId) log.id = logId;
            return [log];
          }));
          return saved.slice(0, staged.length).map(({ id, version }) => ({ id, version }));
        } catch (error) {
          this.rethrowOcrFailure(error);
        }
      };
    } catch (error) {
      this.rethrowOcrFailure(error);
    }
  }

  private rethrowOcrFailure(error: unknown): never {
    if (error instanceof HttpException) {
      const status = error.getStatus();
      if (status === 400 || status === 404 || status === 409)
        throw new CashWriteRejection(status, error.message);
    }
    throw error;
  }

  // ---------------------------------------------------------------------------
  // Products
  // ---------------------------------------------------------------------------

  async findAllProducts(
    { page = 1, limit = 10, all = false, includes = true, q }: GetProductsDto,
    maxRows?: number,
    actor?: ActorReference,
  ): Promise<GetProductsResponse> {
    const scope = await resolveBusinessAccess(
      this.productRepository.manager,
      this.actor(actor),
    );
    await this.modules.execute(this.actor(actor).userId, ['/business'], this.productRepository.manager);
    const qb = this.productRepository.createQueryBuilder('product');
    validateRansackEnvelope(q);

    if (includes) {
      qb.leftJoinAndSelect('product.business', 'business');
      qb.leftJoinAndSelect(
        'product.provider',
        'provider',
        'provider.business_id = product.business_id',
      );
    }

    const {
      stock_status_in,
      tracked_stock_lteq,
      sellable_stock_eq,
      price_change_in,
      availability_in,
      barcode_eq,
      barcode_cont,
      has_stock_eq,
      has_stock_null,
      is_offer_enabled_eq,
      search,
      catalog_search,
      code_presence,
      barcode_presence,
      ...cleanQ
    } = q ?? {};
    applyProductLookupFilters(qb, { search, catalog_search, code_presence, barcode_presence });
    if (tracked_stock_lteq !== undefined) {
      qb.andWhere('product.track_stock = true AND product.stock <= :maxTrackedStock', {
        maxTrackedStock: stockQuantityMillis(tracked_stock_lteq) / 1000,
      });
    }
    if (sellable_stock_eq !== undefined) {
      if (typeof sellable_stock_eq !== 'boolean')
        throw new BadRequestException('product:invalid_stock_tracking');
      qb.andWhere('(NOT product.track_stock OR product.allow_zero_stock_sales OR product.stock > 0) = :sellableStock', {
        sellableStock: sellable_stock_eq,
      });
    }
    if (availability_in !== undefined) {
      if (
        !Array.isArray(availability_in) ||
        !availability_in.length ||
        availability_in.some(
          (state) => !['available', 'unavailable', 'unknown'].includes(state),
        )
      )
        throw new BadRequestException('product:invalid_availability');
      const predicates = availability_in.map((state) =>
        state === 'unknown'
          ? 'product.has_stock IS NULL'
          : `product.has_stock=${state === 'available' ? 'true' : 'false'}`,
      );
      qb.andWhere(`(${predicates.join(' OR ')})`);
    }
    if (barcode_eq !== undefined) {
      if (typeof barcode_eq !== 'string') throw new BadRequestException('product:invalid_barcode');
      validateBarcode(barcode_eq);
      qb.andWhere('product.barcode = :catalogBarcode', {
        catalogBarcode: barcode_eq,
      });
    }
    if (barcode_cont !== undefined && (typeof barcode_cont !== 'string' || barcode_cont.length > 255)) throw new BadRequestException('product:invalid_barcode');
    for (const value of [has_stock_eq, has_stock_null, is_offer_enabled_eq]) if (value !== undefined && typeof value !== 'boolean') throw new BadRequestException('product:invalid_availability');
    if (barcode_cont !== undefined)
      qb.andWhere('product.barcode ILIKE :catalogBarcodePart', {
        catalogBarcodePart: `%${barcode_cont.replace(/[\\%_]/g, '\\$&')}%`,
      });
    if (has_stock_eq !== undefined)
      qb.andWhere('product.has_stock = :catalogAvailability', {
        catalogAvailability: has_stock_eq,
      });
    if (has_stock_null !== undefined)
      qb.andWhere(`product.has_stock IS ${has_stock_null ? '' : 'NOT '}NULL`);
    if (is_offer_enabled_eq !== undefined)
      qb.andWhere('product.is_offer_enabled = :catalogOffer', {
        catalogOffer: is_offer_enabled_eq,
      });

    if (stock_status_in) {
      const statuses = Array.isArray(stock_status_in)
        ? stock_status_in
        : [stock_status_in];
      const conditions: string[] = [];
      if (statuses.includes('out')) {
        conditions.push('product.stock <= 0');
      }
      if (
        statuses.includes('low') ||
        statuses.includes('medium') ||
        statuses.includes('medio')
      ) {
        conditions.push('(product.stock > 0 AND product.stock < 10)');
      }
      if (statuses.includes('normal')) {
        conditions.push('product.stock >= 10');
      }
      if (conditions.length > 0) {
        qb.andWhere(`(${conditions.join(' OR ')})`);
      }
    }

    if (price_change_in) {
      const variations = Array.isArray(price_change_in)
        ? price_change_in
        : [price_change_in];
      const conditions: string[] = [];

      const previousSnapshotSql = `SELECT jsonb_build_object('sale_price',pl.sale_price,'measurement_unit',pl.measurement_unit)
        FROM product_logs pl
        WHERE pl.product_id=product.id AND (pl.sale_price,pl.cost_price,pl.cost_price_tax,pl.measurement_unit)
          IS DISTINCT FROM (product.sale_price,product.cost_price,product.cost_price_tax,product.measurement_unit)
          AND pl.source NOT IN ('manual','publication')
        ORDER BY pl.created_at DESC,pl.id DESC LIMIT 1`;
      const previousPrice = `(price_baseline.value->>'sale_price')::integer`;

      if (
        variations.includes('increased') ||
        variations.includes('up') ||
        variations.includes('subio')
      ) {
        conditions.push(`product.sale_price > ${previousPrice}`);
      }
      if (
        variations.includes('decreased') ||
        variations.includes('down') ||
        variations.includes('bajo')
      ) {
        conditions.push(`product.sale_price < ${previousPrice}`);
      }
      if (
        variations.includes('unchanged') ||
        variations.includes('same') ||
        variations.includes('mantuvo')
      ) {
        conditions.push(`product.sale_price = ${previousPrice}`);
      }
      if (conditions.length > 0) {
        // Select the latest actual snapshot first. A different unit cannot be
        // replaced by an older matching unit or be counted as an unchanged price.
        qb.andWhere(`EXISTS(SELECT 1 FROM (SELECT COALESCE((${previousSnapshotSql}),
          jsonb_build_object('sale_price',product.sale_price,'measurement_unit',product.measurement_unit)) AS value) price_baseline
          WHERE price_baseline.value->>'measurement_unit'=product.measurement_unit
          AND (${conditions.join(' OR ')}))`);
      }
    }

    applyRansack(qb, cleanQ, 'product', RANSACK_POLICIES.product);

    if (!cleanQ?.s) {
      qb.addOrderBy('product.created_at', 'DESC');
    }
    if (!/^id(?:\s|$)/i.test(cleanQ?.s?.trim() ?? ''))
      qb.addOrderBy('product.id', 'ASC');

    scopeBusinessQuery(qb, 'product.business_id', scope);
    if (all) {
      if (maxRows !== undefined) {
        if (!Number.isSafeInteger(maxRows) || maxRows < 1 || maxRows > 1000)
          throw new BadRequestException('Export row limit is invalid');
        qb.take(maxRows + 1);
      }
      const data = await this.decorateProducts(await qb.getMany(), includes, this.actor(actor));
      return {
        data,
        meta: {
          page: 1,
          limit: data.length,
          total_items: data.length,
          total_pages: 1,
        },
      };
    }

    const [data, total_items] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const total_pages = Math.ceil(total_items / limit);

    return {
      data: await this.decorateProducts(data, includes, this.actor(actor)),
      meta: {
        page,
        limit,
        total_items,
        total_pages,
      },
    };
  }

  async findOneProduct(id: string, actor?: ActorReference): Promise<Product> {
    const scope = await resolveBusinessAccess(
      this.productRepository.manager,
      this.actor(actor),
    );
    await this.modules.execute(this.actor(actor).userId, ['/business'], this.productRepository.manager);
    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.business', 'business')
      .leftJoinAndSelect(
        'product.provider',
        'provider',
        'provider.business_id = product.business_id',
      )
      .where('product.id = :productId', { productId: this.referenceId(id) });
    scopeBusinessQuery(qb, 'product.business_id', scope);
    const product = await qb.getOne();
    if (!product) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }
    return (await this.decorateProducts([product], true, this.actor(actor)))[0];
  }

  async createProduct(
    createDto: CreateProductDto,
    manager?: EntityManager,
    actor?: ActorReference,
  ): Promise<Product> {
    const current = this.actor(actor);
    if (!manager)
      return this.productRepository.manager.transaction((tx) =>
        this.createProduct(createDto, tx, current),
      );
    this.requireTransaction(manager);
    await this.authorizeBusinesses(manager, current, [createDto.business_id], {
      lock: true,
    });
    const products = manager.getRepository(Product);
    const logs = manager.getRepository(ProductLog);
    const attributes = this.productCreation(createDto);
    await this.validateReferences(
      manager,
      createDto.business_id,
      createDto.provider_id,
    );
    const product = products.create(attributes);
    await this.validatePriceRulesForCreation(manager, [product]);
    const savedProduct = await this.persist(() => products.save(product));

    // Automatically record snapshot in product_logs
    const log = logs.create(
      productSnapshot(
        savedProduct,
        'create',
        current.userId,
        Object.keys(attributes),
      ),
    );
    await logs.save(log);

    return this.productResponse(savedProduct);
  }

  async createBulkProducts(
    bulkDto: BulkCreateProductDto,
    manager?: EntityManager,
    actor?: ActorReference,
  ): Promise<Product[]> {
    const current = this.actor(actor);
    if (!manager)
      return this.productRepository.manager.transaction((tx) =>
        this.createBulkProducts(bulkDto, tx, current),
      );
    this.requireTransaction(manager);
    await this.authorizeBusinesses(
      manager,
      current,
      bulkDto.items.map((item) => item.business_id),
      { lock: true },
    );
    const products = manager.getRepository(Product);
    const productLogs = manager.getRepository(ProductLog);
    await this.validateReferenceSet(manager, bulkDto.items);
    const attributes = bulkDto.items.map((item) => this.productCreation(item));
    const created = products.create(attributes);
    await this.validatePriceRulesForCreation(manager, created);
    const savedProducts = await this.persist(() => products.save(created));
    const logs = savedProducts.map((prod, index) =>
      productLogs.create(
        productSnapshot(
          prod,
          'create',
          current.userId,
          Object.keys(attributes[index]),
        ),
      ),
    );
    await productLogs.save(logs);
    return savedProducts.map((product) => this.productResponse(product));
  }

  async updateProduct(
    id: string,
    updateDto: UpdateProductDto,
    manager?: EntityManager,
    actor?: ActorReference,
    reviewedNativeTarget = false,
  ): Promise<Product> {
    const current = this.actor(actor);
    id = this.referenceId(id);
    if (!manager)
      return this.productRepository.manager.transaction((tx) =>
        this.updateProduct(id, updateDto, tx, current, reviewedNativeTarget),
      );
    this.requireTransaction(manager);
    const locked = await this.lockProductUpdates(
      manager, current, [{ ...updateDto, id }], { reviewedNativeTarget },
    );
    const previous = locked.get(id)!;
    const stage = await this.productUpdate(manager, previous, updateDto);
    if (stage.candidate === previous) return this.productResponse(previous);
    const source = stage.candidate.version === previous.version ? 'publication' : 'update';
    const derived = source === 'publication' ? [] : await this.stageCatalogPriceUpdates(
      manager, locked, [stage], [updateDto], reviewedNativeTarget,
    );
    return this.persistProductUpdate(manager, locked, stage, derived, source, current);
  }

  async updateProductDetail({
    businessId,
    productId,
    update,
    imageIds,
    manager,
    actor,
  }: {
    businessId: string;
    productId: string;
    update: UpdateProductDto;
    imageIds?: string[];
    manager: EntityManager;
    actor: ActorReference;
  }): Promise<Product> {
    this.requireTransaction(manager);
    const locked = await this.lockProductUpdates(manager, actor, [{ ...update, id: productId }], {
      reviewedNativeTarget: true,
      detailBusinessId: businessId,
    });
    const previous = locked.get(productId)!;
    checkProductVersion(previous, update.expected_version, true);
    const stage = await this.productUpdate(manager, previous, update, undefined, true);
    const gallery = imageIds === undefined
      ? undefined
      : await applyProductGallery(manager, { product: previous, imageIds, actorId: actor.userId });
    if (!gallery?.changed && stage.candidate === previous)
      return this.productResponse(previous);

    const writesCatalog = stage.candidate.version !== previous.version;
    const derived = writesCatalog
      ? await this.stageCatalogPriceUpdates(manager, locked, [stage], [update], true)
      : [];
    const source = writesCatalog ? 'update' : gallery?.changed ? 'image' : 'publication';
    if (gallery?.changed) {
      if (!writesCatalog) {
        if (previous.version >= 2147483647)
          throw new ConflictException('product:version_conflict');
        stage.candidate = Object.assign(new Product(), stage.candidate, {
          version: previous.version + 1,
        });
      }
      stage.changedFields.push('image_id');
    }
    return this.persistProductUpdate(
      manager,
      locked,
      stage,
      derived,
      source,
      actor,
      gallery?.changed ? gallery.coverId : undefined,
    );
  }

  private async persistProductUpdate(
    manager: EntityManager,
    locked: ReadonlyMap<string, Product>,
    stage: ProductStage,
    derived: readonly StagedPriceProduct[],
    source: 'update' | 'publication' | 'image',
    actor: ActorReference,
    imageId?: string | null,
  ): Promise<Product> {
    const products = manager.getRepository(Product);
    const logs = manager.getRepository(ProductLog);
    const logIds = await applyCatalogBalanceChanges(manager, actor.userId, 'manual_adjust', locked, [stage]);
    const savedProduct = await this.persist(() => products.save(stage.candidate));
    const log = logs.create(
      productSnapshot(savedProduct, source, actor.userId, stage.changedFields, imageId),
    );
    const logId = logIds.get(savedProduct.id);
    if (logId) log.id = logId;
    if (derived.length) {
      const savedTargets = await this.persist(() => products.save(derived.map(({ candidate }) => candidate)));
      await logs.save([log, ...savedTargets.map((product, index) => logs.create(
        productSnapshot(product, derived[index].source, actor.userId, derived[index].changedFields),
      ))]);
    } else {
      await logs.save(log);
    }

    return this.productResponse(savedProduct);
  }

  async updateBulkProducts(
    bulkDto: BulkUpdateProductDto,
    manager?: EntityManager,
    actor?: ActorReference,
    reviewedNativeTarget = false,
  ): Promise<Product[]> {
    const current = this.actor(actor);
    if (bulkDto.items.some((item) => 'is_publish' in item || 'expected_publication_version' in item))
      throw new BadRequestException('product:invalid_publication');
    if (!manager)
      return this.productRepository.manager.transaction((tx) =>
        this.updateBulkProducts(bulkDto, tx, current, reviewedNativeTarget),
      );
    this.requireTransaction(manager);
    const products = manager.getRepository(Product);
    const productLogs = manager.getRepository(ProductLog);
    const locked = await this.lockProductUpdates(
      manager, current, bulkDto.items, { reviewedNativeTarget },
    );
    const updates: StagedPriceProduct[] = [];
    for (const { id, ...attributes } of bulkDto.items) {
      const source = locked.get(this.referenceId(id))!;
      const stage = await this.productUpdate(manager, source, attributes);
      updates.push({ ...stage, source: 'update' });
    }
    const derived = await this.stageCatalogPriceUpdates(
      manager, locked, updates, bulkDto.items, reviewedNativeTarget,
    );
    const stages = [...updates, ...derived];
    const logIds = await applyCatalogBalanceChanges(manager, current.userId, 'manual_adjust', locked, stages);
    const savedProducts = await this.persist(() => products.save(stages.map(({ candidate }) => candidate)));
    await productLogs.save(savedProducts.map((product, index) => {
      const log = productLogs.create(
        productSnapshot(product, stages[index].source, current.userId, stages[index].changedFields),
      );
      const logId = logIds.get(product.id);
      if (logId) log.id = logId;
      return log;
    }));
    return savedProducts.slice(0, updates.length).map((product) => this.productResponse(product));
  }

  // ---------------------------------------------------------------------------
  // Product Logs
  // ---------------------------------------------------------------------------

  async findAllLogs(
    {
      page = 1,
      limit = 10,
      all = false,
      includes = true,
      q,
    }: GetProductLogsDto,
    actor?: ActorReference,
    view: ProductLogView = 'all',
  ): Promise<GetProductLogsResponse> {
    const scope = await resolveBusinessAccess(
      this.productLogRepository.manager,
      this.actor(actor),
    );
    await this.modules.execute(this.actor(actor).userId, ['/business'], this.productLogRepository.manager);
    const qb = this.productLogRepository.createQueryBuilder('product_log');
    validateRansackEnvelope(q);

    if (includes) {
      qb.leftJoinAndSelect('product_log.product', 'product');
    } else qb.innerJoin('product_log.product', 'product');

    if (view === 'commercial') qb.andWhere("product_log.event_type <> 'publication'");
    applyRansack(qb, q, 'product_log', RANSACK_POLICIES.product_log);
    if (!/^id(?:\s|$)/i.test(q?.s?.trim() ?? ''))
      qb.addOrderBy('product_log.id', 'ASC');

    scopeBusinessQuery(qb, 'product.business_id', scope);
    if (all) {
      const data = await qb.getMany();
      return {
        data,
        meta: {
          page: 1,
          limit: data.length,
          total_items: data.length,
          total_pages: 1,
        },
      };
    }

    const [data, total_items] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const total_pages = Math.ceil(total_items / limit);

    return {
      data,
      meta: {
        page,
        limit,
        total_items,
        total_pages,
      },
    };
  }

  async findOneLog(id: string, actor?: ActorReference, view: ProductLogView = 'all'): Promise<ProductLog> {
    const scope = await resolveBusinessAccess(
      this.productLogRepository.manager,
      this.actor(actor),
    );
    await this.modules.execute(this.actor(actor).userId, ['/business'], this.productLogRepository.manager);
    const qb = this.productLogRepository
      .createQueryBuilder('product_log')
      .innerJoinAndSelect('product_log.product', 'product')
      .where('product_log.id = :logId', { logId: this.logId(id) });
    if (view === 'commercial') qb.andWhere("product_log.event_type <> 'publication'");
    scopeBusinessQuery(qb, 'product.business_id', scope);
    const log = await qb.getOne();
    if (!log) {
      throw new NotFoundException(`ProductLog with ID "${id}" not found`);
    }
    return log;
  }

  async createLog(
    dto: CreateProductLogDto,
    manager?: EntityManager,
    actor?: ActorReference,
  ): Promise<ProductLog> {
    const current = this.actor(actor);
    if (!manager)
      return this.productLogRepository.manager.transaction((tx) =>
        this.createLog(dto, tx, current),
      );
    this.requireTransaction(manager);
    await this.authorizeProducts(manager, [dto.product_id], current);
    const logs = manager.getRepository(ProductLog);
    const log = logs.create({
      ...this.catalogFields(dto, true),
      source: 'manual',
      event_type: 'manual',
      actor_id: current.userId,
    });
    return logs.save(log);
  }

  async createBulkLogs(
    dto: BulkCreateProductLogDto,
    manager?: EntityManager,
    actor?: ActorReference,
  ): Promise<ProductLog[]> {
    const current = this.actor(actor);
    if (!manager)
      return this.productLogRepository.manager.transaction((tx) =>
        this.createBulkLogs(dto, tx, current),
      );
    this.requireTransaction(manager);
    await this.authorizeProducts(
      manager,
      dto.items.map((item) => item.product_id),
      current,
    );
    const logs = manager.getRepository(ProductLog);
    return logs.save(
      logs.create(
        dto.items.map((item) => ({
          ...this.catalogFields(item, true),
          source: 'manual',
          event_type: 'manual',
          actor_id: current.userId,
        })),
      ),
    );
  }

  async updateLog(
    id: string,
    dto: UpdateProductLogDto,
    manager?: EntityManager,
    actor?: ActorReference,
  ): Promise<ProductLog> {
    const current = this.actor(actor);
    id = this.logId(id);
    if (!manager)
      return this.productLogRepository.manager.transaction((tx) =>
        this.updateLog(id, dto, tx, current),
      );
    this.requireTransaction(manager);
    await this.authorizeBusinesses(manager, current, [], { lock: true });
    const logs = manager.getRepository(ProductLog);
    const log = await logs.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!log)
      throw new NotFoundException(`ProductLog with ID "${id}" not found`);
    await this.authorizeProducts(
      manager,
      [log.product_id, dto.product_id ?? log.product_id],
      current,
    );
    Object.assign(log, this.catalogFields(dto), {
      source: 'manual',
      event_type: 'manual',
      actor_id: current.userId,
      product_version: null,
    });
    return logs.save(log);
  }

  async updateBulkLogs(
    dto: BulkUpdateProductLogDto,
    manager?: EntityManager,
    actor?: ActorReference,
  ): Promise<ProductLog[]> {
    const current = this.actor(actor);
    if (!manager)
      return this.productLogRepository.manager.transaction((tx) =>
        this.updateBulkLogs(dto, tx, current),
      );
    this.requireTransaction(manager);
    await this.authorizeBusinesses(manager, current, [], { lock: true });
    const ids = dto.items.map((item) => this.logId(item.id));
    if (new Set(ids.map((id) => id.toLowerCase())).size !== ids.length)
      throw new BadRequestException(
        'A product log may appear only once in a bulk update',
      );
    const logs = manager.getRepository(ProductLog);
    const selected = await logs
      .createQueryBuilder('product_log')
      .where('product_log.id IN (:...ids)', { ids })
      .orderBy('product_log.id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();
    if (selected.length !== ids.length)
      throw new NotFoundException('ProductLog not found');
    const byId = new Map(selected.map((log) => [log.id.toLowerCase(), log]));
    const candidates = dto.items.map(({ id, ...attrs }) =>
      Object.assign(new ProductLog(), byId.get(id.toLowerCase())!, this.catalogFields(attrs), {
        source: 'manual',
        event_type: 'manual',
        actor_id: current.userId,
        product_version: null,
      }),
    );
    await this.authorizeProducts(
      manager,
      [...selected, ...candidates].map((log) => log.product_id),
      current,
    );
    return logs.save(candidates);
  }
}
