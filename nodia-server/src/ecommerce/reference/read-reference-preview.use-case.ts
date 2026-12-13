import { HttpException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource, type EntityManager } from 'typeorm';
import { currentActor, lockAuthority, type ActorReference } from '../../authorization/authority-transaction.js';
import { StorageService } from '../../common/storage/storage.service.js';
import { PRODUCT_IMAGE_LIMITS } from '../../product-image/product-image-content.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { StorefrontCatalogRepository } from '../storefront/storefront-catalog.repository.js';
import type { ReferencePreviewResponseDto } from './reference-preview.dto.js';
import { projectReferencePreview } from './reference-preview-projection.js';
import { findReferencePreviewScope, readReferencePreviewContent, referencePreviewUnavailable } from './reference-preview.repository.js';

type PreviewScope = NonNullable<Awaited<ReturnType<typeof findReferencePreviewScope>>>;

function mediaMissing() {
  return ecommerceError(404, 'STOREFRONT_MEDIA_NOT_FOUND', 'media_not_found');
}

function mediaUnavailable() {
  return ecommerceError(503, 'STOREFRONT_MEDIA_UNAVAILABLE', 'media_unavailable');
}

@Injectable()
export class ReadReferencePreviewUseCase {
  constructor(
    private readonly source: DataSource,
    private readonly catalog: StorefrontCatalogRepository,
    private readonly storage: StorageService,
  ) {}

  read(actor: ActorReference): Promise<ReferencePreviewResponseDto> {
    return this.withOwnerScope(actor, async (manager, scope) => {
      const { state } = scope;
      if (state !== 'published') return { state, storefront: null };
      const projection = await readReferencePreviewContent(manager, scope);
      const listings = await this.catalog.list(manager, scope, { page: 1 }, null);
      return { state, storefront: projectReferencePreview(scope.revision, projection, listings) };
    });
  }

  async media(actor: ActorReference, id: string, digest: string, revision: string): Promise<Buffer> {
    const resolveImage = () => this.withOwnerScope(actor, async (manager, scope) => {
      if (scope.state !== 'published' || scope.revision !== revision) throw mediaMissing();
      const image = await this.catalog.visibleImage(manager, scope, id, digest);
      if (!image) throw mediaMissing();
      return image;
    });

    const { objectKey, byteSize } = await resolveImage();
    if (!Number.isInteger(byteSize) || byteSize < 1 || byteSize > PRODUCT_IMAGE_LIMITS.outputBytes) throw mediaUnavailable();
    const bytes = await this.storage.downloadFile(objectKey, byteSize, AbortSignal.timeout(4000)).catch(async () => {
      await resolveImage();
      throw mediaUnavailable();
    });

    const current = await resolveImage();
    if (current.objectKey !== objectKey || current.byteSize !== byteSize) throw mediaMissing();
    if (bytes.length !== byteSize || createHash('sha256').update(bytes).digest('hex') !== digest) throw mediaUnavailable();
    return bytes;
  }

  private async withOwnerScope<T>(
    actor: ActorReference, operation: (manager: EntityManager, scope: PreviewScope) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.source.transaction('REPEATABLE READ', async manager => {
        await lockAuthority(manager, false, actor.statementTimeoutMs);
        const current = await currentActor(manager, actor);
        const scope = current.isSuperAdmin ? await findReferencePreviewScope(manager, current.actorId) : null;
        if (!scope) throw ecommerceError(403, 'REFERENCE_OWNER_REQUIRED', 'reference_owner_required');
        return operation(manager, scope);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw referencePreviewUnavailable();
    }
  }
}
