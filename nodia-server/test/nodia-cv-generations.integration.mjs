import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { GenerationWorkerSourceRegistry } from '../dist/ai-generation/worker-source-registry.js';
import { CheckModuleAccessUseCase } from '../dist/authorization/use-case/check-module-access.use-case.js';
import { ApiNodiaAiCredentialsService } from '../dist/nodia-ai-adapter/api-nodia-ai-credentials.service.js';
import { NodiaAiConnectionsService } from '../dist/nodia-ai-conversation/nodia-ai-connections.service.js';
import { ValidateNodiaAiRuntimePolicyUseCase } from '../dist/nodia-ai-runtime/use-case/validate-nodia-ai-runtime-policy.use-case.js';
import { NodiaCvGenerationScope } from '../dist/nodia-cv/nodia-cv-generation-scope.service.js';
import { NodiaCvGenerationStore } from '../dist/nodia-cv/nodia-cv-generation.store.js';
import { NodiaCvGenerationWorker } from '../dist/nodia-cv/nodia-cv-generation.worker.js';
import { NodiaCvPdfVersionsStore } from '../dist/nodia-cv/nodia-cv-pdf-versions.store.js';
import { NodiaCvProfilesService } from '../dist/nodia-cv/nodia-cv-profiles.service.js';
import { NodiaCvSelectionService } from '../dist/nodia-cv/nodia-cv-selection.service.js';
import {
  CV_PROBE_CANDIDATE,
  CV_PROBE_OFFER,
} from '../dist/nodia-cv/policies/nodia-cv-generation.js';
import { prepareCvTailoring } from '../dist/nodia-cv/engine/index.js';
import { NodiaCvPdfRenderer } from '../dist/nodia-cv/pdf/nodia-cv-pdf-renderer.service.js';
import { NodiaCvGenerationsUseCase } from '../dist/nodia-cv/use-case/nodia-cv-generations.use-case.js';
import { NodiaCvLinkedInGenerationsUseCase } from '../dist/nodia-cv/use-case/nodia-cv-linkedin-generations.use-case.js';
import { NodiaCvPdfVersionsUseCase } from '../dist/nodia-cv/use-case/nodia-cv-pdf-versions.use-case.js';
import { NodiaCvProfilesUseCase } from '../dist/nodia-cv/use-case/nodia-cv-profiles.use-case.js';

