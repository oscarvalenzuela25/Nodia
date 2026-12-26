// EC-F1-17. Real Nest HTTP, guest redemption, workers and PG16. All providers are local fixtures.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { contact } from './fixtures/business-ecommerce-attempts.fixture.mjs';
import { address, intent, origin, privateBody, publishConfig, storefront } from './fixtures/business-ecommerce-checkout.fixture.mjs';
import {
  admin, instant, purchase, refund, response, withCommunicationsLab,
} from './fixtures/business-ecommerce-communications.fixture.mjs';

const notices = '/notifications';
const documents = '/fiscal-documents';
const reason = 'Solicitud del cliente de laboratorio';
const pickupInstructions = 'Retiro simulado en Calle Sandbox 100, Santiago.';
const readOnly = ['orders:read', 'notifications:read', 'fiscal:read'];

async function grant(shop, capabilities) {
  const { businessId } = shop.scope;
  const { version } = response(await shop.current()).store;
  response(await shop.send('PUT', shop.path + '/staff/4', shop.actor, {
    businessId, expectedVersion: version, capabilities: ['store:read', ...capabilities],
  }, intent()));
}

async function commerce({ source, counters }) {
  const [snapshot] = await source.query(`SELECT
    (SELECT jsonb_agg(jsonb_build_array(id,status,version) ORDER BY id) FROM ecommerce_orders) AS orders,
    (SELECT jsonb_agg(jsonb_build_array(id,status,version) ORDER BY id) FROM ecommerce_payment_attempts) AS attempts,
    (SELECT count(*) FROM ecommerce_inventory_movements) AS inventory,
    (SELECT count(*) FROM ecommerce_fintoc_captures) AS captures,
    (SELECT count(*) FROM ecommerce_refund_ledger) AS refunds`);
  return { ...snapshot, requests: counters.requests };
}

async function notice(order, kind, status, actor) {
  const result = await order.read(notices, actor);
  const { items } = response(result);
  assert.match(result.headers.get('cache-control'), /no-store/);
  const matches = items.filter(item => item.kind === kind);
  assert.equal(matches.length, 1, kind);
  const [item] = matches;
  assert.equal(item.status, status, item.reason ?? kind);
  assert.ok(item.sourceEventId && item.notificationId && item.recipient);
  assert.ok(item.recipient.includes('***'));
  const encoded = JSON.stringify(items);
  for (const value of [order.email, contact.name, contact.phone, address.street, '#token=', 'Copia del contrato']) {
    assert.ok(!encoded.includes(value), 'Private value leaked in notification history');
  }
  return item;
}

const resend = (order, row, actor, key) => order.write(notices + '/' + row.notificationId + '/resend',
  { expectedVersion: row.version, reason }, actor, key);

async function observe({ worker, source, mail }, row, outcome, forge = false) {
  mail.observation = outcome;
  mail.forge = forge;
  const calls = mail.sent.length;
  await source.query('UPDATE ecommerce_notifications SET next_observation_at=clock_timestamp() WHERE id=$1',
    [row.notificationId]);
  await worker.runOne();
  assert.equal(mail.sent.length, calls);
}

