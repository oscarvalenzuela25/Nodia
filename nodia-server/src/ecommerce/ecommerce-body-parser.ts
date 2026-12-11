import { json, type RequestHandler } from 'express';
import { TextDecoder } from 'node:util';

export const ECOMMERCE_DRAFT_HTTP_PATH = '/api/v1/ecommerce/stores/:storeId/content/draft';

export const ECOMMERCE_LISTINGS_HTTP_PATH = '/api/v1/ecommerce/stores/:storeId/listings';

const parseDraftJson = json({
  // Both drafts and the bounded option and variant arrays fit in UTF-8.
  limit: 600 * 1024,
  strict: true,
  verify: (_request, _response, bytes) => {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  },
});


// Keep a distinct middleware name so Nest still installs the global JSON parser.
export const ecommerceDraftBodyParser: RequestHandler = function ecommerceDraftBodyParser(
  request,
  response,
  next,
) {
  parseDraftJson(request, response, next);
};