// Use real SQL, authority, credential metadata, engine, ledger and worker.
// The provider reply is synthetic and never qualifies a real connection.
const url = new URL(process.env.NODIA_CV_TEST_DATABASE_URL ?? 'invalid:');
assert.ok(
  url.protocol === 'postgresql:' &&
    url.hostname === '127.0.0.1' &&
    /^\/nodia_cv_test_[a-z0-9_]+$/.test(url.pathname) &&
    !url.search &&
    !url.hash,
  'Use an empty disposable loopback PostgreSQL database named nodia_cv_test_*.',
);
const db = new DataSource({
  type: 'postgres',
  url: url.href,
  synchronize: false,
  entities: [fileURLToPath(new URL('../dist/**/*.entity.js', import.meta.url))],
  migrations: [
    fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)),
  ],
});
const hash = (text) => createHash('sha256').update(text).digest('hex');
const enginePolicy = new ValidateNodiaAiRuntimePolicyUseCase().execute(
  JSON.parse(
    await readFile(
      new URL(
        '../dist/nodia-ai-runtime/config/runtime-policy.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ),
);
const credentials = new ApiNodiaAiCredentialsService(db);
const access = new CheckModuleAccessUseCase(db);
const profiles = new NodiaCvProfilesService();
const store = new NodiaCvGenerationStore();
const people = new NodiaCvProfilesUseCase(db, access, profiles, store);
const scope = new NodiaCvGenerationScope(db, access);
const selections = new NodiaCvSelectionService(
  credentials,
  new NodiaAiConnectionsService(db),
  enginePolicy,
);
const okStatus = (status, pattern) => ({ status, message: pattern });
const model = 'cv-test-model';
const workReference = {
  full_name: 'Rita Referente QA',
  relationship: 'Laboratorio privado de QA',
  phone: '+1 202-555-0111',
  include_in_general_cv: true,
};
const profileInput = {
  profile_name: 'Synthetic CV',
  full_name: CV_PROBE_CANDIDATE,
  main_stack: ['TypeScript'],
  contact: { email: 'private-qa@example.invalid' },
  work_references: [workReference],
  experiences: [
    {
      company: 'Synthetic Studio',
      position: 'Developer',
      technologies: ['TypeScript'],
    },
  ],
};

async function user(id, admin = false) {
  const sessionId = randomUUID();
  await db.query("INSERT INTO users(id,email,name) VALUES($1,$2,'Synthetic')", [
    id,
    `cv-${id}@example.invalid`,
  ]);
  await db.query(
    "INSERT INTO auth_sessions(public_id,user_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",
    [sessionId, id, hash(sessionId)],
  );
  if (admin)
    await db.query(
      "INSERT INTO user_roles(user_id,role_id,is_active) SELECT $1,id,true FROM roles WHERE key='super_admin'",
      [id],
    );
  return { userId: id, sessionId };
}

try {
  await db.initialize();
  const [empty] = await db.query(
    "SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='public'",
  );
  assert.equal(empty.count, 0, 'The disposable database must begin empty.');
  await db.runMigrations({ transaction: 'all' });
  const admin = await user('9007199254740931', true);
  const owner = await user('9007199254740932');
  const outsider = await user('9007199254740933');
  const [group] = await db.query(
    "INSERT INTO module_groups(key,sort_order) VALUES('cv_test',99) RETURNING id",
  );
  const [module] = await db.query(
    "INSERT INTO modules(module_group_id,key,link,sort_order) VALUES($1,'cv_test','/nodia-cv',0) RETURNING id",
    [group.id],
  );
  for (const actor of [owner, outsider])
    await db.query(
      'INSERT INTO user_modules(user_id,module_id,is_active) VALUES ($1,$2,true)',
      [actor.userId, module.id],
    );
  await db.query(
    "UPDATE ai_provider_catalog SET can_use_api_key=true,is_active=true WHERE key='openai'",
  );
  const [catalog] = await db.query(
    "SELECT id FROM ai_provider_catalog WHERE key='openai'",
  );
  assert.ok(catalog?.id);
  const [provider] = await db.query(
    "INSERT INTO ai_providers(catalog_id,fields,name,use_api_key,is_active) VALUES($1,$2::jsonb,'Synthetic',true,true) RETURNING id::text",
    [
      catalog.id,
      JSON.stringify({ api_key: { available_models: [{ id: model }] } }),
    ],
  );
  await db.query(
    "INSERT INTO ai_api_keys(provider_id,label,secret_ciphertext,secret_fingerprint,display_hint,is_active,is_selected) VALUES($1,'Synthetic','fixture-no-secret',repeat('a',64),'****',true,true)",
    [provider.id],
  );
  const selection = {
    connection_id: provider.id,
    mode: 'api_key',
    model_id: model,
    effort_id: null,
  };
  const adminProfile = await people.create(admin, {
    request_key: randomUUID(),
    profile: profileInput,
  });
  const ownerProfile = await people.create(owner, {
    request_key: randomUUID(),
    profile: { ...profileInput, full_name: 'Persona Sintética' },
  });
  const facts = prepareCvTailoring({
    profile: adminProfile,
    offer: CV_PROBE_OFFER,
    locale: 'en',
  }).evidence;
  const typeScript = facts.find((fact) => fact.text === 'TypeScript')?.id;
  assert.ok(typeScript);
  const developer = facts.find((fact) => fact.text === 'Developer')?.id;
  assert.ok(developer);
  const valid = {
    requirements: [
      {
        quote: 'TypeScript',
        kind: 'required',
        relation: 'direct',
        evidenceIds: [typeScript],
      },
      {
        quote: 'Kubernetes',
        kind: 'preferred',
        relation: 'absent',
        evidenceIds: [],
      },
    ],
    selectedEvidenceIds: [typeScript],
  };
  let calls = 0;
  let behavior = 'valid';
  let duringExchange;
  const api = {
    measure(prompt) {
      return { utf8Bytes: Buffer.byteLength(prompt), maximumUtf8Bytes: 65536 };
    },
    async execute(context) {
      assert.ok(!context.prompt.includes('private-qa@example.invalid'));
      for (const sensitive of [workReference.full_name, workReference.relationship, workReference.phone])
        assert.ok(!context.prompt.includes(sensitive));
      await context.beforeExchange();
      calls++;
      await context.checkLease();
      await duringExchange?.();
      if (behavior === 'lost') throw new Error('simulated response loss');
      if (context.systemPrompt && behavior === 'translate') {
        assert.deepEqual(context.selection, selection);
        assert.ok(!context.prompt.includes('https://example.invalid/portfolio'));
        const request = JSON.parse(context.prompt);
        const translation = request.output_language === 'en'
          ? { headline: 'Engineer', link_label: 'Portfolio' }
          : { about: 'Desarrollo plataformas.' };
        assert.deepEqual(Object.keys(request.source), Object.keys(translation));
        const text = JSON.stringify({ language: request.output_language, translation });
        return { text, responseHash: hash(text), localClosed: true, remoteOutcome: 'completed' };
      }
      const result =
        behavior === 'bad'
          ? { ...valid, selectedEvidenceIds: ['foreign-fact'] }
          : context.prompt.includes('cv-edit/1')
            ? { requirements: [], selectedEvidenceIds: [typeScript, developer] }
            : valid;
      const text = JSON.stringify(result);
      return {
        text,
        responseHash: hash(text),
        localClosed: true,
        remoteOutcome: 'completed',
      };
    },
  };
  const command = new NodiaCvGenerationsUseCase(
    scope,
    store,
    profiles,
    selections,
    api,
    enginePolicy,
  );
  const registry = new GenerationWorkerSourceRegistry();
  new NodiaCvGenerationWorker(
    scope,
    store,
    profiles,
    selections,
    api,
    registry,
    enginePolicy,
  ).onModuleInit();
  const run = () =>
    registry.execute(randomUUID(), new AbortController().signal);
  const input = (profile) => ({
    request_key: randomUUID(),
    profile_id: profile.id,
    profile_revision: profile.revision,
    language: 'en',
    offer_text: CV_PROBE_OFFER,
    selection,
  });

  const initialEligibility = await command.eligibility(owner, selection);
  assert.equal(initialEligibility.eligible, true);
  assert.equal(initialEligibility.qualified, false);
  assert.equal(initialEligibility.reason_code, 'available');
  assert.equal(
    (await command.eligibility(owner, { ...selection, mode: 'agentic' }))
      .reason_code,
    'agentic_transport_unavailable',
  );
  await assert.rejects(
    command.startProbe(owner, input(ownerProfile)),
    okStatus(403, /generation_probe_forbidden/),
  );
  const agenticRequest = input(ownerProfile);
  await assert.rejects(
    command.start(owner, {
      ...agenticRequest,
      selection: { ...selection, mode: 'agentic' },
    }),
    okStatus(503, /agentic_transport_unavailable/),
  );
  await assert.rejects(
    command.statusByRequest(owner, agenticRequest.request_key),
    okStatus(404, /generation_not_found/),
  );
  assert.equal(calls, 0);
  const request = input(ownerProfile);
  const [first, replayed] = await Promise.all([
    command.start(owner, request),
    command.start(owner, request),
  ]);
  assert.equal(first.id, replayed.id);
  await assert.rejects(
    command.start(owner, { ...request, offer_text: 'different' }),
    okStatus(409, /request_key_conflict/),
  );
  await assert.rejects(
    command.status(outsider, first.id),
    okStatus(404, /generation_not_found/),
  );
  assert.equal('recovery' in first, false);
  assert.equal('recovery' in replayed, false);
  const { work_references: _references, ...offerProfile } = ownerProfile;
  assert.deepEqual(await command.statusByRequest(owner, request.request_key), {
    ...first,
    recovery: {
      offer_text: request.offer_text,
      profile: JSON.parse(JSON.stringify(offerProfile)),
    },
  });
  const competed = await Promise.all([run(), run()]);
  assert.equal(competed.filter(Boolean).length, 1);
  assert.equal(calls, 1);
  const ready = await command.status(owner, first.id);
  assert.deepEqual(ready.review, {
    revision: 1,
    included_fact_ids: ready.draft.selectedFacts.map(({ id }) => id),
    evidence: [],
    technologies: { included: ['TypeScript'], additions: [] },
  });
  assert.deepEqual(
    ready.draft.requirements.map((r) => r.coverage),
    ['supported', 'gap'],
  );
  const [closed] = await db.query(
    'SELECT owner_kind,started_exchanges,reserved_exchanges,phase,remote_outcome,(acknowledged_at IS NOT NULL) AS ack FROM ai_generation_operations WHERE id=$1',
    [first.id],
  );
  assert.deepEqual(closed, {
    owner_kind: 'cv',
    started_exchanges: 1,
    reserved_exchanges: 1,
    phase: 'closed',
    remote_outcome: 'completed',
    ack: true,
  });
  assert.equal((await command.eligibility(owner, selection)).qualified, false);
  const canary = await command.startProbe(admin, input(adminProfile));
  assert.equal(canary.state, 'queued');
  assert.equal(await run(), true);
  assert.equal(calls, 2);
  assert.equal((await command.status(admin, canary.id)).state, 'ready');
  assert.equal((await command.eligibility(owner, selection)).qualified, true);

  behavior = 'bad';
  const bad = await command.start(owner, input(ownerProfile));
  await run();
  assert.equal(
    (await command.status(owner, bad.id)).error_code,
    'generation_invalid_output',
  );
  behavior = 'lost';
  const lost = await command.start(owner, input(ownerProfile));
  await run();
  const unknown = await command.status(owner, lost.id);
  assert.equal(unknown.state, 'unknown');
  assert.equal(unknown.draft, null);
  await registry.recover();
  assert.equal(await run(), false);
  assert.equal(calls, 4);

  const revoke = await command.start(owner, input(ownerProfile));
  await db.query(
    'UPDATE user_modules SET is_active=false WHERE user_id=$1 AND module_id=$2',
    [owner.userId, module.id],
  );
  await run();
  assert.equal(calls, 4);
  const [denied] = await db.query(
    'SELECT state,error_code FROM nodia_cv_generations WHERE id=$1',
    [revoke.id],
  );
  assert.deepEqual(denied, {
    state: 'failed',
    error_code: 'authority_changed',
  });
  await assert.rejects(command.status(owner, first.id), { status: 403 });
  await db.query(
    'UPDATE user_modules SET is_active=true WHERE user_id=$1 AND module_id=$2',
    [owner.userId, module.id],
  );
  const changed = await command.start(owner, input(ownerProfile));
  await db.query(
    'UPDATE ai_api_keys SET is_selected=false WHERE provider_id=$1',
    [selection.connection_id],
  );
  await run();
  assert.equal(calls, 4);
  const configFailure = await command.status(owner, changed.id);
  assert.equal(configFailure.state, 'failed');
  assert.equal(configFailure.error_code, 'configuration_unavailable');
  await command.updateDraft(owner, first.id, {
    revision: 1,
    included_fact_ids: ready.review.included_fact_ids,
    evidence: [
      {
        requirement_id: 'r2',
        source: 'Reviewed',
        detail: 'Synthetic evidence',
      },
    ],
  });
  assert.equal(calls, 4);
  await db.query(
    'UPDATE ai_api_keys SET is_selected=true WHERE provider_id=$1',
    [selection.connection_id],
  );

  // Editing uses the same owned ledger, while preserving the exact parent and its original data.
  const base = await command.status(owner, first.id);
  const editRequest = {
    request_key: randomUUID(),
    revision: base.review.revision,
    instructions: `Poner competencias primero. Email: private-qa@example.invalid. Referencia: ${workReference.full_name}, ${workReference.phone}.`,
    selection,
  };
  const edit = (options = {}) =>
    command.startEdit(owner, base.id, { ...editRequest, ...options });
  const [child, childReplay] = await Promise.all([edit(), edit()]);
  assert.equal(child.state, 'queued');
  assert.equal(child.id, childReplay.id);
  assert.notEqual(child.id, base.id);
  assert.deepEqual(child.edit, {
    base_generation_id: base.id,
    base_revision: base.review.revision,
  });
  await assert.rejects(
    edit({ instructions: 'Otra instrucción' }),
    okStatus(409, /request_key_conflict/),
  );
  await assert.rejects(
    edit({ request_key: randomUUID() }),
    okStatus(409, /edit_in_progress/),
  );
  await assert.rejects(
    command.startEdit(outsider, base.id, {
      ...editRequest,
      request_key: randomUUID(),
    }),
    okStatus(404, /generation_not_found/),
  );
  const editReadback = await command.statusByRequest(
    owner,
    editRequest.request_key,
  );
  assert.equal(editReadback.recovery.offer_text, request.offer_text);
  assert.deepEqual(
    editReadback.recovery.profile,
    JSON.parse(JSON.stringify(offerProfile)),
  );
  assert.ok(!JSON.stringify(editReadback.edit).includes('instructions'));
  const [privateEdit] = await db.query(
    'SELECT edit_input,expires_at FROM nodia_cv_generations WHERE id=$1',
    [child.id],
  );
  assert.equal(
    privateEdit.edit_input.instructions.includes('private-qa@example.invalid'),
    false,
  );
  assert.ok(!privateEdit.edit_input.instructions.includes(workReference.full_name));
  assert.ok(!privateEdit.edit_input.instructions.includes(workReference.phone));
  assert.equal(privateEdit.expires_at.getTime(), base.expires_at.getTime());
  behavior = 'valid';
  assert.equal(await run(), true);
  const revised = await command.status(owner, child.id);
  assert.equal(revised.state, 'ready');
  assert.equal(calls, 5);
  assert.deepEqual(revised.review.section_order, ['skills', 'experience']);
  assert.deepEqual(revised.review.evidence, base.review.evidence);
  assert.deepEqual(revised.draft.requirements, base.draft.requirements);
  assert.deepEqual(await command.status(owner, base.id), base);
  const manual = await command.updateDraft(owner, child.id, {
    revision: revised.review.revision,
    included_fact_ids: revised.review.included_fact_ids,
    evidence: revised.review.evidence,
  });
  assert.deepEqual(manual.review.section_order, revised.review.section_order);

  const unknownEditRequest = {
    request_key: randomUUID(),
    instructions: 'Revisar orden',
  };
  const unknownEdit = await edit(unknownEditRequest);
  behavior = 'lost';
  await run();
  assert.equal((await command.status(owner, unknownEdit.id)).state, 'unknown');
  assert.equal((await edit(unknownEditRequest)).id, unknownEdit.id);
  await assert.rejects(
    edit({ ...unknownEditRequest, request_key: randomUUID() }),
    okStatus(409, /edit_in_progress/),
  );
  await registry.recover();
  assert.equal(await run(), false);
  assert.equal(calls, 6);

  const staleEdit = await edit({
    request_key: randomUUID(),
    instructions: 'Acortar el CV',
  });
  behavior = 'valid';
  duringExchange = async () => {
    await command.updateDraft(owner, base.id, {
      revision: base.review.revision,
      included_fact_ids: base.review.included_fact_ids,
      evidence: base.review.evidence,
    });
  };
  await run();
  duringExchange = undefined;
  assert.equal(
    (await command.status(owner, staleEdit.id)).error_code,
    'stale_draft',
  );
  assert.equal(
    (await command.status(owner, base.id)).review.revision,
    base.review.revision + 1,
  );
  assert.equal(calls, 7);
  await db.query(
    "UPDATE nodia_cv_generations SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
    [first.id],
  );
  await assert.rejects(
    command.updateDraft(owner, first.id, {
      revision: 2,
      included_fact_ids: [],
      evidence: [],
    }),
    okStatus(410, /generation_expired/),
  );
  await registry.recover();
  await assert.rejects(
    command.statusByRequest(owner, request.request_key),
    okStatus(410, /generation_expired/),
  );
  const [purged] = await db.query(
    `SELECT profile_snapshot,offer_text,draft,request_hash,review,review_revision,review_updated_by_actor_id
     FROM nodia_cv_generations WHERE id=$1`,
    [first.id],
  );
  assert.deepEqual(purged, {
    profile_snapshot: null,
    offer_text: null,
    draft: null,
    request_hash: null,
    review: null,
    review_revision: null,
    review_updated_by_actor_id: null,
  });
  const versions = new NodiaCvPdfVersionsUseCase(
    scope,
    store,
    new NodiaCvPdfVersionsStore(),
    new NodiaCvPdfRenderer(),
  );
  const prepared = await versions.prepare(owner, manual.id, {
    revision: manual.review.revision,
    template: 'classic',
  });
  const original = await versions.save(owner, {
    request_key: randomUUID(),
    generation_id: manual.id,
    artifact_id: prepared.id,
    revision: manual.review.revision,
    sha256: prepared.sha256,
  });
  assert.equal(calls, 7);
  await people.delete(owner, ownerProfile.id, ownerProfile.revision);
  const [deletedEdit] = await db.query(
    'SELECT state,edit_input FROM nodia_cv_generations WHERE id=$1',
    [child.id],
  );
  assert.deepEqual(deletedEdit, { state: 'expired', edit_input: null });

  const archive = await versions.copy(owner, original.id, {
    request_key: randomUUID(),
  });
  const archiveEditRequest = {
    request_key: randomUUID(),
    revision: archive.review.revision,
    instructions: 'Poner competencias primero',
    selection,
  };
  const archiveEdit = await command.startEdit(
    owner,
    archive.id,
    archiveEditRequest,
  );
  assert.equal(archiveEdit.state, 'queued');
  assert.deepEqual(archiveEdit.selection, selection);
  assert.deepEqual(archiveEdit.source_version, archive.source_version);
  assert.equal(await run(), true);
  const archiveResult = await command.statusByRequest(
    owner,
    archiveEditRequest.request_key,
  );
  assert.equal(archiveResult.state, 'ready');
  assert.equal(archiveResult.recovery.offer_text, '');
  assert.deepEqual(archiveResult.review.evidence, archive.review.evidence);
  assert.deepEqual(
    archiveResult.draft.requirements,
    original.analysis.requirements,
  );
  assert.equal(calls, 8);

  const newPdf = await versions.prepare(owner, archiveResult.id, {
    revision: archiveResult.review.revision,
    template: 'compact',
  });
  const newVersion = await versions.save(owner, {
    request_key: randomUUID(),
    generation_id: archiveResult.id,
    artifact_id: newPdf.id,
    revision: archiveResult.review.revision,
    sha256: newPdf.sha256,
  });
  assert.notEqual(newVersion.id, original.id);
  assert.deepEqual(await versions.detail(owner, original.id), original);
  const offerHashes = await db.query(
    "SELECT snapshot->>'offer_sha256' AS hash FROM nodia_cv_versions ORDER BY version_number",
  );
  assert.deepEqual(offerHashes, [
    { hash: hash(request.offer_text) },
    { hash: hash(request.offer_text) },
  ]);
  await db.query(
    "UPDATE nodia_cv_generations SET expires_at=clock_timestamp()-interval '1 second' WHERE id IN ($1,$2)",
    [archive.id, archiveResult.id],
  );
  await registry.recover();
  const expiredArchive = await db.query(
    'SELECT state,source_version,profile_snapshot,draft FROM nodia_cv_generations WHERE id IN ($1,$2)',
    [archive.id, archiveResult.id],
  );
  assert.deepEqual(
    expiredArchive,
    Array.from({ length: 2 }, () => ({
      state: 'expired',
      source_version: null,
      profile_snapshot: null,
      draft: null,
    })),
  );
  const translationProfile = await people.create(owner, {
    request_key: randomUUID(), profile: profileInput,
  });
  const linkedin = new NodiaCvLinkedInGenerationsUseCase(scope, store, profiles, selections, api, enginePolicy);
  const translate = (source_language, source) => ({
    request_key: randomUUID(),
    profile_revision: translationProfile.revision,
    content_revision: 0,
    source_language,
    base_draft_sha256: hash('fixture-draft'),
    selection,
    source,
  });
  const sourceUrl = 'https://example.invalid/portfolio';
  const toEnglish = translate('es', {
    headline: 'Ingeniera',
    about_link: { label: 'Portafolio', url: sourceUrl },
  });
  const toSpanish = translate('en', { about: 'I build platforms.' });
  const generation = {
    request_key: randomUUID(), profile_revision: translationProfile.revision,
    language: 'es', target: 'headline', base_target_sha256: hash('other-draft'),
    selection, include_profile: false, prompt_mode: 'custom',
    prompt_text: 'Desarrolladora de software.',
  };
  const [queued, same] = await Promise.all([
    linkedin.translate(owner, translationProfile.id, toEnglish),
    linkedin.translate(owner, translationProfile.id, toEnglish),
  ]);
  assert.equal(queued.id, same.id);
  assert.equal(queued.state, 'queued');
  assert.equal(queued.result, null);
  assert.deepEqual(queued.selection, selection);
  assert.equal(await linkedin.current(owner, translationProfile.id), null);
  await assert.rejects(
    linkedin.status(owner, translationProfile.id, { key: toEnglish.request_key }),
    okStatus(404, /generation_not_found/),
  );
  await assert.rejects(linkedin.start(owner, translationProfile.id, generation),
    okStatus(429, /generation_queue_busy/));
  await assert.rejects(linkedin.translate(owner, translationProfile.id, {
    ...toEnglish, source: { headline: 'Diseñadora' },
  }), okStatus(409, /request_key_conflict/));
  await assert.rejects(linkedin.translate(outsider, translationProfile.id, toSpanish),
    okStatus(404, /profile_not_found/));
  const anotherSession = { ...owner, sessionId: randomUUID() };
  await db.query(
    "INSERT INTO auth_sessions(public_id,user_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",
    [anotherSession.sessionId, owner.userId, hash(anotherSession.sessionId)],
  );
  assert.equal(await linkedin.translation(anotherSession, translationProfile.id), null);
  await assert.rejects(
    linkedin.translation(anotherSession, translationProfile.id, { key: toEnglish.request_key }),
    okStatus(404, /generation_not_found/),
  );
  behavior = 'translate';
  const previousCalls = calls;
  assert.equal(await run(), true);
  const translated = await linkedin.translation(owner, translationProfile.id, { key: toEnglish.request_key });
  assert.equal(translated.state, 'ready');
  assert.equal(translated.language, 'en');
  assert.equal(translated.source_language, 'es');
  assert.deepEqual(translated.result, {
    headline: 'Engineer', about_link: { label: 'Portfolio', url: sourceUrl },
  });
  assert.equal(Object.hasOwn(translated, 'source'), false);
  assert.deepEqual(await linkedin.translate(owner, translationProfile.id, toEnglish), translated);
  await linkedin.translate(owner, translationProfile.id, toSpanish);
  assert.equal(await run(), true);
  const spanish = await linkedin.translation(owner, translationProfile.id);
  assert.equal(spanish.language, 'es');
  assert.deepEqual(spanish.result, { about: 'Desarrollo plataformas.' });
  assert.equal(calls, previousCalls + 2);
  assert.equal((await people.getLinkedInContent(owner, translationProfile.id)).revision, 0);
  const { id: blocked } = await linkedin.translate(owner, translationProfile.id, translate('es', { headline: 'Analista' }));
  await people.replaceLinkedInContent(owner, translationProfile.id, {
    expected_revision: 0, expected_profile_revision: translationProfile.revision,
    variants: { es: { headline: 'Analista', about: '' } }, reviewed_languages: [],
  });
  await run();
  const failed = await linkedin.translation(owner, translationProfile.id);
  assert.equal(failed.id, blocked);
  assert.equal(failed.state, 'failed');
  assert.equal(failed.error_code, 'stale_linkedin_content');
  assert.equal(calls, previousCalls + 2);
  console.log(
    'CV generation, AI edit, and LinkedIn translation: scoped receipts, one dispatch per intention, both directions, recovery, revocation and purge passed.',
  );
} finally {
  if (db.isInitialized) await db.destroy();
}
