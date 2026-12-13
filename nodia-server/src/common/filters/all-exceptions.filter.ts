import { CheckoutConflict } from '../../ecommerce/ecommerce-errors.js';
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CodexOperationException } from '../ai/codex/codex-contract.js';
import { GeminiUpstreamException } from '../ai/gemini-upstream.exception.js';
import { randomUUID } from 'node:crypto';

const nodiaCvErrors = new Set([
  'auth:session_expired',
  'auth:unauthorized',
  'core:module_access_required',
  'nodiaCv:invalid_profile_dates',
  'nodiaCv:invalid_profile_entry',
  'nodiaCv:profile_too_large',
  'nodiaCv:profile_not_found',
  'nodiaCv:stale_profile',
  'nodiaCv:request_key_conflict',
  'nodiaCv:request_closed',
  'nodiaCv:generation_not_found',
  'nodiaCv:generation_expired',
  'nodiaCv:draft_not_ready',
  'nodiaCv:stale_draft',
  'nodiaCv:edit_in_progress',
  'nodiaCv:invalid_draft_review',
  'nodiaCv:pdf_not_found',
  'nodiaCv:pdf_stale',
  'nodiaCv:pdf_busy',
  'nodiaCv:pdf_timeout',
  'nodiaCv:pdf_limits',
  'nodiaCv:pdf_render_failed',
  'nodiaCv:pdf_read_failed',
  'nodiaCv:pdf_no_text',
  'nodiaCv:pdf_layout_invalid',
  'nodiaCv:pdf_text_mismatch',
  'nodiaCv:pdf_integrity_failed',
  'nodiaCv:version_not_found',
  'nodiaCv:version_name_conflict',
  'nodiaCv:version_already_saved',
  'nodiaCv:idempotency_conflict',
  'nodiaCv:generation_invalid_input',
  'nodiaCv:generation_input_too_large',
  'nodiaCv:generation_queue_busy',
  'nodiaCv:generation_selection_unqualified',
  'nodiaCv:agentic_transport_unavailable',
  'nodiaCv:configuration_unavailable',
  'nodiaCv:invalid_cursor',
  'nodiaCv:connection_catalog_too_large',
]);

const personalNewsErrors = new Set([
  'auth:session_expired',
  'auth:unauthorized',
  'core:module_access_required',
  'news:connection_required',
  'news:invalid_input',
  'news:operation_in_progress',
  'news:operation_superseded',
  'news:provider_credentials_invalid',
  'news:provider_invalid_response',
  'news:provider_pending',
  'news:provider_rate_limited',
  'news:provider_unavailable',
]);

const ecommerceFallbackErrors: Readonly<Record<number, readonly [string, string]>> = {
  400: ['INVALID_INPUT', 'business:ecommerce.invalid_input'],
  401: ['SESSION_EXPIRED', 'auth:session_expired'],
  403: ['MODULE_ACCESS_REQUIRED', 'core:module_access_required'],
  404: ['RESOURCE_NOT_FOUND', 'business:resource_not_found'],
  409: ['CONFLICT', 'business:ecommerce.conflict'],
  413: ['INPUT_TOO_LARGE', 'business:ecommerce.input_too_large'],
  415: ['INVALID_INPUT', 'business:ecommerce.invalid_input'],
  429: ['RATE_LIMIT_EXCEEDED', 'core:rate_limit_exceeded'],
  503: ['TEMPORARILY_UNAVAILABLE', 'business:ecommerce.busy'],
};

