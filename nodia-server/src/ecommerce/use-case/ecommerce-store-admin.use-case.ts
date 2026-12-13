import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import type {
  EcommerceStaffParamsDto, ListEcommerceStoreStaffDto, ListEcommerceStoreStaffResponseDto,
  MutateEcommerceAdminStoreDto, MutateEcommerceStoreStaffResponseDto, ReadEcommerceAdminStoreDto,
  SetEcommerceReferenceActivationDto, SetEcommerceReferenceActivationResponseDto,
  TransitionEcommerceStoreDto, UpdateEcommerceStoreSettingsDto, UpdateEcommerceStoreStaffDto,
} from '../dto/ecommerce-store-admin.dto.js';
import { positiveVersionPattern } from '../dto/ecommerce-content.dto.js';
import { writeEcommerceAudit, writeEcommerceRoutingEvent } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertPublicEcommerceStoreAllowed, setEcommerceReferenceActivation } from '../ecommerce-reference.js';
import {
  ecommerceStaffPageSize, listEcommerceStoreStaff, projectEcommerceAdminStore, readEcommerceActiveHosts,
  replaceEcommerceStoreGrants, revokeEcommerceStoreDomains, updateEcommerceStore, type EcommerceStoreChanges,
} from '../ecommerce-store-admin.repository.js';
import {
  ecommerceOwnerCapabilities, nextEcommerceStoreState, normalizeEcommerceStaffCapabilities,
} from '../ecommerce-store-policy.js';
import { assertEcommerceStoreConfigured, assertEcommerceVersion, requireEcommerceStore } from '../ecommerce-store-scope.js';
import { ecommerceTemplate, normalizeEcommerceStoreSettings, requireEcommerceStorePublicSettings } from '../ecommerce-template.js';

function requireDatabaseId(value: string, field: 'cursor' | 'userId'): string {
  if (!positiveVersionPattern.test(value) || BigInt(value) > 9223372036854775807n) {
    throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', { [field]: 'business:ecommerce.invalid_input' });
  }
  return value;
}

function mapStoreTransitionError(error: unknown): never {
  if (error instanceof QueryFailedError && error.driverError.code === '23514' &&
      error.driverError.constraint === 'ck_ecommerce_active_store_publication') {
    throw ecommerceError(409, 'CONTENT_PUBLICATION_REQUIRED', 'content_publication_required');
  }
  throw error;
}

@Injectable()
export class EcommerceStoreAdminUseCase {
  constructor(private readonly authority: EcommerceAuthority) {}

  read(actor: ActorReference, businessId: string, storeId: string): Promise<ReadEcommerceAdminStoreDto> {
    return this.authority.readStore(actor, businessId, storeId, 'store:read', async scope => ({
      store: await projectEcommerceAdminStore(scope, scope.store, scope.capabilities),
    }));
  }

  update(
    actor: ActorReference,
    storeId: string,
    requestKey: string,
    dto: UpdateEcommerceStoreSettingsDto,
  ): Promise<MutateEcommerceAdminStoreDto> {
    const changes = normalizeEcommerceStoreSettings(dto.changes);
    return this.authority.writeStore(actor, dto.businessId, storeId, async scope => {
      const { store, capabilities } = scope;
      const saved = await runEcommerceCommand(scope, {
        storeId: store.id, operation: 'update_store', requestKey,
        command: { expectedVersion: dto.expectedVersion, changes },
      }, async () => {
        assertEcommerceVersion(store.version, dto.expectedVersion);
        if (store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
        assertEcommerceStoreConfigured(store);
        const patch: EcommerceStoreChanges = {};
        if (changes.displayName !== undefined && changes.displayName !== store.display_name) patch.display_name = changes.displayName;
        if (changes.defaultLocale !== undefined && changes.defaultLocale !== store.default_locale) patch.default_locale = changes.defaultLocale;
        if (changes.timeZone !== undefined && changes.timeZone !== store.time_zone) patch.time_zone = changes.timeZone;
        if (changes.templateKey !== undefined && changes.templateKey !== store.template_key) {
          patch.template_key = changes.templateKey;
          patch.template_version = ecommerceTemplate.version;
        }
        const fields = Object.keys(patch);
        const current = fields.length ? await updateEcommerceStore(scope, store, patch) : store;
        if (fields.length) {
          await writeEcommerceAudit(scope.manager, {
            businessId: scope.businessId, storeId: store.id, actorId: scope.actorId, action: 'update_store',
            resourceType: 'store', resourceId: store.id, version: current.version, changes: { fields },
          });
        }
        return {
          storeId: store.id,
          result: { requestKey, store: await projectEcommerceAdminStore(scope, current, capabilities) },
        };
      });
      return { ...saved, store: { ...saved.store, capabilities } };
    });
  }

  setReferenceActivation(
    actor: ActorReference,
    storeId: string,
    requestKey: string,
    dto: SetEcommerceReferenceActivationDto,
  ): Promise<SetEcommerceReferenceActivationResponseDto> {
    const { active, expectedVersion } = dto;
    return this.authority.write(actor, dto.businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      assertEcommerceStoreConfigured(store);
      const reference = scope.reference;
      if (!reference) throw ecommerceError(409, 'REFERENCE_REQUIRED', 'reference_required');
      return runEcommerceCommand(scope, {
        storeId: store.id, operation: 'activate_reference_store', requestKey, command: { active, expectedVersion },
      }, async () => {
        assertEcommerceVersion(reference.version, expectedVersion);
        const selection = await setEcommerceReferenceActivation(scope, reference, store.id, active);
        return { storeId: store.id, result: { requestKey, reference: selection } };
      });
    });
  }

