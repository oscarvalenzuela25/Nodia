import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { StorageService } from '../../common/storage/storage.service.js';
import {
  readEcommerceBrandImages, storefrontImage, unavailableBrandImage,
} from '../content/ecommerce-brand-images.repository.js';
import {
  brandImageFields, brandImageIssue, composeStorefrontContent, defaultStorefrontAppearance, storefrontContentTooLarge,
} from '../content/ecommerce-store-composition.js';
import {
  activateEcommerceContent, loadEcommerceDraft, projectEcommerceDraft, readContentHistory,
  readContentPublicationRevision, readHistoricalContent,
} from '../content/ecommerce-store-content.repository.js';
import type { EcommerceDraftDto } from '../dto/ecommerce-content.dto.js';
import type {
  EcommerceBrandImagesDto, EcommerceBrandImagesQueryDto, EcommerceContentPreviewQueryDto,
  EcommerceStorefrontContentPreviewDto, PublishEcommerceStoreContentDto, PublishEcommerceStoreContentResponseDto,
  ReadEcommerceStorefrontContentPublicationsDto,
} from '../dto/ecommerce-storefront-content.dto.js';
import {
  storefrontCompositionVersion, storefrontImagePathPattern, type StorefrontPublicationDto,
} from '../dto/storefront-bootstrap.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { requireEcommerceStorePublicSettings } from '../ecommerce-template.js';
import { readVerifiedMedia } from '../media/ecommerce-media-policy.js';
import { StorefrontCatalogRepository } from '../storefront/storefront-catalog.repository.js';
import { parseStorefrontPublication } from '../storefront/storefront-projection.js';

const contentRevisionLimit = 9223372036854775807n;
const contentProjectionByteLimit = 65536;
const catalogPreviewLimit = 6;

function notReady(issues: Record<string, string>) {
  return ecommerceError(409, 'CONTENT_NOT_READY', 'content_not_ready', issues);
}

async function savedDraft(scope: EcommerceStoreTransaction) {
  requireEcommerceStorePublicSettings(scope.store);
  return projectEcommerceDraft(await loadEcommerceDraft(scope, scope.store.id));
}

function checkVersions(scope: EcommerceStoreTransaction, draft: EcommerceDraftDto, dto: EcommerceContentPreviewQueryDto) {
  assertEcommerceVersion(draft.version, dto.expectedVersion);
  assertEcommerceVersion(scope.store.version, dto.expectedStoreVersion);
}

function publicationJson(projection: StorefrontPublicationDto) {
  return JSON.stringify({ compositionVersion: storefrontCompositionVersion, ...projection });
}

async function withinPublicationLimit({ manager }: EcommerceStoreTransaction, projectionJson: string) {
  const [row] = await manager.query<{ fits: boolean }[]>(
    'SELECT octet_length(($1::jsonb)::text)<=$2 AS fits', [projectionJson, contentProjectionByteLimit],
  );
  return row.fits;
}

async function buildComposition(scope: EcommerceStoreTransaction, draft: EcommerceDraftDto) {
  const { store } = scope;
  requireEcommerceStorePublicSettings(store);
  const appearance = draft.appearance ?? defaultStorefrontAppearance;
  const ids = brandImageFields.flatMap(field => appearance[field] ?? []);
  const images = ids.length ? await readEcommerceBrandImages(scope, store, { ids, limit: ids.length }) : [];
  const { projection, issues } = composeStorefrontContent({
    displayName: store.display_name,
    locale: store.default_locale,
    currency: store.base_currency,
    timeZone: store.time_zone,
    templateKey: store.template_key,
    templateVersion: store.template_version,
  }, draft.sections, appearance, new Map(images.map(image => [image.id, storefrontImage(image)])));
  return { projection, issues };
}

async function resolveRestoredComposition(scope: EcommerceStoreTransaction, id: string) {
  const row = await readHistoricalContent(scope, scope.store.id, id);
  if (!row) throw ecommerceError(404, 'CONTENT_REVISION_NOT_FOUND', 'content_revision_not_found');
  const projection = parseStorefrontPublication(row.projection);
  if (!projection || projection.currency !== scope.store.base_currency) {
    throw ecommerceError(409, 'CONTENT_REVISION_INCOMPATIBLE', 'content_revision_incompatible');
  }
  const slots = [
    ['appearance.logoId', projection.theme.logo?.path],
    ['appearance.heroId', projection.content.home.hero?.path],
  ] as const;
  const ids = slots.flatMap(([, path]) => path ? [storefrontImagePathPattern.exec(path)![1]] : []);
  if (ids.length) {
    const allowed = new Set((await readEcommerceBrandImages(scope, scope.store, { ids, limit: ids.length })).map(image => image.path));
    const issues = Object.fromEntries(slots.filter(([, path]) => path && !allowed.has(path)).map(([key]) => [key, brandImageIssue]));
    if (Object.keys(issues).length) throw notReady(issues);
  }
  return { projection, draftVersion: row.draftVersion };
}

