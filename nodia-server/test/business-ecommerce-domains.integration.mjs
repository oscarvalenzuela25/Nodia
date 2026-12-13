// Compiled Nest and disposable PostgreSQL. DNS and TLS observations are controlled fixtures.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

process.env.DOTENV_CONFIG_PATH = process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
process.env.NODIA_STOREFRONT_DOMAIN_CHALLENGE_KEY = randomBytes(32).toString('hex');
const rendererKey = randomBytes(32).toString('hex');
process.env.NODIA_STOREFRONT_INTERNAL_TOKEN = rendererKey;

const { EcommerceModule } = await import('../dist/ecommerce/ecommerce.module.js');
const { EcommerceDomainsService } = await import('../dist/ecommerce/domains/ecommerce-domains.service.js');
const { EcommerceDomainVerifier } = await import('../dist/ecommerce/domains/ecommerce-domain-verifier.service.js');
const { domainChallengeDigest } = await import('../dist/ecommerce/domains/ecommerce-domain-challenge.js');
const { CreateEcommerceStores1794260000000 } = await import('../dist/migrations/1794260000000-CreateEcommerceStores.js');
const { CreateEcommerceDraftAndCategories1794270000000 } =
  await import('../dist/migrations/1794270000000-CreateEcommerceDraftAndCategories.js');
const { CreateEcommerceStorefrontBootstrap1794290000000 } =
  await import('../dist/migrations/1794290000000-CreateEcommerceStorefrontBootstrap.js');
const { AddEcommerceStoreAdministration1794300000000 } =
  await import('../dist/migrations/1794300000000-AddEcommerceStoreAdministration.js');
const { AddEcommerceDomainVerification1794310000000 } =
  await import('../dist/migrations/1794310000000-AddEcommerceDomainVerification.js');
const { AllowManagedEcommercePagesDomains1794370000000 } =
  await import('../dist/migrations/1794370000000-AllowManagedEcommercePagesDomains.js');
const { businessAccessTestSession } = await import('./fixtures/business-access.fixture.mjs');
const { withBusinessHttpLab } = await import('./fixtures/business-cash-http.fixture.mjs');

const naranjo = { id: randomUUID(), name: 'Almacén Naranjo', actor: '1' };
const bruma = { id: randomUUID(), name: 'Casa Bruma', actor: '2' };
const hostA = 'a.ecommerce.test';
const hostB = 'b.ecommerce.test';
const aliasA = 'alias.ecommerce.test';

function expectResponse(response, status, code) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  if (code) assert.equal(response.body.code, code);
  return response.body;
}

function keyed(key = randomUUID()) {
  return { 'Idempotency-Key': key };
}

async function eventually(read) {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const found = await read();
    if (found) return found;
    await delay(125);
  }
  assert.fail('The domain verification worker did not reach the expected state');
}

