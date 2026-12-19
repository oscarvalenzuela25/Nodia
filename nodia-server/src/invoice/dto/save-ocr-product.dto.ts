import { BadRequestException } from '@nestjs/common';
import {
  assertCashFields,
  normalizeCashUuid,
  normalizeCashVersion,
} from '../../business-cash/policies/cash-category.policy.js';
import { isCatalogId } from '../../common/dto/catalog-id.dto.js';
import { normalizeOcrProducts } from '../../product/ocr-confirmation-products.js';
import { normalizeOcrDraftRowKey } from './invoice-ocr-draft.dto.js';

export function parseSaveOcrProduct(raw: unknown) {
  assertCashFields(raw, ['request_key', 'provider_id', 'item', 'draft']);
  if (!isCatalogId(raw.provider_id)) throw new BadRequestException('business:cash_invalid_command');
  const draft = raw.draft;
  if (draft !== undefined) assertCashFields(draft, ['id', 'version', 'row_key']);
  return {
    request_key: normalizeCashUuid(raw.request_key),
    provider_id: raw.provider_id,
    item: normalizeOcrProducts([raw.item])[0],
    draft: draft && {
      id: normalizeCashUuid(draft.id),
      version: normalizeCashVersion(draft.version),
      row_key: normalizeOcrDraftRowKey(draft.row_key),
    },
  };
}