@Injectable()
export class EcommerceStorefrontContentUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly storage: StorageService,
    private readonly listings: StorefrontCatalogRepository,
  ) {}

  preview(
    actor: ActorReference, storeId: string, dto: EcommerceContentPreviewQueryDto,
  ): Promise<EcommerceStorefrontContentPreviewDto> {
    return this.authority.readContent(actor, dto.businessId, storeId, async scope => {
      const draft = await savedDraft(scope);
      checkVersions(scope, draft, dto);
      const { projection, issues } = await buildComposition(scope, draft);
      if (!await withinPublicationLimit(scope, publicationJson(projection))) issues.sections = storefrontContentTooLarge;
      const { businessId, store } = scope;
      const catalog = (store.state === 'active' || store.state === 'paused')
        && await readContentPublicationRevision(scope, storeId) !== '0'
        ? (await this.listings.list(scope.manager, { businessId, storeId, currency: projection.currency },
          { sort: 'title', limit: catalogPreviewLimit }, null, undefined, false)).slice(0, catalogPreviewLimit)
          .map(({ id, slug, title, price }) => ({
            id, slug, title, priceFrom: price === null ? null : { amountMinor: price, currency: 'CLP' as const },
          }))
        : [];
      return { businessId, storeId, draftVersion: draft.version, storeVersion: store.version, projection, issues, catalog };
    });
  }

  publications(
    actor: ActorReference, businessId: string, storeId: string,
  ): Promise<ReadEcommerceStorefrontContentPublicationsDto> {
    return this.authority.readContent(actor, businessId, storeId, async scope => {
      const draft = await savedDraft(scope);
      const history = await readContentHistory(scope, storeId);
      return { businessId: scope.businessId, storeId, draftVersion: draft.version, storeVersion: scope.store.version, ...history };
    });
  }

  publish(
    actor: ActorReference, storeId: string, requestKey: string, dto: PublishEcommerceStoreContentDto,
  ): Promise<PublishEcommerceStoreContentResponseDto> {
    const { businessId, action, expectedVersion, expectedStoreVersion, expectedPublicationRevision } = dto;
    const targetRevisionId = dto.targetRevisionId?.toLowerCase();
    return this.authority.writeContent(actor, businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId, requestKey, operation: 'publish_store_content',
      command: { action, expectedVersion, expectedStoreVersion, expectedPublicationRevision, targetRevisionId },
    }, async () => {
      if ((action === 'restore') !== (targetRevisionId !== undefined)) {
        throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input', { targetRevisionId: 'business:ecommerce.invalid_input' });
      }
      if (scope.store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
      const draft = await savedDraft(scope);
      checkVersions(scope, draft, dto);
      const current = await readContentPublicationRevision(scope, storeId);
      assertEcommerceVersion(current, expectedPublicationRevision);
      if (BigInt(current) >= contentRevisionLimit) {
        throw ecommerceError(409, 'CONTENT_REVISION_LIMIT', 'content_revision_limit');
      }

      const prepared = targetRevisionId
        ? await resolveRestoredComposition(scope, targetRevisionId)
        : await buildComposition(scope, draft);
      const projection = publicationJson(prepared.projection);
      const issues = 'issues' in prepared ? prepared.issues : {};
      if (!await withinPublicationLimit(scope, projection)) issues.sections = storefrontContentTooLarge;
      if (Object.keys(issues).length) throw notReady(issues);

      const revision = String(BigInt(current) + 1n);
      const draftVersion = 'draftVersion' in prepared ? prepared.draftVersion : draft.version;
      const publication = await activateEcommerceContent(scope, storeId, revision, draftVersion, targetRevisionId ?? null, projection);
      await writeEcommerceAudit(scope.manager, {
        businessId: scope.businessId, storeId, actorId: scope.actorId, action: 'publish_store_content',
        resourceType: 'store', resourceId: storeId, version: revision,
        changes: { publicationId: publication.id, draftVersion, restoredFromId: publication.restoredFromId },
      });
      return { storeId, result: { businessId: scope.businessId, storeId, requestKey, publication } };
    }));
  }

  brandImages(actor: ActorReference, storeId: string, dto: EcommerceBrandImagesQueryDto): Promise<EcommerceBrandImagesDto> {
    return this.authority.readContent(actor, dto.businessId, storeId, async scope => {
      const limit = dto.limit ?? 20;
      const rows = await readEcommerceBrandImages(scope, scope.store, { cursor: dto.cursor, limit: limit + 1 });
      const items = rows.slice(0, limit).map(row => ({ ...storefrontImage(row), id: row.id, listingTitle: row.listingTitle }));
      return { items, nextCursor: rows.length > limit ? items[limit - 1].id : null };
    });
  }

  async brandImage(actor: ActorReference, businessId: string, storeId: string, imageId: string): Promise<Buffer> {
    const resolveImage = () => this.authority.readContent(actor, businessId, storeId, async scope => {
      const [image] = await readEcommerceBrandImages(scope, scope.store, { ids: [imageId], limit: 1 });
      if (!image) throw unavailableBrandImage();
      return image;
    });
    const image = await resolveImage();
    const unavailable = () => ecommerceError(503, 'MEDIA_UNAVAILABLE', 'media_unavailable');
    const bytes = await readVerifiedMedia(this.storage, image.objectKey, image).catch(() => { throw unavailable(); });
    if (!bytes) throw unavailable();
    const current = await resolveImage();
    if (current.sha256 !== image.sha256 || current.objectKey !== image.objectKey) throw unavailableBrandImage();
    return bytes;
  }
}