await withBusinessHttpLab({
  database: 'ecommerce_domains_test',
  marker: 'nodia_ecommerce_domains_test_disposable',
  business: naranjo.id,
  otherBusiness: bruma.id,
  modules: [EcommerceModule],
  migrations: [
    CreateEcommerceStores1794260000000,
    CreateEcommerceDraftAndCategories1794270000000,
    CreateEcommerceStorefrontBootstrap1794290000000,
    AddEcommerceStoreAdministration1794300000000,
    AddEcommerceDomainVerification1794310000000,
    AllowManagedEcommercePagesDomains1794370000000,
  ],
}, async ({ source, startHttp }) => {
  // This is the same scoped identity constraint installed by the Business baseline.
  await source.query('CREATE UNIQUE INDEX IF NOT EXISTS uq_business_collaborator_user ON business_collaborators (business_id, user_id)');
  assert.equal((await source.runMigrations()).length, 6);
  await source.undoLastMigration();
  await source.undoLastMigration();
  const [legacyStore] = await source.query(
    'INSERT INTO ecommerce_stores (business_id, display_name) VALUES ($1, $2) RETURNING id', [bruma.id, bruma.name],
  );
  const [legacyDomain] = await source.query(
    "INSERT INTO ecommerce_store_domains (business_id, store_id, hostname, state) VALUES ($1, $2, 'legacy-bruma.ecommerce.test', 'active') RETURNING id",
    [bruma.id, legacyStore.id],
  );
  assert.equal((await source.runMigrations()).length, 2);
  assert.deepEqual(await source.query(
    'SELECT id, state, version, verified_at FROM ecommerce_store_domains WHERE id = $1', [legacyDomain.id],
  ), [{ id: legacyDomain.id, state: 'active', version: '1', verified_at: null }]);

  const dns = new Map();
  const tls = new Map();
  const pendingHost = 'cancelled.ecommerce.test';
  let held = false;
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  const verifier = {
    hasTlsIngress: () => true,
    checkDns: async (hostname, digest) => {
      if (hostname === pendingHost) {
        held = true;
        await Promise.race([blocked, delay(8_000, undefined, { ref: false })]);
      }
      const value = dns.get(hostname);
      return value && domainChallengeDigest(value) === digest ? null : 'DNS_CHALLENGE_NOT_FOUND';
    },
    checkTls: async hostname => tls.get(hostname) ?? null,
  };
  let domains;
  const send = await startHttp({
    overrides: [[EcommerceDomainVerifier, verifier]],
    configureApp: app => { domains = app.get(EcommerceDomainsService); },
  });
  const setup = async shop => expectResponse(await send('POST', '/ecommerce/stores', shop.actor, {
    businessId: shop.id, displayName: shop.name, defaultLocale: 'es-CL', baseCurrency: 'CLP',
    timeZone: 'America/Santiago', templateKey: 'standard',
  }, keyed()), 201).store;
  const storeA = await setup(naranjo);
  const storeB = await setup(bruma);
  const endpoint = store => '/ecommerce/stores/' + store.id + '/domains';
  const register = (shop, store, hostname, key) => send('POST', endpoint(store), shop.actor, {
    businessId: shop.id, hostname,
  }, keyed(key));
  const list = async (shop, store) => expectResponse(await send(
    'GET', endpoint(store) + '?businessId=' + shop.id, shop.actor,
  ), 200).items;
  const domain = async (shop, store, id) => (await list(shop, store)).find(item => item.id === id);
  const command = (shop, store, item, action, extra = {}, key) => send(
    'POST', endpoint(store) + '/' + item.id + '/' + action, shop.actor,
    { businessId: shop.id, expectedVersion: item.version, ...extra }, keyed(key),
  );
  const settled = (shop, store, item, condition) => eventually(async () => {
    const observed = await domain(shop, store, item.id);
    return !observed.verificationPending && condition(observed) && observed;
  });
  const supplyDns = async (shop, store, item) => {
    const current = await domain(shop, store, item.id);
    assert.equal(current.challenge.type, 'TXT');
    assert.equal(current.challenge.name, '_nodia-storefront.' + current.hostname);
    assert.match(current.challenge.value, /^nodia-ecommerce=[a-f0-9]{64}$/);
    dns.set(current.hostname, current.challenge.value);
    return current;
  };

  try {
    const registerKey = randomUUID();
    const a = expectResponse(await register(naranjo, storeA, 'A.ECOMMERCE.TEST.', registerKey), 201).domain;
    assert.equal(a.hostname, hostA);
    assert.equal(a.state, 'pending_verification');
    assert.equal(a.challenge, null);
    assert.deepEqual(expectResponse(await register(naranjo, storeA, hostA, registerKey), 201).domain, a);
    expectResponse(await register(naranjo, storeA, hostB, registerKey), 409, 'IDEMPOTENCY_KEY_REUSED');
    expectResponse(await register(bruma, storeB, hostA), 409, 'DOMAIN_IN_USE');
    expectResponse(await register(naranjo, storeA, 'https://' + hostA), 400, 'INVALID_DOMAIN');
    expectResponse(await send('GET', endpoint(storeA) + '?businessId=' + naranjo.id, bruma.actor), 404);
    expectResponse(await send('GET', endpoint(storeA) + '?businessId=' + bruma.id, bruma.actor), 404);
    expectResponse(await send('GET', endpoint(storeA) + '?businessId=' + naranjo.id, null), 401);
    expectResponse(await command(naranjo, storeA, a, 'canonical'), 409, 'DOMAIN_NOT_ACTIVE');

    const collisions = await Promise.all([
      register(naranjo, storeA, 'same.ecommerce.test'), register(bruma, storeB, 'same.ecommerce.test'),
    ]);
    assert.deepEqual(collisions.map(response => response.status).sort(), [201, 409]);

    const initial = await supplyDns(naranjo, storeA, a);
    const [stored] = await source.query('SELECT challenge_digest, version FROM ecommerce_store_domains WHERE id = $1', [a.id]);
    assert.equal(stored.challenge_digest, domainChallengeDigest(initial.challenge.value));
    const [receipt] = await source.query(
      "SELECT result FROM ecommerce_admin_receipts WHERE request_key = $1 AND operation = 'register_domain'", [registerKey],
    );
    assert.equal(JSON.stringify(receipt.result).includes(initial.challenge.value), false);

    await source.query("UPDATE ecommerce_store_domains SET challenge_expires_at = clock_timestamp() - interval '1 second' WHERE id = $1", [a.id]);
    expectResponse(await command(naranjo, storeA, a, 'verify'), 409, 'DOMAIN_CHALLENGE_EXPIRED');
    const renewed = expectResponse(await command(naranjo, storeA, a, 'renew'), 200).domain;
    expectResponse(await command(naranjo, storeA, a, 'verify'), 409, 'VERSION_CONFLICT');

    const queuedKey = randomUUID();
    const queued = expectResponse(await command(naranjo, storeA, renewed, 'verify', {}, queuedKey), 202);
    assert.equal(queued.domain.verificationPending, true);
    const rejectedOldProof = await settled(naranjo, storeA, a, item => item.lastErrorCode === 'DNS_CHALLENGE_NOT_FOUND');
    assert.equal(rejectedOldProof.state, 'pending_verification');
    assert.notEqual(rejectedOldProof.challenge.value, initial.challenge.value);
    assert.deepEqual(expectResponse(await command(naranjo, storeA, renewed, 'verify', {}, queuedKey), 202), queued);

    const readyA = await supplyDns(naranjo, storeA, a);
    tls.set(hostA, 'TLS_ENDPOINT_MISMATCH');
    expectResponse(await command(naranjo, storeA, readyA, 'verify'), 202);
    const pendingTls = await settled(naranjo, storeA, a, item => item.state === 'pending_tls');
    assert.equal(pendingTls.lastErrorCode, 'TLS_ENDPOINT_MISMATCH');
    assert.ok(pendingTls.verifiedAt);
    assert.equal(pendingTls.tlsCheckedAt, null);

    tls.delete(hostA);
    expectResponse(await command(naranjo, storeA, pendingTls, 'verify'), 202);
    const activeA = await settled(naranjo, storeA, a, item => item.state === 'active');
    assert.ok(activeA.tlsCheckedAt);
    assert.equal(activeA.challenge, null);
    const canonicalA = expectResponse(await command(naranjo, storeA, activeA, 'canonical'), 200).domain;
    assert.equal(canonicalA.isCanonical, true);

    expectResponse(await send('POST', '/ecommerce/stores/' + storeA.id + '/transitions', naranjo.actor, {
      businessId: naranjo.id, expectedVersion: storeA.version, action: 'activate',
    }, keyed()), 200);

    const b = expectResponse(await register(bruma, storeB, hostB), 201).domain;
    const alias = expectResponse(await register(naranjo, storeA, aliasA), 201).domain;
    await supplyDns(bruma, storeB, b);
    await supplyDns(naranjo, storeA, alias);
    expectResponse(await command(bruma, storeB, b, 'verify'), 202);
    expectResponse(await command(naranjo, storeA, alias, 'verify'), 202);
    const activeB = await settled(bruma, storeB, b, item => item.state === 'active');
    const activeAlias = await settled(naranjo, storeA, alias, item => item.state === 'active');
    const canonicalB = expectResponse(await command(bruma, storeB, activeB, 'canonical'), 200).domain;
    assert.equal(canonicalB.isCanonical, true);

    const canonicalRace = await Promise.all([
      command(naranjo, storeA, activeAlias, 'canonical'),
      command(naranjo, storeA, activeAlias, 'canonical'),
    ]);
    assert.deepEqual(canonicalRace.map(response => response.status).sort(), [200, 409]);
    const switched = expectResponse(canonicalRace.find(response => response.status === 200), 200).domain;
    expectResponse(canonicalRace.find(response => response.status === 409), 409, 'VERSION_CONFLICT');
    assert.equal(switched.isCanonical, true);
    assert.equal((await list(naranjo, storeA)).filter(item => item.isCanonical).length, 1);
    expectResponse(await command(naranjo, storeA, canonicalA, 'canonical'), 409, 'VERSION_CONFLICT');
    const revokedAlias = expectResponse(await command(naranjo, storeA, switched, 'revoke', { reason: 'Migration complete' }), 200).domain;
    assert.equal(revokedAlias.state, 'revoked');
    const reassigned = await domain(naranjo, storeA, a.id);
    assert.equal(reassigned.isCanonical, true);
    expectResponse(await command(naranjo, storeA, reassigned, 'revoke', { reason: 'Store domain retired' }), 200);
    const pausing = expectResponse(await send('GET', '/ecommerce/stores/' + storeA.id + '?businessId=' + naranjo.id), 200);
    assert.equal(pausing.store.state, 'paused');
    assert.equal((await domain(bruma, storeB, b.id)).isCanonical, true);

    const inFlight = expectResponse(await register(naranjo, storeA, pendingHost), 201).domain;
    await supplyDns(naranjo, storeA, inFlight);
    const pending = expectResponse(await command(naranjo, storeA, inFlight, 'verify'), 202).domain;
    await eventually(() => held);
    const cancelled = expectResponse(await command(naranjo, storeA, pending, 'revoke', { reason: 'Verification cancelled' }), 200).domain;
    assert.equal(cancelled.state, 'revoked');
    release();

    // Completing another job establishes that the earlier, cancelled observation already returned.
    const replacement = expectResponse(await register(naranjo, storeA, pendingHost), 201).domain;
    assert.notEqual(replacement.id, cancelled.id);
    await supplyDns(naranjo, storeA, replacement);
    expectResponse(await command(naranjo, storeA, replacement, 'verify'), 202);
    await settled(naranjo, storeA, replacement, item => item.state === 'active');
    const finalCancelled = await domain(naranjo, storeA, inFlight.id);
    assert.equal(finalCancelled.state, 'revoked');
    assert.equal(finalCancelled.verifiedAt, null);
    assert.equal(finalCancelled.verificationPending, false);

    const interrupted = expectResponse(await register(naranjo, storeA, 'resume.ecommerce.test'), 201).domain;
    await supplyDns(naranjo, storeA, interrupted);
    // Simulate a persisted job from a process that stopped while holding a lease.
    await source.query(`
      UPDATE ecommerce_store_domains
      SET verification_queued_at = clock_timestamp() - interval '31 seconds',
        verification_lease_id = $2, verification_lease_until = clock_timestamp() - interval '1 second',
        version = version + 1
      WHERE id = $1
    `, [interrupted.id, randomUUID()]);
    const resumed = await settled(naranjo, storeA, interrupted, item => item.state === 'active');
    assert.ok(resumed.tlsCheckedAt);

    const events = await source.query(
      'SELECT reason, hosts FROM ecommerce_routing_events WHERE business_id = $1 ORDER BY occurred_at', [naranjo.id],
    );
    assert.ok(events.some(event => event.reason === 'domain_activated' && event.hosts.includes(aliasA)));
    assert.ok(events.some(event => event.reason === 'canonical_changed' && event.hosts.includes(hostA) && event.hosts.includes(aliasA)));
    assert.ok(events.some(event => event.reason === 'domain_revoked' && event.hosts.includes(hostA)));
    assert.ok(events.every(event => !event.hosts.includes(hostB)));
    const audit = await source.query(
      "SELECT actor_id, changes FROM ecommerce_store_audit WHERE action = 'finish_domain_verification' AND resource_id = $1",
      [a.id],
    );
    assert.ok(audit.length > 0 && audit.every(event => event.actor_id === null));
    assert.equal(JSON.stringify(audit).includes(initial.challenge.value), false);
    await source.undoLastMigration();
    await assert.rejects(source.undoLastMigration(), /ecommerce:domain_verification_rollback_would_lose_data/);
    assert.equal((await source.runMigrations()).length, 1);

    const pilotHost = 'nodia-ecommerce-pilot.pages.dev';
    const customHost = 'ecommerce.nodia-tools.cv';
    const credentials = { accountId: 'a'.repeat(32), apiToken: 'test-only/pages-token', projectId: randomUUID() };
    const managed = { businessId: naranjo.id, storeId: storeA.id, requestKey: randomUUID() };
    const custom = { ...managed, hostname: customHost, requestKey: randomUUID() };
    const operator = { userId: '3', sessionId: businessAccessTestSession('3') };
    const assertBindError = (action, code) => assert.rejects(action, error => error.getResponse().code === code);
    const realFetch = globalThis.fetch;
    const projectUrl = 'https://api.cloudflare.com/client/v4/accounts/' + credentials.accountId + '/pages/projects/nodia-ecommerce-pilot';
    let projectHost = 'foreign.pages.dev';
    let pilotHealthy = false;
    let customHealthy = false;
    let association = { name: 'foreign.nodia-tools.cv', status: 'active' };
    globalThis.fetch = async (url, options) => {
      if (url === projectUrl) {
        assert.equal(new Headers(options.headers).get('authorization'), 'Bearer ' + credentials.apiToken);
        assert.equal(options.redirect, 'error');
        return Response.json({ success: true, errors: [], result: {
          id: credentials.projectId, name: 'nodia-ecommerce-pilot', subdomain: projectHost,
          production_branch: 'piloto', source: null,
        } });
      }
      if (url === projectUrl + '/domains/' + customHost) {
        assert.equal(new Headers(options.headers).get('authorization'), 'Bearer ' + credentials.apiToken);
        assert.equal(options.redirect, 'error');
        return Response.json({ success: true, errors: [], result: association });
      }
      const pilotUrl = 'https://' + pilotHost + '/';
      if (url === pilotUrl || url === 'https://' + customHost + '/') {
        assert.equal(options.method, 'HEAD');
        assert.equal(options.redirect, 'error');
        assert.equal(new Headers(options.headers).has('authorization'), false);
        const healthy = url === pilotUrl ? pilotHealthy : customHealthy;
        return new Response(null, { status: healthy ? 200 : 503 });
      }
      return realFetch(url, options);
    };
    try {
      expectResponse(await register(bruma, storeB, pilotHost), 409, 'DOMAIN_NOT_VERIFIABLE');
      expectResponse(await register(bruma, storeB, customHost), 409, 'DOMAIN_NOT_VERIFIABLE');
      await assertBindError(domains.bindManagedPagesDomain(
        operator, { ...custom, hostname: 'foreign.nodia-tools.cv' }, credentials,
      ), 'INVALID_DOMAIN');
      await assertBindError(
        domains.bindManagedPagesDomain(operator, managed, credentials), 'MANAGED_PAGES_PROJECT_MISMATCH',
      );
      projectHost = pilotHost;
      await assertBindError(
        domains.bindManagedPagesDomain(operator, custom, credentials), 'MANAGED_PAGES_DOMAIN_MISMATCH',
      );
      association = { name: customHost, status: 'pending' };
      await assertBindError(
        domains.bindManagedPagesDomain(operator, custom, credentials), 'MANAGED_PAGES_DOMAIN_MISMATCH',
      );
      association.status = 'active';
      await assertBindError(
        domains.bindManagedPagesDomain(operator, custom, credentials), 'MANAGED_PAGES_HTTPS_UNAVAILABLE',
      );
      assert.equal((await list(naranjo, storeA)).some(item => item.hostname === customHost), false);
      customHealthy = true;
      await assertBindError(
        domains.bindManagedPagesDomain(operator, managed, credentials), 'MANAGED_PAGES_HTTPS_UNAVAILABLE',
      );
      pilotHealthy = true;
      await assertBindError(domains.bindManagedPagesDomain(
        { userId: '1', sessionId: businessAccessTestSession('1') }, managed, credentials,
      ), 'MANAGED_PAGES_OPERATOR_REQUIRED');
      await assert.rejects(domains.bindManagedPagesDomain(
        operator, { ...managed, storeId: storeB.id }, credentials,
      ), { status: 404 });
      assert.equal((await list(naranjo, storeA)).some(item => item.hostname === pilotHost), false);

      const bound = await domains.bindManagedPagesDomain(operator, managed, credentials);
      assert.deepEqual(await domains.bindManagedPagesDomain(operator, managed, credentials), bound);
      assert.equal(bound.domain.state, 'active');
      assert.equal(bound.domain.isCanonical, true);
      assert.equal(bound.domain.challenge, null);
      assert.ok(bound.domain.verifiedAt && bound.domain.tlsCheckedAt);

      const customBound = await domains.bindManagedPagesDomain(operator, custom, credentials);
      assert.deepEqual(await domains.bindManagedPagesDomain(operator, custom, credentials), customBound);
      assert.equal(customBound.domain.hostname, customHost);
      assert.equal(customBound.domain.state, 'active');
      assert.equal(customBound.domain.isCanonical, false);
      await assertBindError(domains.bindManagedPagesDomain(operator, {
        ...custom, businessId: bruma.id, storeId: storeB.id, requestKey: randomUUID(),
      }, credentials), 'DOMAIN_IN_USE');
      await assertBindError(domains.bindManagedPagesDomain(operator, {
        ...managed, businessId: bruma.id, storeId: storeB.id, requestKey: randomUUID(),
      }, credentials), 'DOMAIN_IN_USE');
      assert.equal(expectResponse(await send(
        'GET', '/ecommerce/stores/' + storeA.id + '?businessId=' + naranjo.id, naranjo.actor,
      ), 200).store.state, 'paused');

      await source.query(
        'INSERT INTO ecommerce_storefront_publications (business_id,store_id,revision,projection) VALUES ($1,$2,1,$3)',
        [naranjo.id, storeA.id, {
          displayName: naranjo.name, locale: 'es-CL', currency: 'CLP', timeZone: 'America/Santiago',
          templateKey: 'standard', templateVersion: 1, theme: { background: '#fffdfa', accent: '#995312' },
          content: {
            home: { title: naranjo.name, text: 'Bienvenidos.' }, products: { title: 'Productos', text: '' }, about: null,
          },
        }],
      );
      const bootstrap = host => send('GET', '/ecommerce/storefront/bootstrap', null, undefined, {
        'X-Nodia-Storefront-Key': rendererKey, 'X-Nodia-Storefront-Host': host,
      });
      const storefront = expectResponse(await bootstrap(pilotHost), 200);
      assert.equal(storefront.host, pilotHost);
      assert.equal(storefront.storeId, storeA.id);
      assert.equal(storefront.acceptsNewOrders, false);
      assert.equal(expectResponse(await bootstrap(customHost), 200).canonicalHost, pilotHost);
      expectResponse(await bootstrap('foreign.pages.dev'), 404, 'STORE_NOT_FOUND');
      const [{ actor_id: actorId, changes: proof }] = await source.query(
        "SELECT actor_id, changes FROM ecommerce_store_audit WHERE action='bind_managed_pages_domain' AND resource_id=$1",
        [bound.domain.id],
      );
      assert.equal(actorId, operator.userId);
      assert.equal(proof.projectId, credentials.projectId);
      assert.equal(proof.verificationMethod, 'cloudflare_pages');
      assert.equal(JSON.stringify(proof).includes(credentials.apiToken), false);
      const customCanonical = expectResponse(await command(naranjo, storeA, customBound.domain, 'canonical'), 200).domain;
      const customStorefront = expectResponse(await bootstrap(customHost), 200);
      assert.equal(customStorefront.storeId, storeA.id);
      assert.equal(customStorefront.acceptsNewOrders, false);
      assert.equal(expectResponse(await bootstrap(pilotHost), 200).canonicalHost, customHost);

      const legacyAlias = await domain(naranjo, storeA, bound.domain.id);
      expectResponse(await command(naranjo, storeA, legacyAlias, 'revoke', { reason: 'Managed test complete' }), 200);
      expectResponse(await bootstrap(pilotHost), 404, 'STORE_NOT_FOUND');
      expectResponse(await command(naranjo, storeA, customCanonical, 'revoke', { reason: 'Managed test complete' }), 200);
      expectResponse(await bootstrap(customHost), 404, 'STORE_NOT_FOUND');
      await assert.rejects(source.undoLastMigration(), /ecommerce:managed_pages_rollback_would_lose_proof/);
    } finally {
      globalThis.fetch = realFetch;
    }
  } finally {
    release();
  }
});

console.log('PASS domains HTTP authorization, DNS/TLS decisions, managed Pages binding, lease, canonical, audit and revocation');
