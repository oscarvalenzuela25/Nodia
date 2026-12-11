import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { lastValueFrom, of, type Observable } from 'rxjs';
import { ecommerceError } from '../ecommerce-errors.js';

@Injectable()
export class CatalogTransferUploadInterceptor implements NestInterceptor {
  private active = 0;

  async intercept(_context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (this.active >= 2) throw ecommerceError(503, 'IMPORT_BUSY', 'import_busy');
    this.active++;
    try {
      // Hold the permit until storage finishes, including a disconnected client.
      return of(await lastValueFrom(next.handle()));
    } finally {
      this.active--;
    }
  }
}
