// EC-F1-12A–E. Synthetic subset of Fintoc checkout v2 and refunds v1. No account credentials, browser or public listener.
import { createServer } from 'node:http';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { json } from 'node:stream/consumers';
import { refundLab } from './fintoc-refunds.fixture.mjs';

const path = '/v2/checkout_sessions';

// Local scenarios only. Closing the browser provides no evidence of the outcome.
const transitions = {
  in_progress: ['requires_action', 'pending', 'succeeded', 'failed', 'rejected', 'expired'],
  requires_action: ['pending', 'succeeded', 'failed', 'rejected', 'expired'],
  pending: ['succeeded', 'failed', 'rejected', 'expired'],
};

// Events are immutable snapshots. A later delivery signs the original bytes with a fresh timestamp.
function webhookEndpoint(account) {
  const webhookSecret = 'whsec_' + randomBytes(32).toString('hex');
  const events = new Map();
  function webhook(resourceId, { eventId = 'evt_' + randomUUID().replaceAll('-', ''),
    timestamp = Math.floor(Date.now() / 1000), type } = {}) {
    const resource = account.sessions.get(resourceId) ?? account.payments.get(resourceId)?.payment;
    if (!resource) throw new Error('lab:unknown_resource');
    const key = JSON.stringify([resourceId, eventId]);
    const variants = events.get(key) ?? new Map();
    // Explicit overrides let tests submit a conflicting signal without changing the observable resource.
    const eventType = type ?? variants.keys().next().value ?? resource.object + '.' + resource.status;
    if (!variants.has(eventType)) {
      const statuses = resource.object === 'checkout_session' ? ['finished', 'expired']
        : ['succeeded', 'rejected', 'failed', 'pending', 'expired'];
      const status = statuses.find(value => eventType === resource.object + '.' + value);
      if (!status) throw new Error('lab:invalid_event');
      const data = { ...resource, status };
      if (data.object === 'payment_intent' && status !== resource.status) {
        data.error_reason = null;
        data.reference_id = null;
      }
      variants.set(eventType, JSON.stringify({ id: eventId, object: 'event', type: eventType, mode: 'test',
        created_at: new Date().toISOString(), data }));
      events.set(key, variants);
    }
    const body = Buffer.from(variants.get(eventType));
    const digest = createHmac('sha256', webhookSecret).update(timestamp + '.').update(body).digest('hex');
    return { body, signature: 't=' + timestamp + ',v1=' + digest, eventId };
  }
  return { webhookSecret, webhook };
}

function scenarios(account, counters) {
  function openSession(id) {
    const session = account.sessions.get(id);
    const payment = session?.payment_resource?.payment_intent;
    if (!session || session.status === 'expired' || (payment && !transitions[payment.status]))
      throw new Error('lab:inactive_session');
    return session;
  }

  function advancePayment(id, status, errorReason = null) {
    const entry = account.payments.get(id);
    if (!entry || !transitions[entry.payment.status]?.includes(status)) throw new Error('lab:invalid_transition');
    if (errorReason !== null && (!['failed', 'rejected', 'expired'].includes(status)
        || typeof errorReason !== 'string' || !errorReason)) throw new Error('lab:invalid_error_reason');
    const { payment, session } = entry;
    payment.error_reason = errorReason;
    payment.status = status;
    if (status === 'expired') {
      session.status = 'expired';
      counters.expired++;
    } else if (status === 'succeeded' || status === 'requires_action' || status === 'pending') {
      // A bank may still be waiting for another approver after the checkout has closed.
      session.status = 'finished';
    }
    if (status === 'succeeded') payment.reference_id = randomUUID();
  }

  return {
    startPayment(sessionId, method) {
      const session = openSession(sessionId);
      if (session.status !== 'created' || !session.payment_method_types.includes(method))
        throw new Error('lab:invalid_start');
      const id = 'pi_' + randomUUID().replaceAll('-', '');
      const payment = {
        id, mode: 'test', object: 'payment_intent', status: 'in_progress', payment_type: method,
        amount: session.amount, currency: session.currency, expires_at: session.expires_at,
        created_at: new Date().toISOString(), customer_email: 'private-buyer@example.invalid',
        sender_account: method === 'bank_transfer' ? { number: 'private-lab-account', holder_name: 'Lab Buyer' } : null,
        widget_token: randomUUID(), reference_id: null, error_reason: null,
      };
      session.status = 'in_progress';
      session.payment_resource = { payment_intent: payment };
      account.payments.set(id, { payment, session });
      return id;
    },
    advancePayment,
    expireFailedSession(id) {
      const session = account.sessions.get(id);
      if (session?.payment_resource?.payment_intent?.status !== 'failed' || session.status === 'expired')
        throw new Error('lab:inactive_session');
      session.status = 'expired';
      counters.expired++;
    },
    failNextRead() { account.failRead = true; },
    abandon(id) {
      openSession(id);
    },
    elapse(id) {
      const session = openSession(id);
      if (session.payment_resource) return advancePayment(session.payment_resource.payment_intent.id, 'expired');
      session.status = 'expired';
      counters.expired++;
    },
  };
}

