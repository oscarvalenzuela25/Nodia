// Real Nest and isolated PostgreSQL. All support and evidence references are opaque and synthetic.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { seedActors } from './fixtures/business-ecommerce-cart-store.fixture.mjs';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');
const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { PrivacyPilot } = await import('../dist/ecommerce/privacy/privacy-pilot.js');

const intent = (key = randomUUID()) => ({ 'Idempotency-Key': key });

function check(result, expectedStatus = 200, code) {
  assert.equal(result.status, expectedStatus, result.body.code ?? JSON.stringify(result.body));
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  if (code) assert.equal(result.body.code, code);
  return result.body;
}

async function newShop(source, send, owner, name) {
  const businessId = randomUUID();
  await source.query('INSERT INTO businesses(id,name,owner_id) VALUES ($1,$2,$3)', [businessId,name,owner]);
  const { store } = check(await send('POST','/ecommerce/stores',owner, {
    businessId, displayName: name, defaultLocale: 'es-CL', baseCurrency: 'CLP',
    timeZone: 'America/Santiago', templateKey: 'standard',
  }, intent()), 201);
  const storePath = '/ecommerce/stores/' + store.id;
  const path = storePath + '/privacy-requests';
  return {
    owner, businessId, storeId: store.id, path,
    list: (filters = {}, actor = owner) => send('GET', path + '?' + new URLSearchParams({ businessId, ...filters }), actor),
    detail: (requestId, actor = owner) => send('GET', path + '/' + requestId + '?businessId=' + businessId, actor),
    open: (input, actor = owner, key) => send('POST', path, actor, { businessId, ...input }, intent(key)),
    change: (requestId, change, actor = owner, key) => send(
      'POST', path + '/' + requestId + '/transitions', actor, { businessId, ...change }, intent(key),
    ),
    async grant(capabilities) {
      const revision = check(await send('GET', storePath + '?businessId=' + businessId, owner)).store.version;
      check(await send('PUT', storePath + '/staff/4', owner, { businessId, capabilities, expectedVersion: revision }, intent()));
    },
  };
}

