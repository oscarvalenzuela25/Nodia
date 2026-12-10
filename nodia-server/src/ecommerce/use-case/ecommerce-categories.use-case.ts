import { Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { QueryDeepPartialEntity } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type {
  ChangeEcommerceCategoryStatusDto, CreateEcommerceCategoryDto, EcommerceCategoryDto,
  ListEcommerceCategoriesDto, ListEcommerceCategoriesResponseDto, MutateEcommerceCategoryResponseDto,
  ReadEcommerceCategoryResponseDto, UpdateEcommerceCategoryDto,
} from '../dto/ecommerce-category.dto.js';
import { EcommerceAuthority, type EcommerceTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import {
  assertEcommerceStoreConfigured, assertEcommerceVersion, requireEcommerceStore,
} from '../ecommerce-store-scope.js';
import { EcommerceCategory } from '../entities/ecommerce-category.entity.js';

function categoryQuery({ manager, businessId }: EcommerceTransaction, storeId: string) {
  return manager.getRepository(EcommerceCategory).createQueryBuilder('category')
    .select('category.id', 'id')
    .addSelect('category.business_id', 'businessId')
    .addSelect('category.store_id', 'storeId')
    .addSelect('category.name', 'name')
    .addSelect('category.slug', 'slug')
    .addSelect('category.is_active', 'isActive')
    .addSelect('category.version', 'version')
    .addSelect(`EXISTS (
      SELECT 1 FROM ecommerce_product_category_members AS member
      WHERE member.business_id=category.business_id
        AND member.store_id=category.store_id
        AND member.category_id=category.id
    )`, 'hasAssignments')
    .where('category.business_id=:businessId AND category.store_id=:storeId', { businessId, storeId });
}

async function readCategory(scope: EcommerceTransaction, storeId: string, categoryId: string) {
  const category = await categoryQuery(scope, storeId)
    .andWhere('category.id=:categoryId', { categoryId })
    .getRawOne<EcommerceCategoryDto>();
  if (!category) throw new NotFoundException('business:resource_not_found');
  return category;
}

function parseCursor(value: string | undefined) {
  if (value === undefined) return null;
  const id = Buffer.from(value, 'base64url').toString('utf8');
  if (!isUUID(id, '4') || Buffer.from(id).toString('base64url') !== value) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', {
      cursor: 'business:ecommerce.invalid_input',
    });
  }
  return id;
}

async function requireConfiguredStore(scope: EcommerceTransaction, storeId: string) {
  const store = await requireEcommerceStore(scope, storeId);
  assertEcommerceStoreConfigured(store);
  return store.id;
}

function rethrowCategoryWriteError(error: unknown): never {
  if (error && typeof error === 'object' && 'constraint' in error &&
      error.constraint === 'uq_ecommerce_categories_slug') {
    throw ecommerceError(409, 'SLUG_CONFLICT', 'slug_conflict', {
      slug: 'business:ecommerce.slug_conflict',
    });
  }
  throw error;
}