async function send(lab, order, kind, disposition = 'submitted') {
  const { worker, mail } = lab;
  const { sender } = order.store;
  const queued = await notice(order, kind, 'queued');
  mail.disposition = disposition;
  const count = mail.sent.length;
  const status = disposition === 'lost' ? 'uncertain' : disposition;
  const claims = await Promise.all([worker.runOne(), worker.runOne()]);
  assert.deepEqual(claims.sort(), [status, null].sort());
  assert.equal(mail.sent.length, count + 1);
  const item = await notice(order, kind, status);
  assert.equal(item.notificationId, queued.notificationId);
  assert.equal(item.sourceEventId, queued.sourceEventId);
  assert.equal(item.attempts, queued.attempts + 1);
  const message = mail.sent.at(-1);
  assert.equal(message.accountId, sender.accountId);
  assert.ok(message.from === sender.sender && message.to === order.email);
  assert.ok(message.replyTo === sender.replyTo && message.bounce === sender.bounce);
  assert.ok(message.subject.startsWith(order.shop.name + ' · '));
  assert.ok(message.text.includes(sender.replyTo));
  assert.ok(!message.text.includes(contact.phone) && !message.text.includes(address.street));
  const token = message.text.match(/#token=([0-9a-f]{64})$/)?.[1];
  assert.ok(token && message.text.endsWith(origin(order.shop) + '/pedido/acceso#token=' + token));
  if (kind === 'order_confirmed') {
    const [snapshot] = await order.shop.source.query(
      "SELECT snapshot#>>'{summary,termsText}' AS terms FROM ecommerce_orders WHERE id=$1", [order.orderId]);
    assert.ok(snapshot.terms && message.text.includes(snapshot.terms));
    assert.ok(message.text.includes('Copia del contrato'));
    assert.ok(message.text.includes('Total · CLP ' + order.totals.totalMinor));
  } else {
    assert.ok(!message.text.includes('Copia del contrato'));
  }
  return { item, token, message };
}

async function deliver(lab, order, kind) {
  const { item, message } = await send(lab, order, kind);
  assert.ok(!item.deliveredAt);
  await observe(lab, item, 'delivered');
  assert.ok((await notice(order, kind, 'delivered')).deliveredAt);
  return message;
}

async function interrupted({ worker, source, mail }, order, kind) {
  const queued = await notice(order, kind, 'queued');
  const count = mail.sent.length;
  // The provider accepted the envelope, but PostgreSQL failed before the worker persisted its result.
  await source.query(`
    CREATE FUNCTION interrupt_ack() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'lab_ack_interrupted'; END $$;
    CREATE TRIGGER interrupt_ack BEFORE UPDATE ON ecommerce_notifications
      FOR EACH ROW WHEN (OLD.status='sending' AND NEW.status='submitted') EXECUTE FUNCTION interrupt_ack()`);
  try {
    await assert.rejects(worker.runOne(), /lab_ack_interrupted/);
  } finally {
    await source.query('DROP TRIGGER interrupt_ack ON ecommerce_notifications; DROP FUNCTION interrupt_ack()');
  }
  assert.equal(mail.sent.length, count + 1);
  const sending = await notice(order, kind, 'sending');
  assert.equal(sending.notificationId, queued.notificationId);
  response(await resend(order, sending), 409);
  assert.equal(await worker.runOne(), null);
  await observe({ worker, source, mail }, sending, 'delivered');
  assert.equal((await notice(order, kind, 'delivered')).attempts, 1);
}

function redeem(shop, token) {
  return shop.send('POST', storefront + '/order-access/redeem', null, { token }, { ...shop.viewer, Origin: origin(shop) });
}

async function lostResponse(lab, order) {
  const { b, worker, source } = lab;
  const { shop, orderId } = order;
  const kind = 'order_confirmed';
  const other = admin(b.shop, orderId);
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [shop.scope.businessId]);
  await grant(shop, ['orders:read']);
  for (const path of [notices, documents]) {
    response(await order.read(path, '4'), 403);
    response(await other.read(path), 404);
  }
  await grant(shop, readOnly);
  const first = await send(lab, order, kind, 'lost');
  response(await resend(order, first.item), 409);
  assert.equal(await worker.runOne(), null);
  await observe(lab, first.item, 'delivered', true);
  await notice(order, kind, 'uncertain');
  await observe(lab, first.item, 'delivered');
  const accepted = await notice(order, kind, 'delivered', '4');
  response(await redeem(b.shop, first.token), 404, 'ORDER_ACCESS_INVALID');
  const attempts = await Promise.all([redeem(shop, first.token), redeem(shop, first.token)]);
  assert.deepEqual(attempts.map(result => result.status).sort(), [200, 404]);
  assert.deepEqual(privateBody(attempts.find(result => result.status === 200)), { orderId });
  response(attempts.find(result => result.status === 404), 404, 'ORDER_ACCESS_INVALID');

  response(await resend(order, accepted, '4'), 403);
  response(await resend(other, accepted), 404);
  await grant(shop, [...readOnly, 'notifications:resend']);
  const key = randomUUID();
  const repeat = () => resend(order, accepted, '4', key);
  const [one, two] = await Promise.all([repeat(), repeat()]);
  const receipt = response(one, 202);
  assert.deepEqual(response(two, 202), receipt);
  assert.ok(receipt.jobId && receipt.notificationId === accepted.notificationId);
  response(await resend(order, accepted, '4'), 409);
  const termsFor = lab.cart.termsFor;
  lab.cart.termsFor = () => null;
  const second = await send(lab, order, kind);
  lab.cart.termsFor = termsFor;
  assert.ok(second.message.text.replace(second.token, first.token) === first.message.text);
  assert.ok(first.token !== second.token && first.message.reference !== second.message.reference);
  response(await resend(order, second.item), 409);
  await observe(lab, second.item, 'delivered');
  await notice(order, kind, 'delivered');
  const [audit] = await source.query(`SELECT actor_id::text AS actor,resend_reason,access_expires_at>created_at AS ttl,
    message_digest IS NOT NULL AS sent,observation_digest IS NOT NULL AS observed
    FROM ecommerce_notification_jobs WHERE id=$1 AND notification_id=$2`, [receipt.jobId, accepted.notificationId]);
  assert.deepEqual(audit, { actor: '4', resend_reason: reason, ttl: true, sent: true, observed: true });
  await grant(shop, readOnly);
  response(await repeat(), 403);
  await source.query(`UPDATE ecommerce_order_access SET expires_at=clock_timestamp()-interval '1 minute'
    WHERE order_id=$1 AND redeemed_at IS NULL`, [orderId]);
  response(await redeem(shop, second.token), 404, 'ORDER_ACCESS_INVALID');
  assert.equal(await worker.runOne(), null);
  console.log('Lost acknowledgment, signed observation, grant revocation, duplicate resend, scoped redemption and expiry.');
}

