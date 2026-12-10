import { Injectable, NotFoundException } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { EcommerceAuthority, type EcommerceTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import type {
  CategoryAssignmentOptionDto,
  CategoryAssignmentQueryDto,
  CategoryAssignmentTargetDto,
  ReadCategoryAssignmentResponseDto,
  ReplaceCategoryAssignmentDto,
  ReplaceCategoryAssignmentResponseDto,
} from '../dto/category-assignment.dto.js';

const maximumVersion = 9223372036854775807n;

type AssignmentStore = { storeId: string; version: string };

async function findStore(
  { manager, businessId }: EcommerceTransaction,
  productId: string,
  lockProduct: boolean,
): Promise<AssignmentStore | null> {
  if (!isCatalogId(productId)) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
  }
  const [product]: { id: string }[] = await manager.query(
    `SELECT id FROM products WHERE business_id=$1 AND id=$2${lockProduct ? ' FOR KEY SHARE' : ''}`,
    [businessId, productId],
  );
  if (!product) throw new NotFoundException('business:resource_not_found');

  const [store]: AssignmentStore[] = await manager.query(
    `SELECT s.id AS "storeId", COALESCE(a.version, 0)::text AS version
       FROM ecommerce_stores s
       LEFT JOIN ecommerce_product_category_sets a
         ON a.business_id=s.business_id AND a.store_id=s.id AND a.product_id=$2
      WHERE s.business_id=$1 AND s.default_locale IS NOT NULL`,
    [businessId, productId],
  );
  return store ?? null;
}

function readSelection(
  { manager, businessId }: EcommerceTransaction,
  storeId: string,
  productId: string,
): Promise<CategoryAssignmentOptionDto[]> {
  return manager.query(
    `SELECT c.id, c.name, c.slug, c.is_active AS "isActive"
       FROM ecommerce_product_category_members m
       JOIN ecommerce_categories c
         ON c.business_id=m.business_id AND c.store_id=m.store_id AND c.id=m.category_id
      WHERE m.business_id=$1 AND m.store_id=$2 AND m.product_id=$3
      ORDER BY lower(c.name), c.id`,
    [businessId, storeId, productId],
  );
}

@Injectable()
export class CategoryAssignmentUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  read(
    actor: ActorReference,
    { businessId, productId }: CategoryAssignmentTargetDto,
    query: CategoryAssignmentQueryDto,
  ): Promise<ReadCategoryAssignmentResponseDto> {
    return this.authority.read(actor, businessId, async scope => {
      const store = await findStore(scope, productId, false);
      const target = { businessId: scope.businessId, productId };
      if (!store) {
        return { ...target, storeId: null, version: '0', selected: [], items: [], nextCursor: null };
      }
      const { storeId, version } = store;
      const selected = await readSelection(scope, storeId, productId);
      const limit = Number(query.limit ?? 20);
      const escapedSearch = query.search?.trim().replace(/[\\%_]/g, '\\$&') || null;
      const candidates: CategoryAssignmentOptionDto[] = await scope.manager.query(
        `SELECT id, name, slug, is_active AS "isActive"
           FROM ecommerce_categories
          WHERE business_id=$1 AND store_id=$2 AND is_active
            AND ($3::text IS NULL OR name ILIKE '%' || $3 || '%' OR slug ILIKE '%' || $3 || '%')
            AND ($4::uuid IS NULL OR id > $4)
          ORDER BY id
          LIMIT $5`,
        [scope.businessId, storeId, escapedSearch, query.cursor ?? null, limit + 1],
      );
      const items = candidates.slice(0, limit);
      const nextCursor = candidates.length > limit ? items.at(-1)!.id : null;
      return { ...target, storeId, version, selected, items, nextCursor };
    });
  }

  replace(
    actor: ActorReference,
    { businessId, productId }: CategoryAssignmentTargetDto,
    input: ReplaceCategoryAssignmentDto,
    requestKey: string,
  ): Promise<ReplaceCategoryAssignmentResponseDto> {
    const { expectedVersion } = input;
    if (BigInt(expectedVersion) > maximumVersion) {
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
    }
    const storeId = input.storeId.toLowerCase();
    const categoryIds = input.categoryIds.map(id => id.toLowerCase()).sort();

    return this.authority.write(actor, businessId, async scope => {
      const store = await findStore(scope, productId, true);
      if (!store || storeId !== store.storeId) {
        throw ecommerceError(404, 'ASSIGNMENT_NOT_AVAILABLE', 'assignment_not_available');
      }
      return runEcommerceCommand(scope, {
        storeId, operation: 'assign_product_categories', requestKey,
        command: { productId, expectedVersion, categoryIds },
      }, async () => {
        const { manager } = scope;
        if (expectedVersion !== store.version || BigInt(store.version) === maximumVersion) {
          throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
        }
        const selected = await readSelection(scope, storeId, productId);
        const previous = new Set(selected.map(category => category.id));
        const current: CategoryAssignmentOptionDto[] = await manager.query(
          `SELECT id, name, slug, is_active AS "isActive"
             FROM ecommerce_categories
            WHERE business_id=$1 AND store_id=$2 AND id=ANY($3::uuid[])
            ORDER BY lower(name), id`,
          [scope.businessId, storeId, categoryIds],
        );
        if (current.length !== categoryIds.length) {
          throw new NotFoundException('business:resource_not_found');
        }
        if (current.some(category => !category.isActive && !previous.has(category.id))) {
          throw ecommerceError(409, 'CATEGORY_INACTIVE', 'assignment_inactive');
        }
        const [{ version }]: { version: string }[] = await manager.query(
          `INSERT INTO ecommerce_product_category_sets(business_id, store_id, product_id, version)
           VALUES ($1,$2,$3,1)
           ON CONFLICT (business_id, store_id, product_id) DO UPDATE
           SET version=ecommerce_product_category_sets.version+1, updated_at=clock_timestamp()
           RETURNING version::text AS version`,
          [scope.businessId, storeId, productId],
        );
        await manager.query(
          `DELETE FROM ecommerce_product_category_members
            WHERE business_id=$1 AND store_id=$2 AND product_id=$3
              AND NOT (category_id=ANY($4::uuid[]))`,
          [scope.businessId, storeId, productId, categoryIds],
        );
        await manager.query(
          `INSERT INTO ecommerce_product_category_members(business_id, store_id, product_id, category_id)
           SELECT $1, $2, $3, category_id FROM unnest($4::uuid[]) AS categories(category_id)
           ON CONFLICT DO NOTHING`,
          [scope.businessId, storeId, productId, categoryIds],
        );
        return {
          storeId,
          result: { businessId: scope.businessId, productId, storeId, version, selected: current, requestKey },
        };
      });
    });
  }
}