  transition(
    actor: ActorReference,
    storeId: string,
    requestKey: string,
    dto: TransitionEcommerceStoreDto,
  ): Promise<MutateEcommerceAdminStoreDto> {
    const { expectedVersion, action } = dto;
    const reason = dto.reason?.trim();
    if (action === 'retire' && !reason) {
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', { reason: 'business:ecommerce.invalid_input' });
    }
    return this.authority.write(actor, dto.businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      assertPublicEcommerceStoreAllowed(scope);
      return runEcommerceCommand(scope, {
        storeId: store.id, operation: 'transition_store', requestKey, command: { expectedVersion, action, reason },
      }, async () => {
        assertEcommerceVersion(store.version, expectedVersion);
        const state = nextEcommerceStoreState(store.state, action);
        if (state === 'active') {
          requireEcommerceStorePublicSettings(store);
          const projection = await projectEcommerceAdminStore(scope, store, ecommerceOwnerCapabilities);
          if (!projection.canonicalHostname) {
            throw ecommerceError(409, 'CANONICAL_DOMAIN_REQUIRED', 'canonical_domain_required');
          }
        }
        const hosts = await readEcommerceActiveHosts(scope, store.id);
        const current = await updateEcommerceStore(scope, store, { state });
        if (state === 'retired') await revokeEcommerceStoreDomains(scope, store.id);
        await writeEcommerceAudit(scope.manager, {
          businessId: scope.businessId, storeId: store.id, actorId: scope.actorId, action,
          resourceType: 'store', resourceId: store.id, version: current.version,
          changes: { from: store.state, to: state, ...(reason === undefined ? {} : { reason }) },
        });
        await writeEcommerceRoutingEvent(scope.manager, {
          businessId: scope.businessId, storeId: store.id, reason: 'store_state', hosts,
        });
        return {
          storeId: store.id,
          result: {
            requestKey, store: await projectEcommerceAdminStore(scope, current, ecommerceOwnerCapabilities),
          },
        };
      });
    }).catch(mapStoreTransitionError);
  }

  listStaff(
    actor: ActorReference,
    storeId: string,
    { businessId, cursor }: ListEcommerceStoreStaffDto,
  ): Promise<ListEcommerceStoreStaffResponseDto> {
    const after = cursor === undefined ? null : requireDatabaseId(cursor, 'cursor');
    return this.authority.read(actor, businessId, async scope => {
      const store = await requireEcommerceStore(scope, storeId);
      const matches = await listEcommerceStoreStaff(scope, store.id, after);
      const items = matches.slice(0, ecommerceStaffPageSize);
      return {
        businessId: scope.businessId,
        storeId: store.id,
        items,
        nextCursor: matches.length > ecommerceStaffPageSize ? items[items.length - 1].userId : null,
      };
    });
  }

  updateStaff(
    actor: ActorReference,
    params: EcommerceStaffParamsDto,
    requestKey: string,
    dto: UpdateEcommerceStoreStaffDto,
  ): Promise<MutateEcommerceStoreStaffResponseDto> {
    const { expectedVersion } = dto;
    const userId = requireDatabaseId(params.userId, 'userId');
    const capabilities = normalizeEcommerceStaffCapabilities(dto.capabilities);
    return this.authority.write(actor, dto.businessId, async scope => {
      const store = await requireEcommerceStore(scope, params.storeId);
      return runEcommerceCommand(scope, {
        storeId: store.id, operation: 'update_staff', requestKey, command: { expectedVersion, userId, capabilities },
      }, async () => {
        assertEcommerceVersion(store.version, expectedVersion);
        const staff = await replaceEcommerceStoreGrants(scope, store.id, userId, capabilities);
        const current = await updateEcommerceStore(scope, store, {});
        await writeEcommerceAudit(scope.manager, {
          businessId: scope.businessId, storeId: store.id, actorId: scope.actorId, action: 'update_staff',
          resourceType: 'staff', resourceId: userId, version: current.version, changes: { capabilities },
        });
        return {
          storeId: store.id,
          result: {
            requestKey, store: await projectEcommerceAdminStore(scope, current, ecommerceOwnerCapabilities), staff,
          },
        };
      });
    });
  }
}