async function failure(lab, order) {
  const { worker, mail } = lab;
  const kind = 'order_confirmed';
  const count = mail.sent.length;
  order.store.sender.verified = false;
  assert.equal(await worker.runOne(), 'failed');
  const unavailable = await notice(order, kind, 'failed');
  assert.equal(unavailable.reason, 'SENDER_UNAVAILABLE');
  assert.equal(unavailable.nextAction, 'verify_sender');
  assert.equal(unavailable.responsible, 'operations');
  assert.equal(mail.sent.length, count);
  response(await resend(order, unavailable), 409);
  order.store.sender.verified = true;
  response(await resend(order, unavailable), 202);
  const failed = await send(lab, order, kind, 'failed');
  response(await resend(order, failed.item), 202);
  const accepted = await send(lab, order, kind);
  await observe(lab, accepted.item, 'bounced');
  const bounced = await notice(order, kind, 'bounced');
  assert.equal(bounced.reason, 'BOUNCED');
  assert.equal(bounced.nextAction, 'review_suppression');
  response(await resend(order, bounced), 409);
  assert.equal(await worker.runOne(), null);
}

async function fiscal(order, kind, adjustment) {
  const result = await order.read(documents);
  const { version, items } = response(result);
  assert.match(result.headers.get('cache-control'), /no-store/);
  const obligation = items.find(item => item.kind === kind);
  assert.ok(obligation, kind);
  assert.equal(Date.parse(obligation.dueAt) - Date.parse(obligation.createdAt), 24 * 3600000);
  const { totalMinor, currency, netMinor, taxMinor, baseDocumentId, refundId } = obligation;
  const { shop, orderId, store: { issuer } } = order;
  assert.equal(currency, 'CLP');
  assert.equal(Number(totalMinor), Number(netMinor) + Number(taxMinor));
  assert.equal(totalMinor, adjustment?.amount ?? order.totals.totalMinor);
  if (adjustment) {
    assert.equal(refundId, adjustment.refundId);
    assert.equal(baseDocumentId, adjustment.base);
  } else {
    assert.equal(netMinor, order.totals.netMinor);
    assert.equal(taxMinor, order.totals.taxMinor);
  }
  const issuedAt = await instant(shop.source);
  const evidenceReference = 'LAB-' + randomUUID();
  const proof = {
    kind, issuerTaxId: issuer.issuerTaxId, totalMinor, issuedAt, evidenceReference,
    ...(refundId && { refundId }),
    ...(issuer.model === 'always_receipt' ? { folio: '105' } : { externalReference: 'LAB-' + randomUUID() }),
  };
  const evidence = {
    ...shop.scope, ...proof, orderId, environment: 'lab', currency, netMinor, taxMinor, deliveredAt: issuedAt,
    ...(baseDocumentId && { baseDocumentId }),
  };
  const submit = (changes = {}, actor, key) =>
    order.write(documents, { expectedVersion: version, ...proof, ...changes }, actor, key);
  return { obligation, evidence, submit, version };
}

