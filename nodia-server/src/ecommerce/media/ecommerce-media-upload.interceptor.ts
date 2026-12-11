import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { lastValueFrom, of, type Observable } from 'rxjs';
import { ecommerceError } from '../ecommerce-errors.js';

@Injectable()
export class EcommerceMediaUploadInterceptor implements NestInterceptor {
  private active = 0;

  async intercept(_context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (this.active >= 2) throw ecommerceError(503, 'MEDIA_BUSY', 'media_busy');
    this.active++;
    try {
      // Keep the permit through the storage operation even if the HTTP client disconnects.
      return of(await lastValueFrom(next.handle()));
    } finally {
      this.active--;
    }
  }
}
