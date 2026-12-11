import { json, type RequestHandler } from 'express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TextDecoder } from 'node:util';

export const NODIA_CV_HTTP_PATH = '/api/v1/nodia-cv';

function verifyUtf8(_request: IncomingMessage, _response: ServerResponse, bytes: Buffer) {
  // Reject invalid UTF-8 instead of persisting replacement characters.
  new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

const parseJson = json({ limit: 128 * 1024, strict: true, verify: verifyUtf8 });
const parseProfileJson = json({ limit: 256 * 1024, strict: true, verify: verifyUtf8 });

export const nodiaCvBodyParser: RequestHandler = function nodiaCvBodyParser(
  request,
  response,
  next,
) {
  response.setHeader('Cache-Control', 'private, no-store');
  const writesProfile = (request.method === 'POST' && /^\/profiles\/?$/i.test(request.path))
    || (request.method === 'PUT' && /^\/profiles\/[^/]+\/?$/i.test(request.path));
  (writesProfile ? parseProfileJson : parseJson)(request, response, next);
};
