import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { StorageService } from '../../common/storage/storage.service.js';
import { CatalogImportRepository } from './catalog-import.repository.js';
import { CatalogImportUseCase } from './catalog-import.use-case.js';

@Injectable()
export class CatalogImportWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CatalogImportWorker.name);
  private timer?: NodeJS.Timeout;
  private task?: Promise<void>;

  constructor(
    private readonly repository: CatalogImportRepository,
    private readonly imports: CatalogImportUseCase,
    private readonly storage: StorageService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      if (this.task) return;
      this.task = this.runBatch()
        .catch(() => this.logger.warn({ event: 'ecommerce_catalog_import_deferred' }))
        .finally(() => { this.task = undefined; });
    }, 4_000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.task;
  }

  async runBatch() {
    for (let index = 0; index < 12; index++) {
      const job = await this.repository.claimJob();
      if (!job) break;
      await this.imports.process(job);
    }

    const expired = await this.repository.claimCleanup();
    if (expired) {
      await this.storage.deleteFile(expired.source_object_key);
      await this.repository.acknowledgeCleanup(expired);
    }
  }
}