await withBusinessHttpLab({
  database: 'ecommerce_privacy_test', seedAuthority: false, modules: [EcommerceModule],
  migrations: [fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)).replaceAll('\\','/')],
}, async ({ source, startHttp }) => {
  source.migrations = source.migrations.filter(m => Number((m.name ?? m.constructor.name).slice(-13)) <= 1794540000000);
  const migration = 'CreateEcommercePrivacyRequests1794540000000';
  assert.ok(source.migrations.some(m => m.name === migration));
  await source.runMigrations({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  assert.deepEqual(await source.query("SELECT to_regclass('ecommerce_privacy_requests') AS name"), [{ name: null }]);
  await source.runMigrations({ transaction: 'all' });
  await seedActors(source);

  const pilot = { enabled: false };
  const send = await startHttp({ overrides: [[PrivacyPilot, pilot]] });
  const a = await newShop(source, send, '1', 'Privacy A');
  const b = await newShop(source, send, '2', 'Privacy B');
  const input = { kind: 'deletion', subjectReference: randomUUID(), dueAt: new Date(Date.now()+86400000).toISOString() };
  assert.deepEqual(check(await a.list()), { enabled: false, items: [], nextCursor: null });
  check(await a.open(input), 503, 'PRIVACY_LAB_UNAVAILABLE');

  pilot.enabled = true;
  check(await a.list({}, null), 401);
  check(await a.list({}, b.owner), 404);
  await source.query('INSERT INTO business_collaborators(business_id,user_id) VALUES($1,4)', [a.businessId]);
  await a.grant(['store:read']);
  check(await a.list({}, '4'), 403, 'STORE_CAPABILITY_REQUIRED');
  await a.grant(['store:read','privacy:manage']);
  check(await a.open({ ...input, email: 'person@sample.invalid' }, '4'), 400, 'INVALID_INPUT');
  check(await a.open({ ...input, subjectReference: 'person@sample.invalid' }, '4'), 400, 'INVALID_INPUT');

  const key = randomUUID();
  const opened = await Promise.all([a.open(input,'4',key), a.open(input,'4',key)]);
  const receipt = check(opened[0], 201);
  assert.deepEqual(check(opened[1], 201), receipt);
  const { requestId, version } = receipt;
  assert.equal(receipt.state, 'received');
  check(await a.open(input,'4'), 409, 'PRIVACY_REFERENCE_EXISTS');
  check(await a.open({ ...input, kind: 'correction' },'4',key), 409, 'IDEMPOTENCY_KEY_REUSED');
  check(await b.detail(requestId), 404, 'PRIVACY_REQUEST_NOT_FOUND');
  check(await b.open(input), 201);
  check(await a.open({ ...input, kind: 'restriction', subjectReference: randomUUID() }), 201);

  const page = check(await a.list({ limit:1 }, '4'));
  assert.equal(page.items.length, 1);
  assert.ok(page.items.every(item => !Object.hasOwn(item,'subjectReference')));
  assert.ok(page.nextCursor);
  check(await b.list({ limit:1, cursor:page.nextCursor }), 400, 'INVALID_INPUT');
  check(await a.list({ limit:1, state:'verified', cursor:page.nextCursor }, '4'), 400, 'INVALID_INPUT');
  assert.equal(check(await a.list({ limit:1, cursor:page.nextCursor }, '4')).items[0].requestId, requestId);
  const verify = { expectedVersion:version, action:'verify', reason:'identity_attested', evidenceReference:randomUUID() };
  check(await b.change(requestId, verify), 404, 'PRIVACY_REQUEST_NOT_FOUND');
  check(await a.change(requestId, { ...verify, action:'review', reason:'scope_review' }, '4'), 409, 'PRIVACY_TRANSITION_BLOCKED');
  check(await a.change(requestId, verify, '4'), 400, 'INVALID_INPUT');
  const proof = { ...verify, method:'confirmed_channel' };
  const [confirmed, stale] = await Promise.all([a.change(requestId,proof,'4'), a.change(requestId,proof,'4')]);
  assert.deepEqual([confirmed.status,stale.status].sort(), [200,409]);
  const checked = check(confirmed.status === 200 ? confirmed : stale);
  assert.equal(checked.state, 'verified');
  const afterVerify = check(await a.detail(requestId,'4'));
  assert.equal(afterVerify.subjectReference, input.subjectReference);
  assert.equal(afterVerify.history[1].method, 'confirmed_channel');
  assert.equal(afterVerify.responsibleId, '4');
  assert.equal(afterVerify.artifact, null);

  const reviewKey = randomUUID();
  const review = { expectedVersion:checked.version, action:'review', reason:'scope_review', evidenceReference:randomUUID() };
  const reviewed = check(await a.change(requestId,review,'4',reviewKey));
  await a.grant(['store:read']);
  check(await a.change(requestId,review,'4',reviewKey), 403, 'STORE_CAPABILITY_REQUIRED');
  const decided = check(await a.change(requestId, { expectedVersion:reviewed.version, action:'decide',
    decision:'proceed', reason:'scope_confirmed', evidenceReference:randomUUID() }));
  assert.equal(decided.state, 'decision_recorded');
  check(await a.change(requestId, { expectedVersion:decided.version, action:'close',
    reason:'decision_communicated', evidenceReference:randomUUID() }), 409, 'PRIVACY_TRANSITION_BLOCKED');

  const current = check(await a.detail(requestId));
  assert.equal(current.nextAction, null);
  assert.equal(current.decision, 'proceed');
  assert.deepEqual(current.history.map(event => event.action), ['register','verify','review','decide']);
  assert.equal(current.artifact, null);
  const { items: closedCandidates } = check(await a.list({ kind: 'restriction', state: 'received' }));
  assert.equal(closedCandidates.length, 1);
  const closeId = closedCandidates[0].requestId;
  let next = check(await a.change(closeId, proof));
  next = check(await a.change(closeId, { ...review, expectedVersion: next.version }));
  next = check(await a.change(closeId, { expectedVersion: next.version, action: 'decide',
    decision: 'retain', reason: 'retention_basis', evidenceReference: randomUUID() }));
  next = check(await a.change(closeId, { expectedVersion: next.version, action: 'close',
    reason: 'decision_communicated', evidenceReference: randomUUID() }));
  assert.equal(next.state, 'closed');

  const [audit] = await source.query(`
    SELECT count(*)::int AS entries, bool_and(NOT changes::text LIKE '%' || $2::text || '%') AS masked
    FROM ecommerce_store_audit WHERE resource_type='privacy_request' AND resource_id=$1`, [requestId,input.subjectReference]);
  assert.deepEqual(audit, { entries: 4, masked: true });
  await assert.rejects(source.query('DELETE FROM ecommerce_privacy_request_events WHERE request_id=$1', [requestId]));
  await assert.rejects(source.undoLastMigration({ transaction: 'all' }), /privacy_rollback_would_lose_evidence/);
  console.log('Lab gate, proof, immutable history and scoped filtering. Duplicate, stale and revoked intents controlled.');
});