async function register(order, kind, { foreign, adjustment } = {}) {
  const { evidence, submit, obligation, version } = await fiscal(order, kind, adjustment);
  const { store, orderId } = order;
  const { evidenceReference } = evidence;
  const isVoucher = kind === 'voucher';
  if (!adjustment) {
    assert.equal(obligation.status, isVoucher ? 'in_review' : 'pending');
    response(await submit(isVoucher ? { externalReference: undefined } : { folio: undefined }), 400);
    if (isVoucher) response(await submit({ kind: 'receipt', folio: '999', externalReference: undefined }), 409);
  }
  if (foreign) {
    response(await submit({}, '4'), 403);
    const issuer = store.issuer;
    store.issuer = null;
    assert.equal(response(await order.read(documents)).items[0].status, 'in_review');
    response(await submit(), 503, 'FISCAL_UNAVAILABLE');
    store.issuer = issuer;
    response(await submit(), 409, 'FISCAL_EVIDENCE_MISMATCH');
    store.evidence.set(evidenceReference, { ...evidence, ...foreign.shop.scope });
    response(await submit(), 409, 'FISCAL_EVIDENCE_MISMATCH');
    store.evidence.set(evidenceReference, { ...evidence, orderId: randomUUID() });
    response(await submit(), 409, 'FISCAL_EVIDENCE_MISMATCH');
    const late = new Date(Date.parse(obligation.dueAt) + 1).toISOString();
    store.evidence.set(evidenceReference, { ...evidence, issuedAt: late, deliveredAt: late });
    response(await submit({ issuedAt: late }), 409, 'FISCAL_EVIDENCE_MISMATCH');
    const { items } = response(await order.read(documents, '4'));
    assert.ok(items.every(item => !item.documentId));
    await grant(order.shop, [...readOnly, 'fiscal:register']);
  }
  store.evidence.set(evidenceReference, evidence);
  if (adjustment) response(await submit({ refundId: randomUUID() }), 409, 'FISCAL_EVIDENCE_MISMATCH');
  const key = randomUUID();
  const write = () => submit({}, foreign ? '4' : undefined, key);
  // Lose the response and the evidence provider. A committed receipt survives both.
  const first = response(await write(), 201);
  store.evidence.delete(evidenceReference);
  assert.deepEqual(response(await write(), 201), first);
  store.evidence.set(evidenceReference, evidence);
  assert.equal(first.status, 'documented');
  assert.equal(first.obligationId, obligation.obligationId);
  response(await submit(), 409, 'FISCAL_DOCUMENT_CONFLICT');
  const result = response(await order.read(documents));
  assert.equal(result.version, version);
  assert.equal(result.orderId, orderId);
  const matches = result.items.filter(item => item.documentId === first.documentId);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].status, 'documented');
  assert.equal(matches[0].source, 'manual');
  assert.equal(matches[0].quality, 'verified_lab');
  assert.equal(matches[0].deliveredAt, evidence.deliveredAt);
  assert.equal(matches[0].evidenceReference, evidenceReference);
  assert.equal(matches[0].folio, evidence.folio ?? null);
  assert.equal(matches[0].externalReference, evidence.externalReference ?? null);
  return first.documentId;
}

async function suppressed({ worker, mail }, order, kind) {
  const before = mail.sent.length;
  await notice(order, kind, 'queued');
  assert.equal(await worker.runOne(), 'failed');
  assert.equal((await notice(order, kind, 'failed')).reason, 'SUPPRESSED');
  assert.equal(mail.sent.length, before);
}

async function handoff(lab, order, { pickup = false, notify = deliver } = {}) {
  const advance = async (step, current, fields = {}) =>
    response(await order.write('/fulfillment/' + step, { ...fields, expectedVersion: current.version }));
  const start = await advance('start', response(await order.read()));
  if (pickup) {
    const ready = await advance('ready-for-pickup', start);
    const message = await notify(lab, order, 'ready_for_pickup');
    assert.ok(message.subject.includes('Pedido listo para retirar'), 'Expected the pickup notice');
    assert.ok(message.text.includes(pickupInstructions), 'The pickup notice omits the test address');
    assert.ok(/10:00 – \d{4}-\d{2}-\d{2} 17:00 · America\/Santiago/.test(message.text),
      'The pickup notice omits the local pickup window');
    await advance('collect', ready, {
      occurredAt: await instant(lab.source), verification: { kind: 'manual', evidenceReference: 'LAB-205' },
    });
  } else {
    const dispatched = await advance('dispatch', start, { carrier: 'Operador local', trackingCode: 'LAB-102' });
    const message = await notify(lab, order, 'dispatched');
    if (message) assert.ok(message.text.includes('Operador local · LAB-102'));
    await advance('deliver', dispatched, { occurredAt: await instant(lab.source) });
  }
  await notify(lab, order, 'delivered');
}

async function adjust(lab, order, base, kind, notify = deliver) {
  await handoff(lab, order, { notify });
  const adjustment = await refund(order);
  const before = await commerce(lab);
  const message = await notify(lab, order, 'refund_confirmed');
  if (message) assert.ok(message.text.includes('CLP ' + adjustment.amount));
  await register(order, kind, { adjustment: { ...adjustment, base } });
  assert.deepEqual(await commerce(lab), before);
}

