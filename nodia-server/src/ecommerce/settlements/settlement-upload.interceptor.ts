import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { lastValueFrom, of } from 'rxjs';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { AttemptPilot } from '../checkout/attempt-pilot.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { requireAccount } from './settlement-source.js';

@Injectable()
export class SettlementUploadInterceptor implements NestInterceptor {
  constructor(private readonly authority: EcommerceAuthority, private readonly pilot: AttemptPilot) {}
  private active = 0;

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const { businessId, connectionId } = request.query;
    const { storeId } = request.params;
    ecommerceRequestKey(request.get('idempotency-key'));
    if (typeof storeId !== 'string' || typeof businessId !== 'string' || typeof connectionId !== 'string'
        || ![storeId, businessId, connectionId].every(s => isUUID(s)))
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
    // Resolve the query scope before starting Multer. Never hold a DB lock while reading the upload.
    await this.authority.readStore(actorReference(request.auth), businessId, storeId, 'settlements:import', async scope => {
      requireAccount(this.pilot, scope.businessId, scope.store.id, connectionId.toLowerCase());
    });
    if (this.active >= 2) throw ecommerceError(503, 'IMPORT_BUSY', 'import_busy');
    this.active++;
    try {
      return of(await lastValueFrom(next.handle()));
    } finally {
      this.active--;
    }
  }
}