@Injectable()
export class EcommerceCategoriesUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  list(
    actor: ActorReference,
    storeId: string,
    dto: ListEcommerceCategoriesDto,
  ): Promise<ListEcommerceCategoriesResponseDto> {
    const cursor = parseCursor(dto.cursor);
    const limit = dto.limit ?? 20;
    const status = dto.status ?? 'active';
    return this.authority.read(actor, dto.businessId, async scope => {
      const resolvedStoreId = await requireConfiguredStore(scope, storeId);
      const categories = categoryQuery(scope, resolvedStoreId);
      if (status !== 'all') {
        categories.andWhere('category.is_active=:isActive', { isActive: status === 'active' });
      }
      if (dto.search) {
        categories.andWhere(
          '(strpos(lower(category.name),lower(:search)) > 0 OR strpos(category.slug,lower(:search)) > 0)',
          { search: dto.search },
        );
      }
      if (cursor) categories.andWhere('category.id>:cursor', { cursor });
      const rows = await categories.orderBy('category.id', 'ASC').limit(limit + 1).getRawMany<EcommerceCategoryDto>();
      const items = rows.slice(0, limit);
      return {
        items,
        nextCursor: rows.length > limit ? Buffer.from(items[items.length - 1].id).toString('base64url') : null,
      };
    });
  }

  read(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    categoryId: string,
  ): Promise<ReadEcommerceCategoryResponseDto> {
    return this.authority.read(actor, businessId, async scope => {
      const resolvedStoreId = await requireConfiguredStore(scope, storeId);
      return { category: await readCategory(scope, resolvedStoreId, categoryId) };
    });
  }

  create(
    actor: ActorReference,
    storeId: string,
    requestKey: string,
    { businessId, name, slug }: CreateEcommerceCategoryDto,
  ): Promise<MutateEcommerceCategoryResponseDto> {
    return this.authority.write(actor, businessId, async scope => {
      const resolvedStoreId = await requireConfiguredStore(scope, storeId);
      return runEcommerceCommand(scope, {
        storeId: resolvedStoreId, operation: 'create_category', requestKey, command: { name, slug },
      }, async () => {
        const [inserted]: { id: string }[] = await scope.manager.query(
          `INSERT INTO ecommerce_categories (business_id,store_id,name,slug,created_by,updated_by)
             VALUES ($1,$2,$3,$4,$5,$5) RETURNING id`,
          [scope.businessId, resolvedStoreId, name, slug, scope.actorId],
        ).catch(rethrowCategoryWriteError);
        const category = await readCategory(scope, resolvedStoreId, inserted.id);
        return { storeId: resolvedStoreId, result: { requestKey, category } };
      });
    });
  }

  update(
    actor: ActorReference,
    storeId: string,
    categoryId: string,
    requestKey: string,
    { businessId, expectedVersion, name, slug }: UpdateEcommerceCategoryDto,
  ): Promise<MutateEcommerceCategoryResponseDto> {
    return this.writeCategory(
      actor, businessId, storeId, categoryId, requestKey, 'update_category', expectedVersion,
      { name, slug }, () => ({ name, slug }),
    );
  }

  changeStatus(
    actor: ActorReference,
    storeId: string,
    categoryId: string,
    requestKey: string,
    { businessId, expectedVersion, isActive, reason }: ChangeEcommerceCategoryStatusDto,
  ): Promise<MutateEcommerceCategoryResponseDto> {
    const statusReason = reason || null;
    return this.writeCategory(
      actor, businessId, storeId, categoryId, requestKey, 'change_category_status', expectedVersion,
      { isActive, reason: statusReason },
      current => {
        if (current.isActive === isActive) return null;
        if (current.hasAssignments && !statusReason) {
          throw ecommerceError(400, 'REASON_REQUIRED', 'reason_required', {
            reason: 'business:ecommerce.reason_required',
          });
        }
        return { is_active: isActive, status_reason: statusReason };
      },
    );
  }

  private writeCategory(
    actor: ActorReference,
    businessId: string,
    storeId: string,
    id: string,
    requestKey: string,
    operation: 'update_category' | 'change_category_status',
    expectedVersion: string,
    command: object,
    changes: (current: EcommerceCategoryDto) => QueryDeepPartialEntity<EcommerceCategory> | null,
  ) {
    const categoryId = id.toLowerCase();
    return this.authority.write(actor, businessId, async scope => {
      const resolvedStoreId = await requireConfiguredStore(scope, storeId);
      return runEcommerceCommand(scope, {
        storeId: resolvedStoreId, operation, requestKey, command: { categoryId, expectedVersion, ...command },
      }, async () => {
        const current = await readCategory(scope, resolvedStoreId, categoryId);
        assertEcommerceVersion(current.version, expectedVersion);
        const payload = changes(current);
        if (!payload) return { storeId: resolvedStoreId, result: { requestKey, category: current } };
        const updated = await scope.manager.getRepository(EcommerceCategory).update(
          { id: categoryId, business_id: scope.businessId, store_id: resolvedStoreId, version: expectedVersion },
          {
            ...payload,
            version: () => 'version + 1',
            updated_at: () => 'clock_timestamp()',
            updated_by: scope.actorId,
          },
        ).catch(rethrowCategoryWriteError);
        if (updated.affected !== 1) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
        const category = await readCategory(scope, resolvedStoreId, categoryId);
        return { storeId: resolvedStoreId, result: { requestKey, category } };
      });
    });
  }
}
