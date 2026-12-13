import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type {
  CreateEcommerceStoreDto, CreateEcommerceStoreResponseDto,
} from '../dto/ecommerce-create-store.dto.js';
import type {
  ReadEcommerceDraftDto, SaveEcommerceDraftDto, SaveEcommerceDraftResponseDto,
} from '../dto/ecommerce-content.dto.js';
import { readEcommerceBrandImages, unavailableBrandImage } from '../content/ecommerce-brand-images.repository.js';
import { brandImageFields, brandImageIssue, normalizeStorefrontAppearance } from '../content/ecommerce-store-composition.js';
import { loadEcommerceDraft, projectEcommerceDraft } from '../content/ecommerce-store-content.repository.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { setEcommerceReferenceActivation } from '../ecommerce-reference.js';
import { hasEcommerceStoreAdministration } from '../ecommerce-store-grants.js';
import {
  assertEcommerceStoreConfigured, assertEcommerceVersion, requireEcommerceStore,
} from '../ecommerce-store-scope.js';
import {
  ecommerceTemplate, normalizeDraftSections, normalizeEcommerceStoreInput,
} from '../ecommerce-template.js';
import { EcommerceStoreContent } from '../entities/ecommerce-store-content.entity.js';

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
        const draft = projectEcommerceDraft(await loadEcommerceDraft(scope, store.id));
        const reference = scope.reference
          ? await setEcommerceReferenceActivation(scope, scope.reference, store.id, true)
          : undefined;
        return {
          storeId: store.id,
          result: {
            requestKey, store: { ...store, businessId, state: 'draft' as const, version: '1' as const }, draft,
            ...(reference && { reference }),
          },
        };
      }),
    );
  }

  read(actor: ActorReference, businessId: string, storeId: string): Promise<ReadEcommerceDraftDto> {
    return this.authority.read(actor, businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      return { draft: store.default_locale === null ? null : projectEcommerceDraft(await loadEcommerceDraft(scope, store.id)) };
    });
  }

  save(
    actor: ActorReference,
    storeId: string,
    requestKey: string,
    dto: SaveEcommerceDraftDto,
  ): Promise<SaveEcommerceDraftResponseDto> {
    const sections = normalizeDraftSections(dto.sections);
    const appearance = dto.appearance && normalizeStorefrontAppearance(dto.appearance);
    const expectedVersion = dto.expectedVersion;
    return this.authority.write(actor, dto.businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      assertEcommerceStoreConfigured(store);
      return runEcommerceCommand(scope, {
        storeId: store.id, operation: 'save_draft', requestKey,
        command: { expectedVersion, sections, ...(appearance && { appearance }) },
      }, async () => {
        const current = projectEcommerceDraft(await loadEcommerceDraft(scope, store.id));
        assertEcommerceVersion(current.version, expectedVersion);
        if (store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
        if (appearance) {
          const ids = brandImageFields.flatMap(field => {
            const id = appearance[field];
            return id !== null && id !== current.appearance?.[field] ? [id] : [];
          });
          if (ids.length) {
            const available = new Set((await readEcommerceBrandImages(scope, store, { ids, limit: ids.length })).map(image => image.id));
            const invalid = brandImageFields.filter(field => {
              const id = appearance[field];
              return id !== null && id !== current.appearance?.[field] && !available.has(id);
            });
            if (invalid.length) {
              throw unavailableBrandImage(Object.fromEntries(invalid.map(field => [`appearance.${field}`, brandImageIssue])));
            }
          }
        }
        const currentAppearance = appearance ?? current.appearance;
        const updated = await scope.manager.getRepository(EcommerceStoreContent).update(
          { business_id: scope.businessId, store_id: store.id, version: expectedVersion },
          {
            sections: { ...sections, ...(currentAppearance && { appearance: currentAppearance }) },
            version: () => 'version + 1',
            updated_at: () => 'clock_timestamp()',
            updated_by: scope.actorId,
          },
        );
        if (updated.affected !== 1) throw ecommerceError(409, 'VERSION_CONFLICT', 'version_conflict');
        const draft = projectEcommerceDraft(await loadEcommerceDraft(scope, store.id));
        return { storeId: store.id, result: { requestKey, draft } };
      });
    });
  }
}
