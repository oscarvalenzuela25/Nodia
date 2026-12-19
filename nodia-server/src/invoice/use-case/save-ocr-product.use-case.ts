import { Injectable } from '@nestjs/common';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { normalizeCashUuid } from '../../business-cash/policies/cash-category.policy.js';
import {
  CashWriteRejection,
  ExecuteCashMutationUseCase,
} from '../../business-cash/use-case/execute-cash-mutation.use-case.js';
import { ProductService } from '../../product/product.service.js';
import { parseSaveOcrProduct } from '../dto/save-ocr-product.dto.js';
import { InvoiceOcrDraftsUseCase } from './invoice-ocr-drafts.use-case.js';

@Injectable()
export class SaveOcrProductUseCase {
  constructor(
    private readonly mutation: ExecuteCashMutationUseCase,
    private readonly products: ProductService,
    private readonly drafts: InvoiceOcrDraftsUseCase,
  ) {}

  execute(rawBusinessId: string, command: unknown, actor: ActorReference) {
    const businessId = normalizeCashUuid(rawBusinessId);
    const { request_key, provider_id, item, draft } = parseSaveOcrProduct(command);
    return this.mutation.execute({
      requestKey: request_key,
      operation: 'ocr_product_save',
      target: { kind: 'business', id: businessId },
      intent: { provider_id, item, draft },
    }, actor, async (manager) => {
      const remaining = draft
        ? await this.drafts.consumeRow(manager, businessId, actor.userId, draft, provider_id)
        : null;
      const [provider] = await manager.query<{ id: string }[]>(
        'SELECT id::text FROM providers WHERE id = $1 AND business_id = $2 AND is_active AND use_ocr FOR SHARE',
        [provider_id, businessId],
      );
      if (!provider) {
        throw new CashWriteRejection(409, 'business:invoice_manual_draft.provider_unavailable');
      }
      const save = await this.products.prepareOcrConfirmation(manager, businessId, provider_id, [item], actor);
      const [product] = await save();
      return {
        product_id: product.id,
        draft: remaining && {
          id: remaining.id,
          version: remaining.version,
          product_count: remaining.product_count,
          updated_at: remaining.updated_at.toISOString(),
        },
      };
    });
  }
}
