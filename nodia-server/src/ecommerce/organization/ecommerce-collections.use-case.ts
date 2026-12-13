import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { EcommerceCollectionsRepository } from './ecommerce-collections.repository.js';
import {
  collectionLimit, type ChangeEcommerceCollectionPublicationDto,
  type ListEcommerceCollectionsDto, type SaveEcommerceCollectionDto, type UpdateEcommerceCollectionDto,
} from './organization.dto.js';
import { recordOrganizationPublication, requireOrganizationWritable } from './organization-publication.js';

function ensureEditable(state: 'draft' | 'published' | 'archived') {
  if (state === 'archived') throw ecommerceError(409, 'COLLECTION_ARCHIVED', 'collection_archived');
}

@Injectable()
export class EcommerceCollectionsUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly collections: EcommerceCollectionsRepository,
  ) {}

  list(actor: ActorReference, storeId: string, query: ListEcommerceCollectionsDto) {
    return this.authority.readCatalog(actor, query.businessId, storeId, scope => this.collections.page(scope, query));
  }

  detail(actor: ActorReference, businessId: string, storeId: string, id: string) {
    return this.authority.readCatalog(actor, businessId, storeId, async scope =>
      this.collections.detail(scope, await this.collections.requireCollection(scope, id)));
  }

  save(
    actor: ActorReference, storeId: string, requestKey: string, dto: SaveEcommerceCollectionDto,
    edit?: { id: string; expectedVersion: UpdateEcommerceCollectionDto['expectedVersion'] },
  ) {
    const operation = edit ? 'edit_collection' : 'create_collection';
    const memberIds = dto.memberIds.map(id => id.toLowerCase());
    const { slug, title, description = null } = dto;
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation, requestKey,
      command: { edit, slug, title, description, memberIds },
    }, async () => {
      requireOrganizationWritable(scope);
      if (edit) {
        const current = await this.collections.requireCollection(scope, edit.id);
        assertEcommerceVersion(current.version, edit.expectedVersion);
        ensureEditable(current.state);
      } else if (!await this.collections.canCreate(scope, collectionLimit)) {
        throw ecommerceError(409, 'COLLECTION_LIMIT_REACHED', 'collection_limit_reached');
      }
      await this.collections.ensureSlug(scope, slug, edit?.id);
      await this.collections.ensureMembers(scope, memberIds);
      const saved = await this.collections.save(scope, { ...dto, description, memberIds, id: edit?.id ?? randomUUID() });
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
        action: operation, resourceType: 'collection', resourceId: saved.id, version: saved.version,
        changes: { slug, memberCount: memberIds.length },
      });
      return { storeId: scope.store.id, result: { ...await this.collections.detail(scope, saved), requestKey } };
    }));
  }

  publication(
    actor: ActorReference, storeId: string, id: string, requestKey: string, dto: ChangeEcommerceCollectionPublicationDto,
  ) {
    const { action, expectedVersion } = dto;
    const operation = action + '_collection';
    return this.authority.writePublication(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation, requestKey, command: { id, expectedVersion },
    }, async () => {
      requireOrganizationWritable(scope);
      const current = await this.collections.requireCollection(scope, id);
      assertEcommerceVersion(current.version, expectedVersion);
      ensureEditable(current.state);
      const version = (BigInt(current.version) + 1n).toString();

      if (action === 'publish') {
        await this.collections.ensureSlug(scope, current.slug, current.id);
        await this.collections.ensurePublishable(scope, current);
        await this.collections.publish(scope, current, version);
      } else {
        if (action === 'withdraw' && !current.publication) {
          throw ecommerceError(409, 'PUBLICATION_MISSING', 'publication_missing');
        }
        await this.collections.removePublication(scope, current.id, version, action === 'archive');
      }

      const after = await this.collections.requireCollection(scope, id);
      const publicChange = action === 'publish' || current.publication !== null;
      const catalogRevision = publicChange
        ? await recordOrganizationPublication(scope, 'catalog.collection_changed', after.id, version, {
          slug: after.publication?.slug ?? current.publication?.slug,
          previousSlug: current.publication?.slug,
          operation: action,
        })
        : undefined;
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
        action: operation, resourceType: 'collection', resourceId: after.id, version,
        changes: { state: after.state, catalogRevision },
      });
      return { storeId: scope.store.id, result: { ...await this.collections.detail(scope, after), requestKey } };
    }));
  }
}
