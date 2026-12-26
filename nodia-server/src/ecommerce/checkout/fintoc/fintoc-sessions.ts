import { Injectable, Optional } from '@nestjs/common';
import { ecommerceDigest } from '../../ecommerce-command.js';
import {
  type Blocked, type CheckoutIntent, type FintocBinding, type FintocTestConnection, type Observation, type PaymentLink,
  type Prepared, type Uncertain, canOpen, fintocVersion, invalid, matchesAccount, parseCreation, parsePayment, parseSession, samePayment,
  sessionId, sessionRequest, validIntent,
} from './session-contract.js';

import { FintocSandboxPilot } from './sandbox-pilot.js';

@Injectable()
export class FintocTestConnections {
  constructor(@Optional() private readonly sandbox?: FintocSandboxPilot) {}

  find(scope: FintocBinding): FintocTestConnection | null {
    const config = this.sandbox?.config;
    if (!config || !this.sandbox?.matches(scope) || config.connectionId !== scope.connectionId
        || config.credentialGeneration !== scope.credentialGeneration) return null;
    const { businessId, storeId, connectionId, credentialGeneration, secret } = config;
    return { businessId, storeId, connectionId, credentialGeneration, secret, mode: 'test' };
  }
}

@Injectable()
export class FintocHttp {
  send(url: string, init: RequestInit) {
    return fetch(url, init);
  }
}

const api = 'https://api.fintoc.com/v2';
const endpoint = api + '/checkout_sessions';
const responseLimit = 64 * 1024;
type ReadResult = Observation | Uncertain | Blocked;
type ReadOperation = { kind: 'get' | 'expire'; id: string }
  | { kind: 'payment'; session: Exclude<Observation, { payment: 'unobserved' }> };
type PrepareOperation = { kind: 'create' } | { kind: 'recover'; id: string };
type Operation = PrepareOperation | ReadOperation;
const changed = (): Uncertain => ({ kind: 'uncertain', reason: 'session_changed' });

export async function readJson(response: Response): Promise<unknown> {
  if (!response.body) return;
  if (response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
      || Number(response.headers.get('content-length')) > responseLimit) {
    await response.body.cancel();
    return;
  }
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = response.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > responseLimit) {
        await reader.cancel();
        return;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    return;
  }
}

function httpFailure(response: Response): Uncertain {
  const httpStatus = response.status;
  if (httpStatus !== 429) return { kind: 'uncertain', reason: 'http', httpStatus };
  const value = response.headers.get('retry-after');
  const seconds = value && /^\d+$/.test(value) ? Number(value)
    : value && value.endsWith(' GMT') ? Math.ceil((Date.parse(value) - Date.now()) / 1000) : NaN;
  return { kind: 'uncertain', reason: 'rate_limit', httpStatus,
    ...(Number.isSafeInteger(seconds) && seconds >= 0 && { retryAfterSeconds: seconds }) };
}

// Internal test-mode adapter. No controller, scheduled dispatch, redirect follow or automatic retry.
// An observation is evidence for a future verifier, never authority to settle a local order.
@Injectable()
export class FintocCheckoutSessions {
  constructor(private readonly connections: FintocTestConnections, private readonly http: FintocHttp) {}

  async createHostedSession(intent: CheckoutIntent, signal?: AbortSignal): Promise<Prepared | Uncertain | Blocked> {
    const receipt = await this.request(intent, { kind: 'create' }, signal);
    if (receipt.kind !== 'prepared') return receipt;
    // An idempotent POST can replay an old creation receipt, including after expiry.
    const current = await this.observeSession(intent, receipt.sessionId, signal);
    if (current.kind !== 'observed') return current.kind === 'uncertain' ? current : invalid();
    if (current.status !== 'created' || !canOpen(intent, sessionRequest(intent), Date.now()))
      return { kind: 'uncertain', reason: 'session_changed' };
    return receipt;
  }

  recoverHostedSession(intent: CheckoutIntent, id: string, signal?: AbortSignal) {
    if (!intent.returnHost) return Promise.resolve(invalid());
    return this.request(intent, { kind: 'recover', id }, signal);
  }

  observeSession(intent: CheckoutIntent, id: string, signal?: AbortSignal): Promise<ReadResult> {
    return this.request(intent, { kind: 'get', id }, signal);
  }