const ecommerceMessage = /^(?:business:ecommerce\.[a-z][a-z0-9_]{0,63}|business:resource_not_found|auth:(?:session_expired|unauthorized)|core:module_access_required)$/;
const ecommerceField = /^[a-z][a-zA-Z0-9]*(?:\.(?:[a-z][a-zA-Z0-9]*|\d{1,2})){0,5}$/;

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const privateReference = /^\/api\/v1\/ecommerce\/reference(?:\/|$)/iu.test(request.path);
    if (privateReference || request.path === '/api/v1/ecommerce' || request.path.startsWith('/api/v1/ecommerce/')) {
      if (privateReference) response.setHeader('X-Robots-Tag', 'noindex, nofollow');
      this.ecommerceError(exception, response);
      return;
    }
    if (/^\/api\/v1\/nodia-cv(?:\/|$)/iu.test(request.path)) {
      this.nodiaCvError(exception, response);
      return;
    }
    if (/^\/api\/v1\/news\/personal(?:\/|$)/iu.test(request.path)) {
      this.personalNewsError(exception, response);
      return;
    }
    if(request.path==='/api/v1/teacher'||request.path.startsWith('/api/v1/teacher/')){
      const detail=exception instanceof HttpException?exception.getResponse():null;
      const record=detail&&typeof detail==='object'?detail as Record<string,unknown>:null;
      const rawStatus=exception&&typeof exception==='object'&&'status' in exception?(exception as {status:unknown}).status:null;
      const status=exception instanceof HttpException?exception.getStatus():rawStatus===413?413:rawStatus===400?400:500;
      const candidate=record?.code??record?.message??detail;
      const code=typeof candidate==='string'&&/^(?:teacher:)?[a-z][a-z0-9_]{0,100}$/.test(candidate)
        ?candidate.replace(/^teacher:/,''):status===400||status===413?'invalid_input':status===401?'session_expired':status===403?'module_access_required':status===404?'not_found':'request_failed';
      response.setHeader('Cache-Control','no-store');
      // Only observed local capacity values are exposed; no invented provider retry interval.
      const retry=record?.retry_after_seconds;
      if(status===429&&typeof retry==='number'&&Number.isSafeInteger(retry)&&retry>0)response.setHeader('Retry-After',String(retry));
      this.logger.warn({event:'teacher_http_error',status,code});
      const calendarField =
        request.path.startsWith('/api/v1/teacher/calendar/') &&
        code === 'calendar_invalid_input' &&
        typeof record?.field === 'string' &&
        /^[a-z_][a-z0-9_.]{0,120}$/i.test(record.field)
          ? { field: record.field }
          : {};
      response.status(status).json({code,message:`teacher:${code}`,...calendarField});return;
    }
    if (exception instanceof GeminiUpstreamException && exception.retryAfterSeconds !== null) {
      response.setHeader('Retry-After', String(exception.retryAfterSeconds));
    }

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal Server Error';
    if (request.path === '/api/v1/nodia-ai' || request.path.startsWith('/api/v1/nodia-ai/')) {
      const detail = exceptionResponse && typeof exceptionResponse === 'object'
        ? exceptionResponse as Record<string, unknown> : null;
      const candidate = typeof exceptionResponse === 'string' ? exceptionResponse : detail?.message;
      const code = typeof candidate === 'string' && /^(?:nodia_ai|auth):[a-z0-9_]{1,100}$/.test(candidate)
        ? candidate : status === 400 || status === 413 ? 'nodia_ai:invalid_input'
        : status === 401 ? 'auth:session_expired' : status === 403 ? 'nodia_ai:capability_denied'
        : status === 404 ? 'nodia_ai:conversation_not_found'
        : status === 429 ? 'nodia_ai:rate_limited' : 'nodia_ai:request_failed';
      const provided = response.getHeader('X-Request-Id');
      const correlationId = typeof provided === 'string' && /^[a-f0-9-]{36}$/i.test(provided) ? provided : randomUUID();
      const retry = detail?.retry_after_seconds;
      if (status === HttpStatus.TOO_MANY_REQUESTS && typeof retry === 'number' && Number.isSafeInteger(retry) && retry > 0)
        response.setHeader('Retry-After', String(retry));
      response.setHeader('Cache-Control','no-store');
      response.setHeader('X-Request-Id',correlationId);
      this.logger.warn({event:'nodia_ai_http_error',status,code,correlation_id:correlationId});
      response.status(status).json({error:{code,message_key:code,field_errors:[],
        retry_action:status===409?'manual_after_review':'none',correlation_id:correlationId}});
      return;
    }
    if (request.path.startsWith('/api/v1/nodia-ai/') && exceptionResponse && typeof exceptionResponse === 'object') {
      const retry = (exceptionResponse as Record<string, unknown>).retry_after_seconds;
      if (status === HttpStatus.TOO_MANY_REQUESTS && typeof retry === 'number' && Number.isSafeInteger(retry) && retry > 0)
        response.setHeader('Retry-After', String(retry));
    }

    let message: string | object = 'Internal Server Error';
    let error = 'Internal Server Error';

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const respObj = exceptionResponse as Record<string, unknown>;
      message = (respObj.message as string | object) || exceptionResponse;
      error =
        (respObj.error as string) ||
        (exception instanceof HttpException ? exception.name : 'Error');
    } else if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
      error = exception instanceof HttpException ? exception.name : 'Error';
    }

    // These expected failures are aggregated by the limiter/storage to avoid
    // logging a stack trace for every rejected request during a flood/outage.
    const rateLimitFailure =
      (status === HttpStatus.TOO_MANY_REQUESTS &&
        error === 'RATE_LIMIT_EXCEEDED') ||
      (status === HttpStatus.SERVICE_UNAVAILABLE &&
        error === 'RATE_LIMIT_UNAVAILABLE');
    if (rateLimitFailure) {
      response.setHeader('Cache-Control', 'no-store');
    } else {
      const details =
        exception instanceof Error ? exception.stack || exception.message : String(exception);
      this.logger.error(
        `[${request.method}] ${request.path} - Status: ${status} - Type: ${error} - Details: ${details}`,
      );
    }

    if (status >= 500 && !(exception instanceof HttpException) && !rateLimitFailure) {
      message = 'Internal Server Error';
      error = 'Internal Server Error';
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.path,
      method: request.method,
      error,
      message,
      ...(exception instanceof CodexOperationException ? { code: exception.code, ...(exception.requestId ? { requestId: exception.requestId } : {}) } : {}),
      ...(exception instanceof GeminiUpstreamException && typeof exceptionResponse === 'object'
        ? { upstreamRequestId: (exceptionResponse as Record<string, unknown>).upstreamRequestId,
          ...(exception.upstreamErrorCode ? { upstreamErrorCode: exception.upstreamErrorCode } : {}) }
        : {}),
    });
  }

  private ecommerceError(exception: unknown, response: Response): void {
    const http = exception instanceof HttpException ? exception : null;
    const detail = http?.getResponse();
    const record = detail && typeof detail === 'object' ? detail as Record<string, unknown> : null;
    const raw = exception && typeof exception === 'object' ? exception as Record<string, unknown> : null;
    const rawStatus = raw?.status ?? raw?.statusCode;
    const status = http?.getStatus() ?? (
      raw?.type === 'entity.verify.failed' ? 400
        : rawStatus === 400 || rawStatus === 413 || rawStatus === 415 ? rawStatus : 500
    );
    const [fallbackCode, fallbackMessage] = ecommerceFallbackErrors[status] ??
      ['REQUEST_FAILED', 'core:server_error_toast'];
    const errorCode = record?.code ?? record?.error;
    const code = typeof errorCode === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(errorCode)
      ? errorCode : fallbackCode;
    const candidate = typeof detail === 'string' ? detail : record?.message;
    const message = typeof candidate === 'string' && ecommerceMessage.test(candidate)
      ? candidate : fallbackMessage;
    const fields = record?.fields && typeof record.fields === 'object' && !Array.isArray(record.fields)
      ? Object.fromEntries(Object.entries(record.fields).filter(([field, value]) =>
        ecommerceField.test(field) && typeof value === 'string' && ecommerceMessage.test(value),
      ).slice(0, 50))
      : undefined;
    const correlationId = randomUUID();
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Request-Id', correlationId);
    if (status >= 500) {
      this.logger.warn({ event: 'ecommerce_http_error', status, code, correlationId });
    }
    response.status(status).json({
      statusCode: status,
      code,
      error: code,
      message,
      ...(fields && Object.keys(fields).length > 0 ? { fields } : {}),
      ...(exception instanceof CheckoutConflict ? exception.projection : {}),
      correlationId,
    });
  }

  private nodiaCvError(exception: unknown, response: Response): void {
    const http = exception instanceof HttpException ? exception : null;
    const detail = http?.getResponse();
    const record = detail && typeof detail === 'object' ? detail as Record<string, unknown> : null;
    const raw = exception && typeof exception === 'object' ? exception as Record<string, unknown> : null;
    const status = http?.getStatus() ?? (
      raw?.type === 'entity.verify.failed' ? 400
        : raw?.status === 400 || raw?.status === 413 || raw?.status === 415 ? raw.status : 500
    );
    const candidate = typeof detail === 'string' ? detail : record?.message;
    const fallback = status === 413 ? 'nodiaCv:profile_too_large'
      : status === 400 || status === 415 ? 'nodiaCv:invalid_input'
      : status === 401 ? 'auth:session_expired'
      : status === 403 ? 'core:module_access_required'
      : status === 404 ? 'nodiaCv:profile_not_found'
      : status === 429 ? 'nodiaCv:rate_limited' : 'nodiaCv:request_failed';
    const message = typeof candidate === 'string' && nodiaCvErrors.has(candidate) ? candidate : fallback;
    const field = (message === 'nodiaCv:invalid_profile_dates' || message === 'nodiaCv:invalid_profile_entry') &&
      typeof record?.field === 'string' && /^[a-z_]+\.\d{1,2}\.[a-z_]+$/.test(record.field) ? record.field : undefined;

    response.setHeader('Cache-Control', 'private, no-store');
    this.logger.warn({ event: 'nodia_cv_http_error', status, code: message });
    response.status(status).json({ statusCode: status, message, ...(field ? { field } : {}) });
  }

  private personalNewsError(exception: unknown, response: Response): void {
    const http = exception instanceof HttpException ? exception : null;
    const rawStatus = exception && typeof exception === 'object' && 'status' in exception
      ? exception.status : null;
    const status = http?.getStatus() ?? (rawStatus === 400 || rawStatus === 413 ? rawStatus : 500);
    const detail = http?.getResponse();
    const record = detail && typeof detail === 'object' ? detail as Record<string, unknown> : null;
    const candidate = typeof detail === 'string' ? detail : record?.message;
    const fallback = status === 400 || status === 413 ? 'news:invalid_input'
      : status === 401 ? 'auth:session_expired'
      : status === 429 ? 'news:provider_rate_limited' : 'news:request_failed';
    const message = typeof candidate === 'string' && personalNewsErrors.has(candidate)
      ? candidate : fallback;
    const retry = record?.retry_after_seconds;
    const source = record?.retry_source;
    const metadata = (status === 429 || status === 503) &&
      typeof retry === 'number' && Number.isSafeInteger(retry) && retry > 0 &&
      (source === 'provider' || source === 'local')
      ? { retry_after_seconds: retry, retry_source: source } : {};

    response.setHeader('Cache-Control', 'private, no-store');
    if (metadata.retry_after_seconds) response.setHeader('Retry-After', String(metadata.retry_after_seconds));
    this.logger.warn({ event: 'personal_news_http_error', status, code: message });
    response.status(status).json({ statusCode: status, message, ...metadata });
  }
}