await withCommunicationsLab(async lab => {
  const { a, b, source, worker, mail } = lab;
  const milk = await purchase(a, 'leche-1l', 3);
  const before = await commerce(lab);
  await lostResponse(lab, milk);
  const receipt = await register(milk, 'receipt', { foreign: b });
  assert.deepEqual(await commerce(lab), before);
  await adjust(lab, milk, receipt, 'credit_note');

  const cushions = await purchase(b, 'cojin-arena', 3);
  const first = response(await milk.read(notices, '4', { limit: 2 }));
  assert.equal(first.items.length, 2);
  assert.ok(first.nextCursor);
  const next = { limit: 2, cursor: first.nextCursor };
  response(await cushions.read(notices, b.shop.actor, next), 400, 'INVALID_INPUT');
  const second = response(await milk.read(notices, '4', next));
  assert.equal(second.nextCursor, null);
  assert.deepEqual([...first.items, ...second.items].map(item => item.kind),
    ['refund_confirmed', 'delivered', 'dispatched', 'order_confirmed']);
  const captured = await commerce(lab);
  await failure(lab, cushions);
  const voucher = await register(cushions, 'voucher');
  assert.deepEqual(await commerce(lab), captured);
  await adjust(lab, cushions, voucher, 'voucher_reversal', suppressed);
  console.log('Two fiscal models, missing or foreign proof, lost receipt, immutable sale and partial refund documents.');

  const { delivery } = a.shop;
  await publishConfig(a.shop, 'delivery', {
    ...delivery, pickup: { ...delivery.pickup, instructions: pickupInstructions },
  });
  const bread = await purchase(a, 'pan-500g', 1, 'pickup');
  await deliver(lab, bread, 'order_confirmed');
  const duplicate = await fiscal(bread, 'receipt');
  a.evidence.set(duplicate.evidence.evidenceReference, duplicate.evidence);
  response(await duplicate.submit(), 409, 'FISCAL_DOCUMENT_CONFLICT');
  await handoff(lab, bread, { pickup: true });
  const cancelled = await purchase(a, 'leche-1l', 1, 'cancel');
  await interrupted(lab, cancelled, 'cancelled');
  assert.equal(response(await cancelled.read(documents)).items.length, 0);
  const late = await purchase(b, 'bandeja', 1, 'late');
  lab.cart.enabled = false;
  await deliver(lab, late, 'payment_review');
  assert.equal(response(await late.read(documents)).items[0].status, 'in_review');
  assert.equal(await worker.runOne(), null);
  assert.equal(new Set(mail.sent.map(message => message.reference)).size, mail.sent.length);
  const [counts] = await source.query(`SELECT count(*)::int AS documents,
    count(DISTINCT refund_id)::int AS adjustments FROM ecommerce_fiscal_documents`);
  assert.deepEqual(counts, { documents: 4, adjustments: 2 });
  const [final] = await source.query(`SELECT count(*)::int AS notices,
    count(*) FILTER (WHERE status='delivered')::int AS delivered,
    count(*) FILTER (WHERE status='bounced')::int AS bounced,
    count(*) FILTER (WHERE reason='SUPPRESSED')::int AS suppressed,
    count(next_observation_at)::int AS pending FROM ecommerce_notifications`);
  assert.deepEqual(final, { notices: 13, delivered: 9, bounced: 1, suppressed: 3, pending: 0 });
  const jobs = await source.query('SELECT * FROM ecommerce_notification_jobs');
  assert.equal(jobs.length, 16);
  assert.equal(jobs.filter(job => job.resend_reason === reason && job.actor_id).length, 3);
  for (const message of mail.sent) {
    const job = jobs.find(item => item.id === message.reference);
    assert.ok(job.access_expires_at && job.message_digest && job.template);
    assert.equal(job.sender, message.from);
    assert.equal(job.account_id, message.accountId);
    assert.ok(!JSON.stringify(job).includes(message.to) && !JSON.stringify(job).includes(message.text.slice(-64)));
    if (['delivered','bounced'].includes(job.status)) assert.ok(job.observation_digest);
  }
  const audit = await source.query(`SELECT action,changes FROM ecommerce_store_audit
    WHERE action IN ('notification_resend','fiscal_register')`);
  assert.equal(audit.length, 7);
  for (const row of audit) {
    assert.deepEqual(Object.keys(row.changes).sort(), row.action === 'notification_resend'
      ? ['jobId', 'notificationId'] : ['documentId', 'obligationId']);
  }
  console.log('Shipping, pickup, cancellation, late capture, duplicate folio and no second charge or delivery.');
  console.log('Ready-for-pickup notice verified in the simulated mailbox: Calle Sandbox 100, Santiago, 10:00–17:00.');
});
