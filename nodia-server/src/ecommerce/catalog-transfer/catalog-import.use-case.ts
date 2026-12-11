import { HttpException, Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { StorageService } from '../../common/storage/storage.service.js';
import { EcommerceAuthority, type EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceStoreConfigured } from '../ecommerce-store-scope.js';
import { CatalogImportListings } from './catalog-import-listings.js';
import { CatalogImportRepository, type ImportJob } from './catalog-import.repository.js';
import type { ConfirmCatalogImportDto, ListCatalogImportGroupsDto, PrepareCatalogImportDto } from './catalog-transfer.dto.js';
import { catalogTransferLimits, parseCatalogTransfer } from './transfer-format.js';

function catalogWritable(scope: EcommerceStoreTransaction) {
  assertEcommerceStoreConfigured(scope.store);
  if (scope.store.state === 'retired') throw ecommerceError(409, 'STORE_RETIRED', 'store_retired');
}

function reason(error: HttpException, fallback: string): string {
  const response = error.getResponse();
  return typeof response === 'object' && 'code' in response && typeof response.code === 'string' ? response.code : fallback;
}

function importConflict(error: unknown): string | undefined {
  if (error instanceof HttpException && [400, 404, 409].includes(error.getStatus())) {
    return reason(error, error.getStatus() === 404 ? 'SKU_CHANGED' : 'IMPORT_WRITE_CONFLICT');
  }
  if (error instanceof QueryFailedError && error.driverError.code === '23505') {
    switch (error.driverError.constraint) {
      case 'uq_ecommerce_listings_slug': return 'SLUG_CONFLICT';
      case 'uq_ecommerce_variants_product': return 'SKU_ALREADY_LINKED';
      case 'uq_ecommerce_variants_combination': return 'VARIANT_COMBINATION_CONFLICT';
    }
  }
  return undefined;
}

async function* hashStream(bytes: AsyncIterable<Uint8Array>, hash: ReturnType<typeof createHash>) {
  for await (const chunk of bytes) {
    hash.update(chunk);
    yield chunk;
  }
}

@Injectable()
export class CatalogImportUseCase {
  constructor(
    private readonly authority: EcommerceAuthority,
    private readonly imports: CatalogImportRepository,
    private readonly listings: CatalogImportListings,
    private readonly storage: StorageService,
  ) {}

  async prepare(
    actor: ActorReference, storeId: string, requestKey: string, dto: PrepareCatalogImportDto, file: Express.Multer.File,
  ) {
    const sourceAccountKey = dto.sourceAccountKey ?? 'nodia';
    if (dto.format === 'shopify_products_v1' && !dto.sourceAccountKey) {
      throw ecommerceError(400, 'IMPORT_SOURCE_REQUIRED', 'import_source_required');
    }
    if (!file || !Buffer.isBuffer(file.buffer) || !file.buffer.length) {
      throw ecommerceError(400, 'INVALID_IMPORT_FILE', 'invalid_import_file');
    }
    if (file.buffer.length > catalogTransferLimits.maxBytes) {
      throw ecommerceError(413, 'IMPORT_FILE_TOO_LARGE', 'import_file_too_large');
    }
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');
    const { accepted, uploadKey } = await this.authority.writeCatalog(actor, dto.businessId, storeId, async scope => {
      const accepted = await runEcommerceCommand(scope, {
        storeId: scope.store.id, operation: 'prepare_catalog_import', requestKey,
        command: { format: dto.format, sourceAccountKey, sha256, bytes: file.buffer.length },
      }, async () => {
        catalogWritable(scope);
        const id = randomUUID();
        await this.imports.reserve(scope, {
          id, format: dto.format, source_account_key: sourceAccountKey,
          source_object_key: `ecommerce/${scope.businessId}/${scope.store.id}/imports/${id}.csv`,
          source_sha256: sha256, source_bytes: file.buffer.length, session_id: actor.sessionId,
        });
        return { storeId: scope.store.id, result: { id, state: 'validating' as const, reviewVersion: '1' } };
      });
      const job = await this.imports.require(scope, accepted.id);
      return { accepted, uploadKey: job.status === 'validating' && !job.expired ? job.source_object_key : null };
    });

    if (uploadKey) {
      try {
        await this.storage.uploadFileOnce(uploadKey, file.buffer, 'text/csv', AbortSignal.timeout(20_000));
      } catch {
        // A lost PUT response is inconclusive. Validation can still observe the same digest.
        throw ecommerceError(503, 'IMPORT_STORAGE_UNAVAILABLE', 'import_storage_unavailable');
      }
      await this.authority.writeCatalog(actor, dto.businessId, storeId, scope =>
        this.imports.updateUploadReadiness(scope, accepted.id));
    }
    return accepted;
  }

  list(actor: ActorReference, businessId: string, storeId: string) {
    return this.authority.readStore(actor, businessId, storeId, 'catalog:write', scope => this.imports.recent(scope));
  }

  detail(actor: ActorReference, businessId: string, storeId: string, id: string) {
    return this.authority.readStore(actor, businessId, storeId, 'catalog:write', scope => this.imports.detail(scope, id));
  }

  groups(actor: ActorReference, storeId: string, id: string, query: ListCatalogImportGroupsDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'catalog:write', scope => this.imports.groups(scope, id, query));
  }

  confirm(actor: ActorReference, storeId: string, id: string, requestKey: string, dto: ConfirmCatalogImportDto) {
    const selectedGroupKeys = [...dto.selectedGroupKeys].sort();
    return this.authority.writeCatalog(actor, dto.businessId, storeId, scope => runEcommerceCommand(scope, {
      storeId: scope.store.id, operation: 'confirm_catalog_import', requestKey,
      command: { id, expectedVersion: dto.expectedVersion, reviewDigest: dto.reviewDigest, selectedGroupKeys },
    }, async () => {
      catalogWritable(scope);
      const job = await this.imports.require(scope, id, true);
      if (job.expired) throw ecommerceError(409, 'IMPORT_EXPIRED', 'import_expired');
      if (!['review', 'completed', 'blocked_authority'].includes(job.status) ||
          job.review_version !== dto.expectedVersion || job.review_digest !== dto.reviewDigest) {
        throw ecommerceError(409, 'IMPORT_REVIEW_CHANGED', 'import_review_changed');
      }
      const confirmationId = randomUUID();
      await this.imports.selectGroups(scope, id, selectedGroupKeys, confirmationId, actor.sessionId);
      return { storeId: scope.store.id, result: { id, confirmationId, state: 'applying' as const } };
    }));
  }

  async process(job: ImportJob): Promise<void> {
    try {
      if (job.status === 'validating') await this.validate(job);
      else await this.applyGroup(job);
    } catch (error) {
      if (error instanceof HttpException && [401, 403, 404].includes(error.getStatus())) {
        await this.imports.blockJob(job, 'IMPORT_AUTHORITY_REQUIRED');
      } else if (error instanceof HttpException && reason(error, '') === 'STORE_RETIRED') {
        await this.imports.blockJob(job, 'STORE_RETIRED');
      } else {
        throw error;
      }
    }
  }

  private async validate(job: ImportJob): Promise<void> {
    const actor = { userId: job.actor_id, sessionId: job.session_id, statementTimeoutMs: 20_000 };
    const currency = await this.authority.readStore(actor, job.business_id, job.store_id, 'catalog:write', scope => {
      catalogWritable(scope);
      return Promise.resolve(scope.store.base_currency);
    });
    if (!job.source_object_key || !currency) {
      await this.imports.failJob(job, 'IMPORT_SOURCE_UNAVAILABLE', false);
      return;
    }

    const hash = createHash('sha256');
    const observed = this.storage.streamFile(job.source_object_key, job.source_bytes, AbortSignal.timeout(25_000));
    let parsed: Awaited<ReturnType<typeof parseCatalogTransfer>>;
    try {
      parsed = await parseCatalogTransfer(hashStream(observed, hash), job.format, currency);
    } catch (error) {
      if (error instanceof HttpException && [400, 413].includes(error.getStatus())) {
        await this.imports.failJob(job, reason(error, 'INVALID_IMPORT_FILE'), false);
      } else {
        await this.imports.failJob(job, 'IMPORT_SOURCE_UNAVAILABLE', true);
      }
      return;
    }
    if (hash.digest('hex') !== job.source_sha256) {
      await this.imports.failJob(job, 'INVALID_IMPORT_FILE', false);
      return;
    }

    const proposals = await this.authority.readStore(actor, job.business_id, job.store_id, 'catalog:write', scope =>
      this.listings.plan(scope, job, parsed.groups));
    const digest = createHash('sha256').update(JSON.stringify({
      source: job.source_sha256, reviewVersion: job.review_version, proposals, warnings: parsed.warnings,
    })).digest('hex');
    await this.authority.writeCatalog(actor, job.business_id, job.store_id, async scope => {
      catalogWritable(scope);
      const current = await this.imports.require(scope, job.id, true);
      if (current.status !== 'validating' || current.expired || current.validation_attempts !== job.validation_attempts) return;
      await this.imports.saveReview(scope, job.id, proposals, parsed.warnings, digest);
    });
  }

  private async applyGroup(job: ImportJob): Promise<void> {
    if (!job.confirmed_by || !job.confirmed_session_id || !job.confirmation_id) return;
    const actor = { userId: job.confirmed_by, sessionId: job.confirmed_session_id, statementTimeoutMs: 20_000 };
    await this.authority.writeCatalog(actor, job.business_id, job.store_id, async scope => {
      catalogWritable(scope);
      const current = await this.imports.require(scope, job.id, true);
      if (current.status !== 'applying' || current.confirmation_id !== job.confirmation_id || current.expired) return;
      const group = await this.imports.nextGroup(scope, job.id);
      if (group) {
        await scope.manager.query('SAVEPOINT ecommerce_import_group');
        try {
          const saved = await this.listings.apply(scope, job, group.proposal);
          await this.imports.finishGroup(scope, job.id, group.group_key, saved);
        } catch (error) {
          const code = importConflict(error);
          if (!code) throw error;
          await scope.manager.query('ROLLBACK TO SAVEPOINT ecommerce_import_group');
          await this.imports.finishGroup(scope, job.id, group.group_key, { code });
        }
        await scope.manager.query('RELEASE SAVEPOINT ecommerce_import_group');
      }
      await this.imports.finishBatch(scope, job.id);
    });
  }
}
