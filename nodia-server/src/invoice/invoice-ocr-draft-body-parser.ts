import { json, type RequestHandler } from 'express';
import { TextDecoder } from 'node:util';
import { MAX_OCR_DRAFT_BYTES } from './dto/invoice-ocr-draft.dto.js';

export const INVOICE_OCR_DRAFT_HTTP_PATH = '/api/v1/businesses/:businessId/ocr-drafts';

const parseDraftJson = json({
  limit: MAX_OCR_DRAFT_BYTES,
  strict: true,
  verify: (_request, _response, buffer) => {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  },
});

export const invoiceOcrDraftBodyParser: RequestHandler = (request, response, next) =>
  parseDraftJson(request, response, next);
