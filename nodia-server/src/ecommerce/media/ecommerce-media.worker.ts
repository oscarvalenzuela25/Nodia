import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { StorageService } from '../../common/storage/storage.service.js';
import { PRODUCT_IMAGE_LIMITS } from '../../product-image/product-image-content.js';
import { MediaContentMismatch, confirmMediaDeletion, readVerifiedMedia } from './ecommerce-media-policy.js';
import { EcommerceMediaRepository, mediaMetadata, type MediaJob } from './ecommerce-media.repository.js';

@Injectable()
export class EcommerceMediaWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private task?: Promise<void>;
  private readonly logger = new Logger(EcommerceMediaWorker.name);

  constructor(private readonly media: EcommerceMediaRepository, private readonly storage: StorageService) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      if (this.task) return;
      this.task = this.runNext()
        .catch(() => this.logger.warn({ event: 'ecommerce_media_work_deferred' }))
        .finally(() => { this.task = undefined; });
    }, 4_000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.task;
  }

  async runNext(): Promise<void> {
    const job = await this.media.claimPreparation();
    if (job) {
      try {
        await this.prepare(job);
      } catch (error) {
        await this.media.finishJob(job, error instanceof MediaContentMismatch ? 'MEDIA_CONTENT_MISMATCH' : undefined);
      }
    }
    const cleanup = await this.media.claimCleanup();
    if (!cleanup) return;
    let confirmed = false;
    try {
      for (const key of cleanup.objects) await confirmMediaDeletion(this.storage, key);
      confirmed = true;
    } finally {
      await this.media.finishCleanup(cleanup.job, confirmed, cleanup.objects.length > 0);
    }
  }

  private async prepare(job: MediaJob) {
    if (job.state === 'pending') {
      const observed = mediaMetadata(job);
      const uploaded = job.private_object_key && observed &&
        await readVerifiedMedia(this.storage, job.private_object_key, observed);
      if (uploaded) await this.media.uploaded(job);
      else await this.media.finishJob(job);
      return;
    }

    const imported = job.product_image_id ? await this.media.getProductSource(job) : undefined;
    const sourceKey = imported?.storage_key ?? job.private_object_key;
    const metadata = imported ?? mediaMetadata(job);
    if (!sourceKey || !metadata || metadata.byte_size > PRODUCT_IMAGE_LIMITS.outputBytes ||
        Math.max(metadata.width, metadata.height) > PRODUCT_IMAGE_LIMITS.outputEdge) {
      await this.media.finishJob(job, 'MEDIA_SOURCE_UNAVAILABLE');
      return;
    }

    const source = await readVerifiedMedia(this.storage, sourceKey, metadata);
    if (!source) {
      await this.media.finishJob(job, imported ? 'MEDIA_SOURCE_UNAVAILABLE' : undefined);
      return;
    }
    const derivative = await this.media.reserveDerivative(job, metadata);
    if (!derivative) return;
    if (!await readVerifiedMedia(this.storage, derivative.object_key, derivative)) {
      // The source was already normalized. Its JPEG bytes define the current web rendition.
      await this.storage.uploadFileOnce(
        derivative.object_key, source, derivative.mime_type, AbortSignal.timeout(20_000),
      );
      if (!await readVerifiedMedia(this.storage, derivative.object_key, derivative)) {
        await this.media.finishJob(job);
        return;
      }
    }
    await this.media.ready(job, derivative);
  }
}