  // Only follow a validated session link. Never use a callback or caller-supplied ID as the payment URL.
  async observePayment(intent: CheckoutIntent, id: string, expected?: PaymentLink, signal?: AbortSignal): Promise<ReadResult> {
    const session = await this.observeSession(intent, id, signal);
    if (session.kind !== 'observed') return session;
    if (session.payment === 'unobserved') return expected ? changed() : session;
    if (expected && (expected.paymentId !== session.paymentId || expected.paymentType !== session.paymentType))
      return changed();
    const verified = await this.request(intent, { kind: 'payment', session }, signal);
    if (verified.kind !== 'observed') return verified;
    // The checkout can switch attempts while the direct GET is in flight.
    const current = await this.observeSession(intent, id, signal);
    if (current.kind !== 'observed') return current;
    if (current.status !== session.status || current.payment === 'unobserved' || !samePayment(session, current))
      return changed();
    return current;
  }

  async expireSession(intent: CheckoutIntent, id: string, signal?: AbortSignal): Promise<ReadResult> {
    // Never mutate a session identified solely by an ID. Re-read with this merchant and match the frozen intent.
    const current = await this.observeSession(intent, id, signal);
    if (current.kind !== 'observed' || current.status === 'expired') return current;
    if (current.status !== 'created') return { kind: 'blocked', reason: 'session' };
    return this.request(intent, { kind: 'expire', id }, signal);
  }

  private request(intent: CheckoutIntent, operation: PrepareOperation, signal?: AbortSignal):
    Promise<Prepared | Uncertain | Blocked>;
  private request(intent: CheckoutIntent, operation: ReadOperation, signal?: AbortSignal):
    Promise<ReadResult>;
  private async request(intent: CheckoutIntent, operation: Operation, signal?: AbortSignal):
    Promise<Prepared | ReadResult> {
    if (!validIntent(intent)) return { kind: 'blocked', reason: 'intent' };
    if ('id' in operation && !sessionId(operation.id)) return { kind: 'blocked', reason: 'session' };
    const { businessId, storeId, connectionId, credentialGeneration } = intent;
    const connection = this.connections.find({ businessId, storeId, connectionId, credentialGeneration });
    if (!matchesAccount(connection, intent)) return { kind: 'blocked', reason: 'connection' };
    const request = sessionRequest(intent);
    if (operation.kind === 'create' && !canOpen(intent, request, Date.now()))
      return { kind: 'blocked', reason: 'window' };
    const read = operation.kind === 'get' || operation.kind === 'payment' || operation.kind === 'recover';
    const url = operation.kind === 'create' ? endpoint
      : operation.kind === 'payment' ? api + '/payment_intents/' + operation.session.paymentId
      : endpoint + '/' + operation.id + (operation.kind === 'expire' ? '/expire' : '');
    const headers: Record<string, string> = {
      Authorization: connection.secret, 'Fintoc-Version': fintocVersion, Accept: 'application/json',
    };
    if (!read) {
      headers['Idempotency-Key'] = ecommerceDigest({ reference: request.metadata.reference, operation });
      if (operation.kind === 'create') headers['Content-Type'] = 'application/json';
    }
    const timeout = AbortSignal.timeout(5000);
    try {
      const response = await this.http.send(url, {
        method: read ? 'GET' : 'POST', headers, redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        ...(operation.kind === 'create' && { body: JSON.stringify(request) }),
      });
      if (response.status !== (read ? 200 : 201)) {
        await response.body?.cancel();
        return httpFailure(response);
      }
      const data = await readJson(response);
      if (operation.kind === 'create') {
        if (!canOpen(intent, request, Date.now())) return invalid();
        return parseCreation(data, request);
      }
      if (operation.kind === 'recover') return parseCreation(data, request, operation.id);
      if (operation.kind === 'payment') {
        const payment = parsePayment(data, request);
        if ('kind' in payment) return payment;
        return samePayment(operation.session, payment) ? operation.session : changed();
      }
      const observed = parseSession(data, request, operation.id);
      if (operation.kind === 'expire' && observed.kind === 'observed' && observed.status !== 'expired') return invalid();
      return observed;
    } catch {
      return { kind: 'uncertain', reason: 'transport' };
    }
  }
}
