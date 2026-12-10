import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type {
  CreateEcommerceStoreDto, CreateEcommerceStoreResponseDto,
} from '../dto/ecommerce-create-store.dto.js';
import type {
  EcommerceDraftDto, ReadEcommerceDraftDto, SaveEcommerceDraftDto, SaveEcommerceDraftResponseDto,
} from '../dto/ecommerce-content.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { hasEcommerceStoreAdministration } from '../ecommerce-store-grants.js';
import {
  assertEcommerceStoreConfigured, assertEcommerceVersion, requireEcommerceStore,
} from '../ecommerce-store-scope.js';
import {
  ecommerceTemplate, normalizeDraftSections, normalizeEcommerceStoreInput,
} from '../ecommerce-template.js';
import { EcommerceStoreContent } from '../entities/ecommerce-store-content.entity.js';

function projectDraft(draft: EcommerceStoreContent): EcommerceDraftDto {
  if (draft.template_key !== ecommerceTemplate.key ||
      draft.template_version !== ecommerceTemplate.version) {
    throw ecommerceError(409, 'UNSUPPORTED_TEMPLATE', 'unsupported_template');
  }
  return {
    businessId: draft.business_id,
    storeId: draft.store_id,
    version: draft.version,
    templateKey: draft.template_key,
    templateVersion: draft.template_version,
    sections: draft.sections,
    updatedAt: draft.updated_at.toISOString(),
  };
}

async function loadDraft({ manager, businessId }: EcommerceTransaction, storeId: string) {
  const draft = await manager.getRepository(EcommerceStoreContent).findOneBy({
    business_id: businessId,
    store_id: storeId,
  });
  if (!draft) throw ecommerceError(409, 'DRAFT_NOT_AVAILABLE', 'draft_not_available');
  return draft;
}

@Injectable()
export class EcommerceStoreDraftUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  create(
    actor: ActorReference,
    requestKey: string,
    dto: CreateEcommerceStoreDto,
  ): Promise<CreateEcommerceStoreResponseDto> {
    const command = normalizeEcommerceStoreInput(dto);
    return this.authority.write(actor, dto.businessId, scope =>
      runEcommerceCommand(scope, { storeId: null, operation: 'create_store', requestKey, command }, async () => {
        const { manager, businessId, actorId } = scope;
        const [store]: { id: string; displayName: string }[] = await manager.query(
          `INSERT INTO ecommerce_stores (
             business_id,display_name,default_locale,base_currency,time_zone,
             template_key,template_version,created_by,updated_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8)
           ON CONFLICT (business_id) DO UPDATE SET
             display_name=excluded.display_name,
             default_locale=excluded.default_locale,base_currency=excluded.base_currency,
             time_zone=excluded.time_zone,template_key=excluded.template_key,
             template_version=excluded.template_version,
             created_by=excluded.created_by,updated_by=excluded.updated_by,
             updated_at=clock_timestamp()
           WHERE ecommerce_stores.default_locale IS NULL
           RETURNING id,display_name AS "displayName"`,
          [businessId, command.displayName, command.defaultLocale, command.baseCurrency, command.timeZone,
            command.templateKey, ecommerceTemplate.version, actorId],
        );
        if (!store) throw ecommerceError(409, 'STORE_ALREADY_CONFIGURED', 'store_already_configured');
        await manager.getRepository(EcommerceStoreContent).insert({
          business_id: businessId,
          store_id: store.id,
          template_key: ecommerceTemplate.key,
          template_version: ecommerceTemplate.version,
          sections: ecommerceTemplate.createDraft(),
          updated_by: actorId,
        });
        if (await hasEcommerceStoreAdministration(manager)) {
          await writeEcommerceAudit(manager, {
            businessId, storeId: store.id, actorId, action: 'create_store',
            resourceType: 'store', resourceId: store.id, version: '1', changes: { state: 'draft' },
          });
        }
        const draft = projectDraft(await loadDraft(scope, store.id));
        return {
          storeId: store.id,
          result: { requestKey, store: { ...store, businessId, state: 'draft' as const, version: '1' as const }, draft },
        };
      }),
    );
  }

  read(actor: ActorReference, businessId: string, storeId: string): Promise<ReadEcommerceDraftDto> {
    return this.authority.read(actor, businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      return { draft: store.default_locale === null ? null : projectDraft(await loadDraft(scope, store.id)) };
    });
  }

  save(
    actor: ActorReference,
    storeId: string,
    requestKey: string,
    dto: SaveEcommerceDraftDto,
  ): Promise<SaveEcommerceDraftResponseDto> {
    const sections = normalizeDraftSections(dto.sections);
    const expectedVersion = dto.expectedVersion;
    return this.authority.write(actor, dto.businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      assertEcommerceStoreConfigured(store);
      return runEcommerceCommand(scope, {
        storeId: store.id, operation: 'save_draft', requestKey, command: { expectedVersion, sections },
      }, async () => {
        const current = projectDraft(await loadDraft(scope, store.id));
        assertEcommerceVersion(current.version, expectedVersion);
        const updated = await scope.manager.getRepository(EcommerceStoreContent).update(
          { business_id: scope.businessId, store_id: store.id, version: expectedVersion },
          {
            sections,
            version: () => 'version + 1',
            updated_at: () => 'clock_timestamp()',
            updated_by: scope.actorId,
          },
        );
        if (updated.affected !== 1) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
        const draft = projectDraft(await loadDraft(scope, store.id));
        return { storeId: store.id, result: { requestKey, draft } };
      });
    });
  }
}
