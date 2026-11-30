import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { json, type Request, type Response } from 'express';
import { TextDecoder } from 'node:util';
import { teacherError } from './policies/teacher-validation.js';
import {
  flashcardBulkImportMaxBytes,
  flashcardBulkImportMediaType,
} from './teacher-flashcard-bulk-import.contract.js';

const parse = json({
  type: flashcardBulkImportMediaType,
  limit: flashcardBulkImportMaxBytes,
  inflate: false,
  strict: true,
  verify: (_request, _response, buffer, encoding) => {
    if (encoding !== 'utf-8') teacherError('invalid_input', 400);
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  },
});

// The dedicated media type bypasses the default JSON parser. This route
// interceptor runs after the global rate, session and module guards.
@Injectable()
export class TeacherFlashcardBulkImportInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    if (!request.is(flashcardBulkImportMediaType))
      teacherError('invalid_input', 415);
    await new Promise<void>((resolve, reject) => {
      parse(request, response, (error?: unknown) => {
        if (error) reject(error);
        else resolve();
      });
    }).catch((error: unknown) => {
      const type =
        error && typeof error === 'object' && 'type' in error
          ? error.type
          : null;
      if (type === 'entity.too.large')
        teacherError('flashcard_import_too_large', 413);
      teacherError('invalid_input', 400);
    });
    return next.handle();
  }
}
