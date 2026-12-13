import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import express from 'express';
import { AttemptPilot } from '../../dist/ecommerce/checkout/attempt-pilot.js';
import { FintocInbox, FintocEndpoints } from '../../dist/ecommerce/checkout/fintoc/fintoc-inbox.js';
import { FintocWebhookController } from '../../dist/ecommerce/checkout/fintoc/fintoc-webhook.controller.js';
import { FintocReconciliation } from '../../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js';
import { FintocCheckoutSessions } from '../../dist/ecommerce/checkout/fintoc/fintoc-sessions.js';
import { webhookBodyLimit } from '../../dist/ecommerce/checkout/fintoc/webhook-contract.js';

const prefix = '/api/v1/ecommerce/payment-callbacks/fintoc';

export function signalLab(source, lab) {
  const references = new Map();
  const endpoints = new Map();
  let intercept;
  return {
    controller: FintocWebhookController,
    endpointOverride: [FintocEndpoints, { find: ref => endpoints.get(ref) ?? null }],
    configure(app) {
      app.use(prefix, express.raw({ type: 'application/json', limit: webhookBodyLimit, inflate: false }));
    },
    register(binding, account) {
      const { businessId, storeId, connectionId, credentialGeneration, mode } = binding;
      const ref = randomUUID();
      references.set(account, ref);
      endpoints.set(ref, { businessId, storeId, connectionId, credentialGeneration, mode, webhookSecret: account.webhookSecret });
    },
    async transport(url, init) {
      if (!intercept) return lab.transport(url, init);
      const action = intercept;
      intercept = undefined;
      assert.equal(init.method, 'GET');
      return action(url, init);
    },
    async verify(app, card, bank) {
      const base = await app.getUrl();
      const inbox = app.get(FintocInbox);
      const worker = app.get(FintocReconciliation);
      const run = () => worker.runOne();
      const deliver = async (account, event) => {
        const url = base + prefix + '/' + references.get(account) + '/webhooks';
        const response = await fetch(url, { method: 'POST', body: event.body, redirect: 'error',
          headers: { 'Content-Type': 'application/json', 'Fintoc-Signature': event.signature },
          signal: AbortSignal.timeout(5000) });
        await response.body?.cancel();
        return response.status;
      };
      const track = async item => assert.equal(await inbox.track(item.intent, item.sessionId), true);
      const inspect = async item => {
        const [state] = await source.query(`
          SELECT review,remaining,generation, payment_id,
            (SELECT count(*)::int FROM ecommerce_fintoc_signals s WHERE s.attempt_id=c.attempt_id) AS signals,
            (SELECT array_agg(result ORDER BY generation) FROM ecommerce_fintoc_reads r
              WHERE r.attempt_id=c.attempt_id) AS results
          FROM ecommerce_fintoc_checks c WHERE attempt_id=$1`, [item.intent.attemptId]);
        return state;
      };

      const first = card.success;
      await track(first);
      assert.equal(await inbox.track(first.intent, first.sessionId), false);
      assert.equal(await inbox.track({ ...bank.success.intent, storeId: first.intent.storeId }, first.sessionId), false);
      const finished = card.account.webhook(first.sessionId);
      const paid = card.account.webhook(first.paymentId);
      const send = event => deliver(card.account, event);
      assert.equal(await deliver(bank.account, finished), 400);
      assert.equal(await send({ ...finished, body: Buffer.concat([finished.body, Buffer.from(' ')]) }), 400);
      assert.equal(await send(card.account.webhook(first.sessionId,
        { timestamp: Math.floor(Date.now() / 1000) - 360 })), 400);
      assert.equal(await send(paid), 503); // No trusted payment link until the session read.
      await source.transaction(async tx => {
        await tx.query('SELECT 1 FROM ecommerce_fintoc_checks WHERE attempt_id=$1 FOR UPDATE', [first.intent.attemptId]);
        assert.equal(await send(finished), 503);
      });
      assert.equal((await inspect(first)).signals, 0);
      const requests = lab.counters.requests;
      assert.deepEqual(await Promise.all([send(finished), send(finished), send(finished)]), [204, 204, 204]);
      assert.equal((await inspect(first)).signals, 1);
      assert.equal(lab.counters.requests, requests);
      assert.equal(await run(), 'observed');
      assert.equal((await inspect(first)).payment_id, first.paymentId);
      assert.equal(await send(paid), 204);
      assert.equal(await run(), 'observed');
      assert.equal(await send(card.account.webhook(first.paymentId, { eventId: paid.eventId })), 204);
      assert.equal(await run(), 'idle');
      assert.equal(await send(card.account.webhook(first.paymentId, { type: 'payment_intent.pending' })), 204);
      assert.equal(await run(), 'observed');
      assert.equal(await send(card.account.webhook(first.paymentId, { type: 'payment_intent.failed' })), 204);
      assert.equal(await run(), 'review');
      assert.equal((await inspect(first)).review, 'contradiction');
      assert.deepEqual((await inspect(first)).results, Array(4).fill('succeeded'));
      console.log('Signed HTTP, concurrent dedupe, rollback, early delivery, stale pending and conflicting terminal signal verified.');

      const second = bank.success;
      await track(second);
      const sameId = bank.account.webhook(second.sessionId, { eventId: finished.eventId });
      assert.equal(await deliver(bank.account, sameId), 204);
      assert.equal(await run(), 'observed');
      assert.equal(await deliver(bank.account, bank.account.webhook(second.paymentId,
        { eventId: sameId.eventId })), 409);
      assert.equal((await inspect(second)).review, 'event_collision');
      assert.equal((await inspect(second)).signals, 1);

      const delayed = bank.rejection;
      await track(delayed);
      intercept = () => new Response(null, { status: 429, headers: { 'Retry-After': '60' } });
      assert.equal(await run(), 'scheduled');
      assert.equal(await deliver(bank.account, bank.account.webhook(delayed.sessionId)), 204);
      assert.equal(await run(), 'idle');
      await source.query(`UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp(),retry_after=NULL
        WHERE attempt_id=$1 AND due_at>=clock_timestamp()+interval '50 seconds'`, [delayed.intent.attemptId]);
      assert.equal(await run(), 'observed');
      assert.deepEqual((await inspect(delayed)).results, ['rate_limit', 'rejected']);

      const stopped = card.rejection;
      await track(stopped);
      const { database, port, password } = source.options;
      const interrupted = new Worker(new URL('./business-ecommerce-fintoc-interruption.mjs', import.meta.url), {
        workerData: { database, port, password, connection: app.get(AttemptPilot).connection(stopped.intent) },
      });
      try {
        assert.deepEqual(await once(interrupted, 'exit', { signal: AbortSignal.timeout(20000) }), [0]);
      } finally {
        await interrupted.terminate();
      }
      assert.deepEqual((await inspect(stopped)).results, [null]);
      assert.equal(await run(), 'idle');
      await source.query(`UPDATE ecommerce_fintoc_checks SET lease_until=clock_timestamp()-interval '1 second'
        WHERE attempt_id=$1`, [stopped.intent.attemptId]);
      assert.equal(await run(), 'observed');
      assert.deepEqual((await inspect(stopped)).results, ['lease_expired', 'rejected']);

      const concurrent = bank.left_during;
      await track(concurrent);
      intercept = async (url, init) => {
        assert.equal(await deliver(bank.account, bank.account.webhook(concurrent.sessionId)), 204);
        return lab.transport(url, init);
      };
      assert.equal(await run(), 'scheduled');
      assert.equal(await run(), 'observed');
      assert.deepEqual((await inspect(concurrent)).results, ['expired', 'expired']);

      const lost = card.left_during;
      await track(lost);
      const started = Promise.withResolvers();
      const release = Promise.withResolvers();
      intercept = async (url, init) => {
        started.resolve();
        await release.promise;
        return lab.transport(url, init);
      };
      const stale = run();
      try {
        await Promise.race([started.promise, stale.then(() => assert.fail('No read in flight'))]);
        assert.equal(await run(), 'idle');
        await source.query(`UPDATE ecommerce_fintoc_checks SET lease_until=clock_timestamp()-interval '1 second'
          WHERE attempt_id=$1`, [lost.intent.attemptId]);
        const recovered = new FintocReconciliation(source, app.get(AttemptPilot), app.get(FintocCheckoutSessions));
        assert.equal(await recovered.runOne(), 'observed');
      } finally {
        release.resolve();
      }
      assert.equal(await stale, 'superseded');
      assert.deepEqual((await inspect(lost)).results, ['lease_expired', 'expired']);
      console.log('Merchant isolation, event collision, throttling, recovery without notification and stale worker fencing verified.');

      for (const [item, reason] of [[bank.left_before, 'deadline'], [card.failure, 'exhausted']]) {
        await track(item);
        const query = reason === 'deadline'
          ? 'UPDATE ecommerce_fintoc_checks SET deadline=clock_timestamp() WHERE attempt_id=$1'
          : 'UPDATE ecommerce_fintoc_checks SET remaining=0 WHERE attempt_id=$1';
        await source.query(query, [item.intent.attemptId]);
        const count = lab.counters.requests;
        assert.equal(await run(), 'review');
        assert.equal((await inspect(item)).review, reason);
        assert.equal(lab.counters.requests, count);
      }
      assert.equal(await run(), 'idle');
      for (const store of [card, bank]) {
        for (const item of Object.values(store)) if (item.check) await item.check();
        await store.unchanged();
      }
      const stored = JSON.stringify(await source.query(`
        SELECT to_jsonb(c) AS job,to_jsonb(s) AS signal,to_jsonb(r) AS observation FROM ecommerce_fintoc_checks c
        LEFT JOIN ecommerce_fintoc_signals s USING(attempt_id) LEFT JOIN ecommerce_fintoc_reads r USING(attempt_id)`));
      for (const value of [card.account.webhookSecret, bank.account.webhookSecret, first.sessionId, second.sessionId,
        'private-buyer', 'private-lab-account', 'widget_token', 'redirect_url', 'session_token', paid.signature])
        assert.equal(stored.includes(value), false);
      console.log('Deadlines, observation budget, data minimization and unchanged commerce verified.');
    },
  };
}
