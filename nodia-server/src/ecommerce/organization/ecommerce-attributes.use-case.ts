import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { EcommerceListingRepository } from '../ecommerce-listing.repository.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { ensureAttributeDefinitions, prepareListingAttributes } from './attribute-policy.js';
import { EcommerceAttributesRepository } from './ecommerce-attributes.repository.js';
import type {
  ChangeEcommerceAttributesDto, SaveEcommerceAttributesDto, SaveEcommerceListingAttributesDto,
} from './organization.dto.js';
import { recordOrganizationPublication, requireOrganizationWritable } from './organization-publication.js';

@Injectable()
export class EcommerceAttributesUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly attributes: EcommerceAttributesRepository,
    private readonly listings: EcommerceListingRepository,
  ) {}

  summary(actor: ActorReference, businessId: string, storeId: string) {
    return this.authority.readCatalog(actor, businessId, storeId, scope => this.attributes.summary(scope));
  }

  listing(actor: ActorReference, businessId: string, storeId: string, listingId: string) {
    return this.authority.readCatalog(actor, businessId, storeId, async scope => {
      const listing = await this.listings.requireListing(scope, listingId);
      return this.attributes.listing(scope, listing.id);
    });
  }

  saveDefinitions(actor: ActorReference, storeId: string, requestKey: string, dto: SaveEcommerceAttributesDto) {
    const { definitions, expectedVersion } = dto;
    const operation = 'edit_attribute_definitions';
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation, requestKey, command: { definitions, expectedVersion },
    }, async () => {
      requireOrganizationWritable(scope);
      const { draftVersion } = await this.attributes.state(scope);
      assertEcommerceVersion(draftVersion, expectedVersion);
      ensureAttributeDefinitions(await this.attributes.definitions(scope), definitions, await this.attributes.usage(scope));
      await this.attributes.replaceDefinitions(scope, definitions);
      const version = await this.attributes.advanceDraft(scope);
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
        action: operation, resourceType: 'store', resourceId: scope.store.id, version,
        changes: { definitions: definitions.length },
      });
      return { storeId: scope.store.id, result: { ...await this.attributes.summary(scope), requestKey } };
    }));
  }

  saveListing(
    actor: ActorReference, storeId: string, listingId: string, requestKey: string, dto: SaveEcommerceListingAttributesDto,
  ) {
    const { values, mappings, expectedVersion } = dto;
    const operation = 'edit_listing_attributes';
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation, requestKey, command: { listingId, values, mappings, expectedVersion },
    }, async () => {
      requireOrganizationWritable(scope);
      const { draftVersion } = await this.attributes.state(scope);
      assertEcommerceVersion(draftVersion, expectedVersion);
      const listing = await this.listings.requireListing(scope, listingId, true);
      if (listing.archived_at) throw ecommerceError(409, 'LISTING_ARCHIVED', 'listing_archived');
      const definitions = await this.attributes.definitions(scope);
      const sources = await this.attributes.sources(scope, listing.id);
      const normalized = prepareListingAttributes(values, mappings, definitions, sources.variantIds, sources.options);
      await this.attributes.replaceListing(scope, listing.id, normalized, mappings);
      const version = await this.attributes.advanceDraft(scope);
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
        action: operation, resourceType: 'listing', resourceId: listing.id, version,
        changes: { values: values.length, mappings: mappings.length },
      });
      return { storeId: scope.store.id, result: { ...await this.attributes.listing(scope, listing.id), requestKey } };
    }));
  }

  publication(actor: ActorReference, storeId: string, requestKey: string, { businessId, expectedVersion }: ChangeEcommerceAttributesDto) {
    const operation = 'publish_attributes';
    return this.authority.writePublication(actor, businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation, requestKey, command: { expectedVersion },
    }, async () => {
      requireOrganizationWritable(scope);
      const { draftVersion, publishedVersion } = await this.attributes.state(scope);
      assertEcommerceVersion(draftVersion, expectedVersion);
      if (draftVersion === '0') throw ecommerceError(409, 'PUBLICATION_MISSING', 'publication_missing');
      if (draftVersion !== publishedVersion) {
        await this.attributes.publish(scope, draftVersion);
        const catalogRevision = await recordOrganizationPublication(
          scope, 'catalog.attributes_changed', scope.store.id, draftVersion, { version: draftVersion },
        );
        await writeEcommerceAudit(scope.manager, {
          businessId: scope.businessId, storeId: scope.store.id, actorId: scope.actorId,
          action: operation, resourceType: 'store', resourceId: scope.store.id, version: draftVersion,
          changes: { catalogRevision },
        });
      }
      return { storeId: scope.store.id, result: { ...await this.attributes.summary(scope), requestKey } };
    }));
  }
}