export async function startCheckoutLab() {
  const accounts = new Map();
  const counters = { requests: 0, created: 0, replayed: 0, expired: 0 };
  const server = createServer(async (request, response) => {
    const reply = (status, data) => {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(data));
    };
    const error = (status, code) => reply(status, { error: { code } });
    try {
      counters.requests++;
      const { headers, method, url } = request;
      const account = accounts.get(headers.authorization);
      if (!account) return error(401, 'invalid_key');
      if (headers['fintoc-version'] !== '2026-02-01') return error(400, 'version');
      if (method === 'GET' && account.failRead) {
        account.failRead = false;
        return error(503, 'unavailable');
      }
      const refund = /^\/v1\/refunds\/(ref_[a-z0-9]+)$/.exec(url);
      if (refund && method === 'GET') {
        const entry = account.refunds.get(refund[1]);
        return entry ? reply(200, entry) : error(404, 'missing');
      }
      const payment = /^\/v2\/payment_intents\/(pi_[a-z0-9]+)$/.exec(url);
      if (payment && method === 'GET') {
        const entry = account.payments.get(payment[1]);
        return entry ? reply(200, entry.payment) : error(404, 'missing');
      }
      const match = /^\/v2\/checkout_sessions\/(cs_[a-z0-9]+)(\/expire)?$/.exec(url);
      const session = match && account.sessions.get(match[1]);
      if (method === 'GET' && session && !match[2]) return reply(200, session);
      const createRefund = url === '/v1/refunds';
      if (method !== 'POST' || (!createRefund && url !== path && !(session && match[2]))) return error(404, 'missing');
      const key = headers['idempotency-key'];
      if (!key) return error(400, 'missing_key');
      const payload = session ? null : await json(request);
      const identity = JSON.stringify([url, payload]);
      const previous = account.receipts.get(key);
      if (previous) {
        if (previous.identity !== identity) return error(400, 'invalid_idempotent_request');
        counters.replayed++;
        return reply(201, previous.body);
      }
      let result;
      if (createRefund) {
        if (headers['content-type'] !== 'application/json') return error(400, 'invalid_request');
        result = account.refunds.create(payload);
        if (!result) return error(400, 'invalid_request');
      } else if (session) {
        if (session.status !== 'created') return error(400, 'cannot_expire');
        session.status = 'expired';
        counters.expired++;
        result = session;
      } else {
        if (headers['content-type'] !== 'application/json' || payload.flow !== 'payment' || payload.currency !== 'CLP'
            || !Number.isSafeInteger(payload.amount) || payload.amount < 1
            || !(Date.parse(payload.expires_at) >= Date.now() + 600_000)
            || !Array.isArray(payload.payment_method_types) || !payload.payment_method_types.length
            || !payload.payment_method_types.every(type => ['card', 'bank_transfer'].includes(type)))
          return error(400, 'invalid_request');
        const id = 'cs_' + randomUUID().replaceAll('-', '');
        result = { ...payload, id, mode: 'test', object: 'checkout_session', status: 'created',
          created_at: new Date().toISOString(), payment_resource: null,
          redirect_url: (payload.success_url ? 'https://test.pay.fintoc.com/' : 'https://pay.fintoc.com/') + id,
          session_token: randomUUID() };
        account.sessions.set(id, result);
        counters.created++;
      }
      account.receipts.set(key, { identity, body: structuredClone(result) });
      if (account.drop) {
        account.drop = false;
        return response.destroy();
      }
      return reply(201, result);
    } catch {
      return error(400, 'malformed');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    counters,
    account() {
      const secret = 'sk_test_local_' + randomUUID();
      const account = { sessions: new Map(), payments: new Map(), receipts: new Map(), drop: false };
      account.refunds = refundLab(account.payments);
      accounts.set(secret, account);
      return { secret, ...account.refunds.scenarios, ...scenarios(account, counters), ...webhookEndpoint(account),
        loseNextResponse() { account.drop = true; } };
    },
    // Only rewrite requests for the pinned provider and synthetic keys to our loopback listener.
    async transport(input, init) {
      const url = new URL(input);
      if (url.origin !== 'https://api.fintoc.com' || url.username || url.password || url.search || url.hash
          || !accounts.has(new Headers(init.headers).get('Authorization')) || init.redirect !== 'error')
        throw new Error('lab:unexpected_request');
      return fetch(origin + url.pathname, { ...init, redirect: 'error' });
    },
    async close() {
      server.close();
      server.closeAllConnections();
      await once(server, 'close');
      accounts.clear();
    },
  };
}
