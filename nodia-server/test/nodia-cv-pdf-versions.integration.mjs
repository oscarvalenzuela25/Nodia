import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Global, Module, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { DataSource } from 'typeorm';
import { ApiTextGenerationService } from '../dist/ai-generation/api-text-generation.service.js';
import { AuthGuard } from '../dist/auth/auth.guard.js';
import { AuthService } from '../dist/auth/auth.service.js';
import { AuthTokenService } from '../dist/auth/auth-token.service.js';
import { AuthenticateRequestUseCase } from '../dist/auth/use-case/authenticate-request.use-case.js';
import { ModuleAccessGuard } from '../dist/authorization/module-access.guard.js';
import { CheckModuleAccessUseCase } from '../dist/authorization/use-case/check-module-access.use-case.js';
import { AllExceptionsFilter } from '../dist/common/filters/all-exceptions.filter.js';
import { RedisService } from '../dist/common/redis/redis.service.js';
import { SaveNodiaCvVersionAnalysis1794060000000 } from '../dist/migrations/1794060000000-SaveNodiaCvVersionAnalysis.js';
import { ExpandNodiaCvPdfTemplates1794110000000 } from '../dist/migrations/1794110000000-ExpandNodiaCvPdfTemplates.js';
import { AddNodiaCvProfessionalTemplate1794150000000 } from '../dist/migrations/1794150000000-AddNodiaCvProfessionalTemplate.js';
import { AllowNodiaCvProfileDrafts1794190000000 } from '../dist/migrations/1794190000000-AllowNodiaCvProfileDrafts.js';
import { ExpandNodiaCvPdfPageCapacity1794200000000 } from '../dist/migrations/1794200000000-ExpandNodiaCvPdfPageCapacity.js';
import { NameNodiaCvVersions1794250000000 } from '../dist/migrations/1794250000000-NameNodiaCvVersions.js';
import { LocalizeAndPublishNodiaCvVersions1794550000000 } from '../dist/migrations/1794550000000-LocalizeAndPublishNodiaCvVersions.js';
import {
  buildCvDraft,
  prepareCvTailoring,
} from '../dist/nodia-cv/engine/index.js';
import {
  NODIA_CV_HTTP_PATH,
  nodiaCvBodyParser,
} from '../dist/nodia-cv/nodia-cv-body-parser.js';
import { NodiaCvModule } from '../dist/nodia-cv/nodia-cv.module.js';
import { CV_PDF_RENDERER } from '../dist/nodia-cv/pdf/nodia-cv-pdf-contract.js';
import {
  NODIA_CV_PUBLIC_PDF_RENDERER,
  NodiaCvPdfRenderer,
} from '../dist/nodia-cv/pdf/nodia-cv-pdf-renderer.service.js';

const url = new URL(process.env.NODIA_CV_TEST_DATABASE_URL ?? 'invalid:');
assert.ok(
  url.protocol === 'postgresql:' &&
    url.hostname === '127.0.0.1' &&
    /^\/nodia_cv_test_[a-z0-9_]+$/.test(url.pathname) &&
    !url.search &&
    !url.hash,
  'Use an empty disposable loopback PostgreSQL database named nodia_cv_test_*.',
);
const dist = fileURLToPath(new URL('../dist/', import.meta.url)).replaceAll(
  '\\',
  '/',
);
const settings = {
  type: 'postgres',
  url: url.href,
  synchronize: false,
  entities: [dist + '**/*.entity.js'],
  migrations: [dist + 'migrations/*.js'],
};
const db = new DataSource(settings);
const owner = '9007199254740921';
const other = '9007199254740922';
const unassigned = '9007199254740923';
const sessions = new Map();
const authorizations = new Map();
const offer = 'Required: C++. Preferred: Kubernetes.';
const vacancy = 'Ingeniería de plataformas';
const github =
  'https://example.invalid/portafolio/candidatura-sintetica/compilacion-portable-y-despliegues';
const verificationUrl = 'https://example.invalid/certificaciones/compilacion';
const omittedVerificationUrl = 'https://example.invalid/certificaciones/excluida';
const publicationUrl = 'https://doi.org/10.99999/nodia.cv.compilacion';
const omittedPublicationUrl = 'https://doi.org/10.99999/nodia.cv.excluida';
const includedCertification = 'Certificación sintética de compilación';
const omittedCertification = 'Certificación excluida';
const includedPublication = 'Estudio de compilación reproducible';
const omittedPublication = 'Estudio excluido';
const digest = (value) => createHash('sha256').update(value).digest('hex');
const normalized = (value) =>
  value.normalize('NFC').replace(/\s+/gu, ' ').trim();
let app;
let base;
let providerCalls = 0;

class IsolatedCacheModule {}
Global()(IsolatedCacheModule);
Module({
  providers: [
    {
      provide: RedisService,
      useValue: {
        get() {
          throw new Error('Unexpected navigation cache read');
        },
        set() {
          throw new Error('Unexpected navigation cache write');
        },
      },
    },
  ],
  exports: [RedisService],
})(IsolatedCacheModule);

async function seedAuthority() {
  const [{ id: group }] = await db.query(
    "INSERT INTO module_groups(key,sort_order) VALUES('cv_pdf_lab',99) RETURNING id",
  );
  const [{ id: module }] = await db.query(
    "INSERT INTO modules(module_group_id,key,link,sort_order) VALUES($1,'nodia_cv','/nodia-cv',0) RETURNING id",
    [group],
  );
  for (const id of [owner, other, unassigned]) {
    const sessionId = randomUUID();
    sessions.set(id, sessionId);
    await db.query(
      "INSERT INTO users(id,email,name) VALUES($1,$2,'CV PDF fixture')",
      [id, 'cv-pdf-' + id + '@example.invalid'],
    );
    await db.query(
      "INSERT INTO auth_sessions(public_id,user_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",
      [sessionId, id, digest(sessionId)],
    );
  }
  await db.query(
    'INSERT INTO user_modules(user_id,module_id,is_active) VALUES($1,$3,true),($2,$3,true)',
    [owner, other, module],
  );
  return module;
}

async function openHttp() {
  const module = await Test.createTestingModule({
    imports: [
      TypeOrmModule.forRoot(settings),
      IsolatedCacheModule,
      NodiaCvModule,
    ],
  })
    .overrideProvider(ApiTextGenerationService)
    .useValue({
      execute() {
        providerCalls += 1;
        throw new Error('PDF and versions must never dispatch IA');
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false, bodyParser: false });
  assert.notEqual(app.get(NODIA_CV_PUBLIC_PDF_RENDERER), app.get(NodiaCvPdfRenderer));
  const reflector = new Reflector();
  const tokens = new AuthTokenService(new JwtService(), {
    secret: randomBytes(48).toString('hex'),
    issuer: 'nodia-cv-pdf-lab',
    accessAudience: 'nodia-cv-pdf-lab:api',
    refreshAudience: 'nodia-cv-pdf-lab:refresh',
    accessSeconds: 900,
  });
  app.setGlobalPrefix('api/v1');
  app.use(NODIA_CV_HTTP_PATH, nodiaCvBodyParser);
  app.useGlobalGuards(
    new AuthGuard(
      reflector,
      new AuthenticateRequestUseCase(new AuthService(db), tokens),
    ),
    new ModuleAccessGuard(reflector, new CheckModuleAccessUseCase(db)),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + NODIA_CV_HTTP_PATH;
  for (const [id, sessionId] of sessions) {
    const user = {
      id,
      name: 'CV PDF fixture',
      email: 'cv-pdf-' + id + '@example.invalid',
      image_url: null,
    };
    const { response } = await tokens.issue(
      user,
      sessionId,
      new Date(Date.now() + 3_600_000),
    );
    authorizations.set(id, 'Bearer ' + response.token);
  }
}

function request(method, path, actor = owner, body) {
  const headers = actor ? { Authorization: authorizations.get(actor) } : {};
  if (body === undefined) return fetch(base + path, { method, headers });
  assert.ok(['POST', 'PUT', 'PATCH'].includes(method));
  headers['Content-Type'] = 'application/json';
  return fetch(base + path, {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

async function json(response, status, code) {
  const result = await response;
  const body = result.status === 204 ? null : await result.json();
  assert.equal(result.status, status, JSON.stringify(body));
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  if (code) assert.equal(body.message, 'nodiaCv:' + code);
  return body;
}

async function readyDraft(language, multiPage) {
  const experiences = multiPage
    ? Array.from({ length: 8 }, (_, index) => ({
        company: 'Equipo sintético ' + (index + 1),
        position: 'Ingeniería de software',
        status: 'finished',
        start_month: '2021-01',
        end_month: '2022-12',
        highlights: Array.from(
          { length: 4 },
          (_, line) =>
            index +
            1 +
            '.' +
            (line + 1) +
            ' Diseñé documentación y pruebas para compilaciones de C++ y C# en estaciones de trabajo. ' +
            'Revisé configuraciones, registré incidencias y comparé el comportamiento del sistema en un entorno de integración.',
        ),
      }))
    : [
        {
          company: 'Equipo Ñandú',
          position: 'Ingeniería de software',
          status: 'finished',
          start_month: '2023-01',
          end_month: '2024-12',
          highlights: ['Diseñé pruebas de compilación en C++ y C#.'],
        },
      ];
  const profile = await json(
    request('POST', '/profiles', owner, {
      request_key: randomUUID(),
      profile: {
        profile_name: multiPage ? 'Perfil largo QA' : 'Perfil corto QA',
        full_name: 'Inés Ñúñez',
        professional_title: 'Ingeniería de software',
        summary:
          language === 'es'
            ? 'Experiencia en compilación de software.'
            : 'Experience in software builds.',
        main_stack: ['C++', 'C#'],
        contact: multiPage
          ? {
              email: 'cv-lab@example.invalid',
              phone: '+56 9 1111 2222',
              github_url: github,
            }
          : { email: 'cv-lab@example.invalid' },
        experiences,
        ...(!multiPage && {
          skill_areas: [{ name: 'Infraestructura', skills: [] }],
          certifications: [
            {
              name: includedCertification,
              issuer: 'Institución QA',
              year: '2026',
              verification_url: verificationUrl,
            },
            {
              name: omittedCertification,
              issuer: 'Institución QA',
              verification_url: omittedVerificationUrl,
            },
          ],
          additional_sections: [
            {
              title: 'Publicaciones',
              lines: [
                `${includedPublication}. ${publicationUrl}`,
                `${omittedPublication}. ${omittedPublicationUrl}`,
              ],
            },
          ],
        }),
      },
    }),
    201,
  );
  const prepared = prepareCvTailoring({ profile, offer, locale: language });
  const cpp = prepared.evidence.find((fact) => fact.text === 'C++');
  assert.ok(cpp);
  const omittedCertificationGroup = prepared.evidence.find(
    (fact) =>
      fact.section === 'certification' && fact.text === omittedCertification,
  )?.groupId;
  assert.ok(multiPage || omittedCertificationGroup);
  for (const privateTarget of [verificationUrl, publicationUrl])
    assert.ok(!prepared.userPrompt.includes(privateTarget));
  const draft = buildCvDraft(
    prepared,
    JSON.stringify({
      requirements: [
        {
          quote: 'C++',
          kind: 'required',
          relation: 'direct',
          evidenceIds: [cpp.id],
        },
        {
          quote: 'Kubernetes',
          kind: 'preferred',
          relation: 'absent',
          evidenceIds: [],
        },
      ],
      selectedEvidenceIds: prepared.evidence
        .filter(
          (fact) =>
            fact.groupId !== omittedCertificationGroup &&
            fact.section !== 'skills' &&
            !fact.text.startsWith(omittedPublication),
        )
        .map((fact) => fact.id),
    }),
  );
  const review = {
    included_fact_ids: draft.selectedFacts.map((fact) => fact.id),
    evidence: [],
  };
  const generationId = randomUUID();
  // Seed only the terminal source used by PDF/history. No provider, queue or credentials.
  await db.query(
    'INSERT INTO nodia_cv_generations(id,owner_user_id,auth_session_public_id,profile_id,profile_revision,request_key,request_hash,' +
      'state,language,purpose_version,prompt_version,profile_snapshot,offer_text,vacancy_title,vacancy_company,selection_snapshot,' +
      'configuration_generation,session_generation,resource_key,scope_hash,draft,review,review_revision,queue_expires_at,expires_at) ' +
      "VALUES($1,$2,$3,$4,$5,$6,$7,'ready',$8,'cv_tailoring','cv-tailoring/1',$9::jsonb,$10,$11,'QA Nodia',$12::jsonb," +
      "'fixture','fixture','fixture',$7,$13::jsonb,$14::jsonb,1,now(),now()+interval '1 hour')",
    [
      generationId,
      owner,
      sessions.get(owner),
      profile.id,
      profile.revision,
      randomUUID(),
      digest(generationId),
      language,
      JSON.stringify(profile),
      offer,
      vacancy,
      JSON.stringify({
        connection_id: '501',
        mode: 'api_key',
        model_id: 'synthetic-unused',
        effort_id: null,
      }),
      JSON.stringify(draft),
      JSON.stringify(review),
    ],
  );
  return { generationId, profile, draft, review, language };
}

function assertSelectedPdfLinks({ text, links }) {
  assert.deepEqual(
    [...new Set(links)].sort(),
    [publicationUrl, verificationUrl].sort(),
  );
  assert.ok(text.includes(includedCertification));
  assert.ok(text.includes(includedPublication));
  assert.ok(text.includes(publicationUrl));
  assert.ok(!text.includes(omittedCertification));
  assert.ok(!text.includes(omittedPublication));
  assert.ok(!text.includes('⟦…⟧'));
}

const draftPdf = (generationId) => '/drafts/' + generationId + '/pdf';
const prepare = (generationId, template, revision = 1) =>
  json(
    request('POST', draftPdf(generationId), owner, { revision, template }),
    200,
  );
const bodyFor = (artifact, requestKey = randomUUID()) => ({
  request_key: requestKey,
  generation_id: artifact.generation_id,
  revision: artifact.revision,
  artifact_id: artifact.id,
  sha256: artifact.sha256,
});
const versionPath = (version) => '/versions/' + version.id;
const save = (body) => json(request('POST', '/versions', owner, body), 201);

async function readPdf(path, expectedSha, actor = owner) {
  const response = await request('GET', path, actor);
  assert.equal(response.status, 200, 'PDF download failed at ' + path);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.match(
    response.headers.get('content-type'),
    /^application\/pdf(?:$|;)/i,
  );
  assert.match(
    response.headers.get('content-disposition'),
    /^(?:inline|attachment);\s*filename/i,
  );
  assert.equal(response.headers.get('x-content-sha256'), expectedSha);
  const buffer = Buffer.from(await response.arrayBuffer());
  assert.equal(buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.equal(digest(buffer), expectedSha);
  return buffer;
}

async function readPdfWithPdfJs(buffer) {
  const task = getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    useWasm: false,
    isEvalSupported: false,
    useSystemFonts: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const pdf = await task.promise;
    const text = [];
    const links = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      assert.ok(Math.abs(viewport.width - 595.28) < 0.5);
      assert.ok(Math.abs(viewport.height - 841.89) < 0.5);
      const content = await page.getTextContent();
      text.push(
        content.items
          .filter((item) => 'str' in item)
          .map((item) => item.str)
          .join(' '),
      );
      for (const link of await page.getAnnotations())
        if (link.url) links.push(link.url);
    }
    return {
      pages: pdf.numPages,
      text: normalized(text.join(' ')),
      pageTexts: text.map(normalized),
      links,
    };
  } finally {
    await task.destroy();
  }
}

async function simulateLostSaveReply(body) {
  const expectedInput = JSON.stringify(body);
  const proxy = createServer(async (incoming, outgoing) => {
    try {
      const chunks = [];
      for await (const chunk of incoming) chunks.push(chunk);
      assert.equal(incoming.method, 'POST');
      assert.equal(incoming.url, '/versions');
      assert.equal(Buffer.concat(chunks).toString('utf8'), expectedInput);
      const response = await request('POST', '/versions', owner, body);
      assert.equal(response.status, 201);
      await response.arrayBuffer(); // The commit completed before the caller's connection was cut.
      outgoing.destroy();
    } catch (error) {
      outgoing.writeHead(500).end(String(error));
    }
  });
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  try {
    await assert.rejects(
      fetch('http://127.0.0.1:' + proxy.address().port + '/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expectedInput,
      }),
      /fetch failed/,
    );
  } finally {
    await new Promise((resolve) => proxy.close(resolve));
  }
}

try {
  await db.initialize();
  const [{ count }] = await db.query(
    "SELECT count(*)::int FROM pg_tables WHERE schemaname='public'",
  );
  assert.equal(count, 0, 'The disposable database must begin empty.');
  const migrations = await db.runMigrations({ transaction: 'all' });
  assert.ok(
    migrations.some((migration) => migration.timestamp === 1794000000000),
  );
  assert.ok(
    migrations.some((migration) => migration.timestamp === 1794060000000),
  );
  assert.ok(
    migrations.some((migration) => migration.timestamp === 1794090000000),
  );
  assert.ok(
    migrations.some((migration) => migration.timestamp === 1794150000000),
  );
  assert.ok(
    migrations.some((migration) => migration.timestamp === 1794200000000),
  );
  assert.ok(
    migrations.some((migration) => migration.timestamp === 1794250000000),
  );
  const cvModule = await seedAuthority();
  await openHttp();
  await json(request('GET', '/versions', null), 401);
  await json(request('GET', '/versions', unassigned), 403);
  const nextNumber = '/versions/next-number';
  await json(request('GET', nextNumber, null), 401);
  await json(request('GET', nextNumber, unassigned), 403);
  assert.deepEqual(await json(request('GET', nextNumber), 200), { version_number: 1 });
  assert.deepEqual(await json(request('GET', nextNumber, other), 200), { version_number: 1 });
  assert.deepEqual(
    (await json(request('GET', '/versions', other), 200)).items,
    [],
  );
  const es = await readyDraft('es', false);
  const en = await readyDraft('en', true);
  const letterPath = '/drafts/' + es.generationId + '/application-documents/pdf';
  const letter = {
    revision: 1,
    kind: 'recommendation',
    text: 'Antecedente confirmado por la persona postulante.',
  };
  await json(request('POST', letterPath, null, letter), 401);
  await json(request('POST', letterPath, unassigned, letter), 403);
  await json(
    request('POST', letterPath, other, letter),
    404,
    'generation_not_found',
  );
  await json(
    request('POST', letterPath, owner, { ...letter, revision: letter.revision + 1 }),
    409,
    'stale_draft',
  );
  await json(
    request('POST', letterPath, owner, { ...letter, text: 'Línea\n'.repeat(29) }),
    422,
    'pdf_limits',
  );
  for (const kind of ['cover', 'recommendation']) {
    const response = await request('POST', letterPath, owner, { ...letter, kind });
    assert.equal(response.status, 200, response.ok ? undefined : await response.text());
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.match(response.headers.get('content-type'), /^application\/pdf(?:$|;)/i);
    assert.match(response.headers.get('content-disposition'), /^attachment;/i);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(digest(bytes), response.headers.get('x-content-sha256'));
    const document = await readPdfWithPdfJs(bytes);
    assert.equal(document.pages, 1);
    assert.ok(document.text.includes(letter.text));
    assert.equal(document.text.includes('Borrador sin firma.'), kind === 'recommendation');
  }
  const editPath = '/drafts/' + es.generationId + '/ai-edits';
  const editRequest = {
    request_key: randomUUID(),
    revision: 1,
    instructions: 'Pon las competencias primero',
    selection: {
      connection_id: '501',
      mode: 'api_key',
      model_id: 'synthetic-unused',
      effort_id: null,
    },
  };
  await json(request('POST', editPath, null, editRequest), 401);
  await json(request('POST', editPath, unassigned, editRequest), 403);
  await json(
    request('POST', editPath, other, editRequest),
    404,
    'generation_not_found',
  );
  await json(
    request('POST', editPath, owner, { ...editRequest, revision: 2 }),
    409,
    'stale_draft',
  );
  await json(
    request('POST', editPath, owner, {
      ...editRequest,
      instructions: 'á'.repeat(1025),
    }),
    400,
    'generation_invalid_input',
  );
  const pair = await Promise.all([
    prepare(es.generationId, 'classic'),
    prepare(es.generationId, 'classic'),
  ]);
  assert.deepEqual(
    pair[0],
    pair[1],
    'Concurrent preparation must return the exact same artifact',
  );
  const esClassic = pair[0];
  const esCompact = await prepare(es.generationId, 'compact');
  const enClassic = await prepare(en.generationId, 'classic');
  const enCompact = await prepare(en.generationId, 'compact');
  const matrix = [
    esClassic,
    esCompact,
    enClassic,
    enCompact,
    await prepare(es.generationId, 'editorial'),
    await prepare(en.generationId, 'editorial'),
    await prepare(es.generationId, 'contemporary'),
    await prepare(en.generationId, 'contemporary'),
  ];
  const artifacts = new Map();
  for (const artifact of matrix) {
    const source = artifact.language === 'es' ? es : en;
    assert.equal(artifact.generation_id, source.generationId);
    assert.equal(artifact.revision, 1);
    assert.equal(artifact.format, 'a4');
    assert.match(artifact.sha256, /^[a-f0-9]{64}$/);
    assert.equal(artifact.renderer, CV_PDF_RENDERER);
    assert.ok(Date.parse(artifact.expires_at) > Date.now());
    const bytes = await readPdf(
      draftPdf(source.generationId) + '/' + artifact.id,
      artifact.sha256,
    );
    artifacts.set(artifact.id, bytes);
    const parsed = await readPdfWithPdfJs(bytes);
    assert.equal(artifact.page_count, parsed.pages);
    // The diagnostic joins wrapped lines by logical field. PDF.js items retain physical wraps.
    assert.equal(
      normalized(artifact.extracted_text).replace(/\s+/gu, ''),
      parsed.text.replace(/\s+/gu, ''),
    );
    assert.ok(
      parsed.pages <= 4 &&
        (source === es ? parsed.pages === 1 : parsed.pages >= 2),
    );
    for (const fact of [
      'Inés Ñúñez',
      'C++',
      'C#',
      'cv-lab@example.invalid',
      'Diseñé',
    ])
      assert.ok(parsed.text.includes(fact), fact);
    const section =
      source === es ? 'Experiencia profesional' : 'Professional experience';
    const experienceIndex = parsed.text.indexOf(section);
    const summary =
      source === es ? 'Resumen profesional' : 'Professional summary';
    const summaryIndex = parsed.text.indexOf(summary);
    const skills = source === es ? 'Habilidades técnicas' : 'Technical skills';
    const skillIndex = parsed.text.indexOf(skills);
    assert.ok(summaryIndex > parsed.text.indexOf('cv-lab@example.invalid'));
    assert.ok(summaryIndex < skillIndex && skillIndex < experienceIndex);
    const chronology =
      source === es
        ? ['Ingeniería de software - Equipo Ñandú 01/2023 - 12/2024']
        : Array.from(
            { length: 8 },
            (_, job) =>
              `Ingeniería de software - Equipo sintético ${job + 1} 01/2021 - 12/2022`,
          );
    for (const ordered of chronology)
      assert.ok(
        parsed.pageTexts.some((page) => page.includes(ordered)),
        ordered,
      );
    assert.doesNotMatch(
      parsed.text,
      /\b(?:Finished|Finalizado)\b|2021-01|2022-12|2023-01|2024-12/,
    );
    assert.match(parsed.text.slice(skillIndex, experienceIndex), /C\+\+, C#/);
    assert.equal(typeof artifact.missing_contact, 'boolean');
    if (source === en) {
      assert.ok(
        parsed.text.includes('1.1 Diseñé') &&
          parsed.text.includes('8.4 Diseñé'),
      );
      assert.ok(parsed.links.includes(github));
    } else {
      assertSelectedPdfLinks(parsed);
    }
    if (process.env.NODIA_CV_RECORD_PDF_FIXTURES === '1') {
      const output = new URL(
        '../../.tmp/nodia-cv05-lab/pdfs/',
        import.meta.url,
      );
      await mkdir(output, { recursive: true });
      await writeFile(
        new URL(artifact.language + '-' + artifact.template + '.pdf', output),
        bytes,
      );
    }
  }
  assert.notEqual(esClassic.sha256, esCompact.sha256);
  assert.notEqual(enClassic.sha256, enCompact.sha256);
  for (const language of ['es', 'en']) {
    const versions = matrix.filter(
      (artifact) => artifact.language === language,
    );
    assert.equal(new Set(versions.map(({ sha256 }) => sha256)).size, 4);
    assert.equal(
      new Set(versions.map(({ extracted_text }) => extracted_text)).size,
      1,
    );
  }
  await json(
    request('GET', draftPdf(es.generationId) + '/' + esClassic.id, other),
    404,
  );
  await json(
    request('POST', draftPdf(es.generationId), other, {
      revision: 1,
      template: 'classic',
    }),
    404,
  );
  await json(request('POST', '/versions', other, bodyFor(esClassic)), 404);
  await json(
    request('POST', '/versions', owner, {
      ...bodyFor(esClassic),
      sha256: '1'.repeat(64),
    }),
    409,
  );

  const firstInput = bodyFor(esClassic);
  const [first, firstReplay] = await Promise.all([
    save(firstInput),
    save(firstInput),
  ]);
  assert.deepEqual(first, firstReplay);
  const cPlusPlus = es.draft.selectedFacts.find(({ text }) => text === 'C++');
  assert.ok(cPlusPlus);
  const skillArea = es.draft.remainingFacts.find(({ section, field }) => section === 'skills' && field === 'name');
  assert.ok(skillArea);
  assert.deepEqual(first.analysis, {
    requirements: es.draft.requirements,
    facts: [cPlusPlus],
    evidence: [],
    technology_destinations: [{ id: 'main_stack' }, { id: skillArea.groupId, name: skillArea.text }],
  });
  assert.deepEqual(
    await save(bodyFor(esClassic)),
    first,
    'An existing artifact must dedupe across keys',
  );
  await json(
    request(
      'POST',
      '/versions',
      owner,
      bodyFor(esCompact, firstInput.request_key),
    ),
    409,
    'idempotency_conflict',
  );
  const secondInput = bodyFor(esCompact);
  await simulateLostSaveReply(secondInput);
  const second = await save(secondInput);
  assert.equal(second.version_number, first.version_number + 1);
  assert.notEqual(second.id, first.id);
  assert.equal(second.vacancy_title, first.vacancy_title);

  const latest = await json(
    request('PUT', '/drafts/' + es.generationId, owner, {
      revision: 1,
      included_fact_ids: es.review.included_fact_ids.filter(
        (id) => id !== cPlusPlus.id,
      ),
      evidence: [
        {
          requirement_id: 'r2',
          source: 'Laboratorio sintético',
          detail: 'Preparé pruebas de Kubernetes.',
        },
      ],
    }),
    200,
  );
  assert.equal(latest.review.revision, 2);
  await json(
    request('GET', draftPdf(es.generationId) + '/' + esClassic.id),
    404,
    'pdf_not_found',
  );
  await json(
    request('POST', draftPdf(es.generationId), owner, {
      revision: 1,
      template: 'classic',
    }),
    409,
  );
  await json(request('POST', '/versions', owner, bodyFor(esClassic)), 409);
  await json(request('DELETE', versionPath(second)), 204);
  await json(request('GET', versionPath(second) + '/pdf'), 404);
  await json(
    request('POST', '/versions', owner, secondInput),
    404,
    'version_not_found',
  );
  const revised = await prepare(es.generationId, 'classic', 2);
  assert.match(revised.extracted_text, /Preparé pruebas de Kubernetes\./);
  artifacts.set(
    revised.id,
    await readPdf(draftPdf(es.generationId) + '/' + revised.id, revised.sha256),
  );
  const third = await save(bodyFor(revised));
  assert.equal(third.version_number, second.version_number + 1);
  assert.equal(third.vacancy_title, first.vacancy_title);
  assert.deepEqual(third.analysis, {
    ...first.analysis,
    evidence: latest.review.evidence,
  });
  const enInput = bodyFor(enClassic);
  const retainedEn = await save(enInput);

  await db.query(
    "UPDATE nodia_cv_generations SET expires_at=now()-interval '1 minute' WHERE id=$1",
    [en.generationId],
  );

  // Rehearse upgrading existing versions in an isolated transaction.
  const migration = new SaveNodiaCvVersionAnalysis1794060000000();
  const upgrade = db.createQueryRunner();
  await upgrade.connect();
  await upgrade.startTransaction();
  try {
    await upgrade.query('UPDATE nodia_cv_versions SET analysis=NULL');
    await migration.down(upgrade);
    await migration.up(upgrade);
    const restored = await upgrade.query(
      'SELECT id,analysis FROM nodia_cv_versions WHERE owner_user_id=$1 ORDER BY version_number',
      [owner],
    );
    assert.deepEqual(restored, [
      { id: first.id, analysis: null },
      {
        id: third.id,
        analysis: {
          facts: third.analysis.facts,
          evidence: third.analysis.evidence,
          requirements: third.analysis.requirements,
        },
      },
      { id: retainedEn.id, analysis: null },
    ]);
  } finally {
    await upgrade.rollbackTransaction();
    await upgrade.release();
  }

  await json(
    request('GET', draftPdf(en.generationId) + '/' + enCompact.id),
    410,
  );
  await json(
    request('POST', draftPdf(en.generationId), owner, {
      revision: 1,
      template: 'compact',
    }),
    410,
  );
  await json(request('POST', '/versions', owner, bodyFor(enCompact)), 410);
  assert.deepEqual(await save(enInput), retainedEn);

  for (const { profile } of [es, en])
    await json(
      request(
        'DELETE',
        '/profiles/' + profile.id + '?revision=' + profile.revision,
      ),
      204,
    );
  assert.deepEqual((await json(request('GET', '/profiles'), 200)).items, []);
  assert.deepEqual(await save(firstInput), first);
  assert.deepEqual(await save(enInput), retainedEn);
  for (const [version, artifact] of [
    [first, esClassic],
    [third, revised],
    [retainedEn, enClassic],
  ]) {
    const detail = await json(request('GET', versionPath(version)), 200);
    assert.deepEqual(detail, version);
    assert.equal(detail.extracted_text, artifact.extracted_text);
    assert.deepEqual(detail.missing_contact, artifact.missing_contact);
    assert.deepEqual(
      await readPdf(versionPath(version) + '/pdf', artifact.sha256),
      artifacts.get(artifact.id),
    );
  }
  await db.query('UPDATE nodia_cv_versions SET analysis=NULL WHERE id=$1', [
    retainedEn.id,
  ]);
  assert.deepEqual(await json(request('GET', versionPath(retainedEn)), 200), {
    ...retainedEn,
    analysis: null,
  });
  assert.deepEqual(
    await readPdf(versionPath(retainedEn) + '/pdf', enClassic.sha256),
    artifacts.get(enClassic.id),
  );

  const pageOne = await json(request('GET', '/versions?page=1&limit=2'), 200);
  const pageTwo = await json(request('GET', '/versions?page=2&limit=2'), 200);
  assert.deepEqual(Object.keys(pageOne).sort(), [
    'items',
    'limit',
    'page',
    'total',
  ]);
  assert.deepEqual(
    [
      pageOne.page,
      pageTwo.page,
      pageOne.limit,
      pageTwo.limit,
      pageOne.total,
      pageTwo.total,
    ],
    [1, 2, 2, 2, 3, 3],
  );
  const published = [...pageOne.items, ...pageTwo.items];
  for (const item of published) {
    assert.ok(item.created_at.endsWith('Z'));
    assert.ok(Number.isFinite(Date.parse(item.created_at)));
    assert.equal(item.name, null);
  }
  assert.deepEqual(
    published.map((item) => item.id).sort(),
    [first.id, third.id, retainedEn.id].sort(),
  );
  for (const item of published)
    assert.deepEqual(Object.keys(item).sort(), [
      'available_languages',
      'content_revision',
      'created_at',
      'id',
      'language',
      'name',
      'profile_name',
      'public_slug',
      'published_at',
      'synced_at',
      'template',
      'vacancy_company',
      'vacancy_title',
      'version_number',
    ]);
  assert.deepEqual(
    (await json(request('GET', '/versions', other), 200)).items,
    [],
  );
  for (const path of [versionPath(first), versionPath(first) + '/pdf']) {
    await json(request('GET', path, other), 404);
    await json(request('GET', path, unassigned), 403);
  }
  await json(request('DELETE', versionPath(first), other), 404);

  // Open a copy after its original temporary generation and profile were removed.
  const copyPath = versionPath(first) + '/draft-copy';
  const copyInput = { request_key: randomUUID() };
  for (const [actor, status] of [
    [null, 401],
    [unassigned, 403],
    [other, 404],
  ])
    await json(request('POST', copyPath, actor, copyInput), status);
  const [copy, replay] = await Promise.all([
    json(request('POST', copyPath, owner, copyInput), 200),
    json(request('POST', copyPath, owner, copyInput), 200),
  ]);
  assert.deepEqual(copy, replay);
  assert.equal(copy.state, 'ready');
  assert.equal(copy.selection, null);
  assert.equal(copy.profile_id, es.profile.id);
  assert.equal(copy.recovery.offer_text, '');
  assert.deepEqual(copy.source_version, {
    id: first.id,
    template: first.template,
  });
  assert.deepEqual(copy.draft.requirements, first.analysis.requirements);
  await json(
    request('POST', versionPath(third) + '/draft-copy', owner, copyInput),
    409,
  );

  await db.query('UPDATE nodia_cv_versions SET analysis=NULL WHERE id=$1', [
    third.id,
  ]);
  const legacy = await json(
    request('POST', versionPath(third) + '/draft-copy', owner, {
      request_key: randomUUID(),
    }),
    200,
  );
  assert.deepEqual(legacy.draft.requirements, []);
  assert.ok(third.analysis.evidence.length > 0);
  assert.deepEqual(legacy.review.evidence, third.analysis.evidence);
  for (const [draft, original, artifact] of [
    [copy, first, esClassic],
    [legacy, { ...third, analysis: null }, revised],
  ]) {
    const pdf = await json(
      request('POST', draftPdf(draft.id), owner, {
        revision: draft.review.revision,
        template: original.template,
      }),
      200,
    );
    assert.equal(pdf.extracted_text, original.extracted_text);
    assert.deepEqual(
      await json(request('GET', versionPath(original)), 200),
      original,
    );
    assert.deepEqual(
      await readPdf(versionPath(original) + '/pdf', original.sha256),
      artifacts.get(artifact.id),
    );
    if (draft === legacy) {
      const resaved = await save(bodyFor(pdf));
      assert.deepEqual(resaved.analysis, {
        requirements: [],
        facts: [],
        evidence: [],
        technology_destinations: [{ id: 'main_stack' }],
      });
      const [row] = await db.query(
        "SELECT snapshot->'evidence' AS evidence FROM nodia_cv_versions WHERE id=$1",
        [resaved.id],
      );
      assert.deepEqual(row.evidence, legacy.review.evidence);
    }
  }

  for (const template of ['editorial', 'contemporary']) {
    const artifact = await prepare(copy.id, template, copy.review.revision);
    const verified = await readPdf(
      draftPdf(copy.id) + '/' + artifact.id,
      artifact.sha256,
    );
    const version = await save(bodyFor(artifact));
    assert.equal(version.template, template);
    assert.equal(version.extracted_text, first.extracted_text);
    assert.deepEqual(
      await json(request('GET', versionPath(version)), 200),
      version,
    );
    assert.deepEqual(
      await readPdf(versionPath(version) + '/pdf', artifact.sha256),
      verified,
    );
    const reopened = await json(
      request('POST', versionPath(version) + '/draft-copy', owner, {
        request_key: randomUUID(),
      }),
      200,
    );
    assert.deepEqual(reopened.source_version, { id: version.id, template });
    assert.equal(reopened.state, 'ready');
  }
  assert.deepEqual(
    await readPdf(versionPath(first) + '/pdf', first.sha256),
    artifacts.get(esClassic.id),
  );

  const technologyReview = {
    included: ['Dagger', 'Kubernetes'],
    additions: [
      { name: 'Dagger', status: 'confirmed', source: 'Portal de pruebas', detail: 'Configuré un pipeline de pruebas.' },
      { name: 'Flux CD', status: 'study' },
    ],
    placements: [
      { name: 'Dagger', destination_id: 'main_stack' },
      { name: 'Kubernetes', destination_id: skillArea.groupId },
    ],
  };
  const withTechnologies = await json(request('PUT', '/drafts/' + copy.id, owner, {
    revision: copy.review.revision,
    included_fact_ids: copy.review.included_fact_ids,
    evidence: copy.review.evidence,
    technologies: technologyReview,
  }), 200);
  assert.deepEqual(withTechnologies.review.technologies, technologyReview);
  const reviewedRequirement = copy.draft.requirements.find(({ quote }) => quote === 'C++');
  assert.ok(reviewedRequirement);
  const withOrdinaryReview = await json(request('PUT', '/drafts/' + copy.id, owner, {
    revision: withTechnologies.review.revision,
    included_fact_ids: withTechnologies.review.included_fact_ids,
    evidence: withTechnologies.review.evidence,
    confirm_requirement_id: reviewedRequirement.id,
  }), 200);
  assert.deepEqual(withOrdinaryReview.review.technologies, technologyReview);
  assert.deepEqual(withOrdinaryReview.review.confirmed_requirement_ids, [reviewedRequirement.id]);
  const technologyArtifact = await prepare(copy.id, 'editorial', withOrdinaryReview.review.revision);
  assert.match(
    technologyArtifact.extracted_text,
    /Habilidades técnicas\s+Dagger/,
  );
  assert.match(technologyArtifact.extracted_text, /Competencias\s+Infraestructura: Kubernetes/);
  assert.doesNotMatch(technologyArtifact.extracted_text, /Dagger, Kubernetes/);
  assert.match(technologyArtifact.extracted_text, /Configuré un pipeline de pruebas\./);
  assert.doesNotMatch(technologyArtifact.extracted_text, /Flux CD/);
  const technologyVersion = await save(bodyFor(technologyArtifact));
  assert.deepEqual(technologyVersion.analysis.confirmed_requirement_ids, [reviewedRequirement.id]);
  const technologyCopy = await json(request(
    'POST', versionPath(technologyVersion) + '/draft-copy', owner, { request_key: randomUUID() },
  ), 200);
  assert.deepEqual(technologyCopy.review.technologies, technologyReview);
  assert.deepEqual(technologyCopy.technology_destinations, first.analysis.technology_destinations);
  assert.deepEqual(technologyCopy.review.confirmed_requirement_ids, [reviewedRequirement.id]);

  const rollbackTemplates = db.createQueryRunner();
  await rollbackTemplates.connect();
  await rollbackTemplates.startTransaction();
  try {
    await assert.rejects(
      new ExpandNodiaCvPdfTemplates1794110000000().down(rollbackTemplates),
      /Preserve Nodia CV versions and drafts using new templates before reverting/,
    );
  } finally {
    await rollbackTemplates.rollbackTransaction();
    await rollbackTemplates.release();
  }

  const professionalMigration = new AddNodiaCvProfessionalTemplate1794150000000();
  const profileDraftMigration = new AllowNodiaCvProfileDrafts1794190000000();
  const pdfCapacityMigration = new ExpandNodiaCvPdfPageCapacity1794200000000();
  await db.transaction(async ({ queryRunner }) => {
    await pdfCapacityMigration.down(queryRunner);
    await profileDraftMigration.down(queryRunner);
    await professionalMigration.down(queryRunner);
    await professionalMigration.up(queryRunner);
    await profileDraftMigration.up(queryRunner);
    await pdfCapacityMigration.up(queryRunner);
  });
  assert.deepEqual(
    await readPdf(versionPath(first) + '/pdf', first.sha256),
    artifacts.get(esClassic.id),
  );

  const professional = await prepare(
    copy.id,
    'professional',
    withOrdinaryReview.review.revision,
  );
  const professionalBytes = await readPdf(
    draftPdf(copy.id) + '/' + professional.id,
    professional.sha256,
  );
  const parsedProfessional = await readPdfWithPdfJs(professionalBytes);
  assertSelectedPdfLinks(parsedProfessional);
  assert.match(
    parsedProfessional.text,
    /Resumen profesional.*Habilidades técnicas.*Dagger.*Experiencia profesional/iu,
  );
  const professionalVersion = await save(bodyFor(professional));
  assert.equal(professionalVersion.template, 'professional');
  assert.equal(professionalVersion.extracted_text, professional.extracted_text);
  const listedVersions = await json(request('GET', '/versions'), 200);
  assert.ok(
    listedVersions.items.some(
      ({ id, template }) =>
        id === professionalVersion.id && template === 'professional',
    ),
  );
  assert.deepEqual(
    await json(request('GET', versionPath(professionalVersion)), 200),
    professionalVersion,
  );
  assert.deepEqual(
    await readPdf(versionPath(professionalVersion) + '/pdf', professional.sha256),
    professionalBytes,
  );
  const professionalCopy = await json(
    request('POST', versionPath(professionalVersion) + '/draft-copy', owner, {
      request_key: randomUUID(),
    }),
    200,
  );
  assert.deepEqual(professionalCopy.source_version, {
    id: professionalVersion.id,
    template: 'professional',
  });
  assert.equal(professionalCopy.state, 'ready');
  assert.deepEqual(professionalCopy.review.technologies, technologyReview);
  assert.ok(!Object.hasOwn(professionalCopy.recovery.profile, 'pdf_links'));
  const copiedArtifact = await prepare(
    professionalCopy.id,
    'professional',
    professionalCopy.review.revision,
  );
  assert.equal(copiedArtifact.extracted_text, professional.extracted_text);
  const copiedBytes = await readPdf(
    draftPdf(professionalCopy.id) + '/' + copiedArtifact.id,
    copiedArtifact.sha256,
  );
  assertSelectedPdfLinks(await readPdfWithPdfJs(copiedBytes));
  // Exercise a pending artifact that was verified before the renderer upgrade.
  const previousRenderer = 'nodia-cv/pdfkit-0.21.0/pdfjs-6.4.299/4';
  await db.query('UPDATE nodia_cv_draft_pdfs SET renderer=$2 WHERE id=$1', [
    copiedArtifact.id,
    previousRenderer,
  ]);
  const freshArtifact = await prepare(
    professionalCopy.id,
    'professional',
    professionalCopy.review.revision,
  );
  assert.notEqual(freshArtifact.id, copiedArtifact.id);
  const savedPrevious = await save(bodyFor(copiedArtifact));
  assert.equal(savedPrevious.renderer, previousRenderer);
  assert.deepEqual(
    await readPdf(versionPath(savedPrevious) + '/pdf', savedPrevious.sha256),
    copiedBytes,
  );
  const previousCopy = await json(request(
    'POST', versionPath(savedPrevious) + '/draft-copy', owner, { request_key: randomUUID() },
  ), 200);
  const previousRebuilt = await prepare(previousCopy.id, 'professional', previousCopy.review.revision);
  assertSelectedPdfLinks(await readPdfWithPdfJs(await readPdf(
    draftPdf(previousCopy.id) + '/' + previousRebuilt.id,
    previousRebuilt.sha256,
  )));
  await assert.rejects(
    db.transaction(({ queryRunner }) => professionalMigration.down(queryRunner)),
    /Preserve Professional Nodia CV versions and drafts before reverting/,
  );

  const generalExperiences = Array.from({ length: 25 }, (_, index) => ({
    company: `Laboratorio QA ${index + 1}`,
    position: 'Desarrollo de software',
    status: 'finished',
    start_month: '2023-03',
    end_month: '2025-07',
    highlights: Array.from({ length: 6 }, (_, highlight) =>
      `Validé el flujo sintético ${index + 1}.${highlight + 1} y comprobé los registros del laboratorio, su recuperación y la evidencia del equipo de operaciones.`,
    ),
  }));
  const publishedReference = {
    full_name: 'Eva Ejemplo QA',
    relationship: 'Jefatura de proyectos',
    phone: '+1 202-555-0113',
    include_in_general_cv: true,
  };
  const privateReference = {
    full_name: 'Inés Privada QA',
    phone: '+1 202-555-0123',
  };
  const generalProfileInput = {
    profile_name: 'Perfil general QA',
    full_name: 'Martina Peña',
    summary: 'Conservo el texto escrito en el perfil.',
    main_stack: ['TypeScript'],
    experiences: generalExperiences,
    work_references: [publishedReference, privateReference],
  };
  await json(request('POST', '/profiles', owner, {
    request_key: randomUUID(),
    profile: {
      ...generalProfileInput,
      work_references: [{ ...publishedReference, phone: 'Sin teléfono' }],
    },
  }), 400);
  const generalProfile = await json(request('POST', '/profiles', owner, {
    request_key: randomUUID(),
    profile: generalProfileInput,
  }), 201);
  const generalProfilePath = `/profiles/${generalProfile.id}`;
  assert.deepEqual(await json(request('GET', generalProfilePath), 200), generalProfile);
  await json(request('GET', generalProfilePath, other), 404);
  const [savedPublished, savedPrivate] = generalProfile.work_references;
  assert.match(savedPublished.id, /^[a-f0-9-]{36}$/);
  assert.notEqual(savedPublished.id, savedPrivate.id);
  assert.equal(savedPublished.include_in_general_cv, true);
  assert.equal(savedPrivate.include_in_general_cv ?? false, false);
  const profilePage = await json(request('GET', '/profiles'), 200);
  const generalSummary = profilePage.items.find(({ id }) => id === generalProfile.id);
  assert.ok(generalSummary && !('work_references' in generalSummary));
  const fromProfile = '/drafts/from-profile';
  const generalIntent = {
    request_key: randomUUID(),
    profile_id: generalProfile.id,
    profile_revision: generalProfile.revision,
    language: 'en',
  };
  await json(request('POST', fromProfile, null, generalIntent), 401);
  await json(request('POST', fromProfile, unassigned, generalIntent), 403);
  await json(request('POST', fromProfile, other, generalIntent), 404, 'profile_not_found');
  await json(
    request('POST', fromProfile, owner, { ...generalIntent, profile_revision: generalProfile.revision + 1 }),
    409,
    'stale_profile',
  );
  const [general, repeatedGeneral] = await Promise.all([
    json(request('POST', fromProfile, owner, generalIntent), 200),
    json(request('POST', fromProfile, owner, generalIntent), 200),
  ]);
  assert.equal(general.id, repeatedGeneral.id);
  assert.equal(general.profile_id, generalProfile.id);
  assert.equal(general.state, 'ready');
  assert.equal(general.kind, 'profile');
  assert.equal(general.selection, null);
  assert.equal(general.vacancy_title, null);
  assert.equal(general.vacancy_company, null);
  assert.deepEqual(general.draft.requirements, []);
  assert.ok(!JSON.stringify(general.draft).includes(publishedReference.phone));
  await json(
    request('POST', fromProfile, owner, { ...generalIntent, language: 'es' }),
    409,
    'request_key_conflict',
  );
  const generalPdf = await prepare(general.id, 'compact', general.review.revision);
  assert.equal(generalPdf.language, 'en');
  assert.equal(generalPdf.missing_contact, true);
  assert.match(generalPdf.extracted_text, /Professional summary/i);
  for (const text of [generalProfile.summary, 'TypeScript', ...generalExperiences.flatMap(({ highlights }) => highlights)]) {
    assert.ok(generalPdf.extracted_text.includes(text), text);
  }
  const generalBytes = await readPdf(draftPdf(general.id) + '/' + generalPdf.id, generalPdf.sha256);
  const parsedGeneral = await readPdfWithPdfJs(generalBytes);
  assert.equal(generalPdf.page_count, parsedGeneral.pages);
  assert.ok(parsedGeneral.pages > 4 && parsedGeneral.pages <= 12);
  assert.equal(
    normalized(generalPdf.extracted_text).replace(/\s+/gu, ''),
    parsedGeneral.text.replace(/\s+/gu, ''),
  );
  assert.match(parsedGeneral.text, /Professional references/i);
  for (const field of [publishedReference.full_name, publishedReference.relationship, publishedReference.phone])
    assert.ok(parsedGeneral.text.includes(field), field);
  assert.ok(!parsedGeneral.text.includes(privateReference.full_name));
  assert.ok(!parsedGeneral.text.includes(privateReference.phone));
  const suggested = await json(request('GET', nextNumber), 200);
  const namedGeneralInput = { ...bodyFor(generalPdf), name: '  Aplicacio\u0301n principal  ' };
  await json(request('POST', '/versions', owner, { ...namedGeneralInput, name: null }), 400);
  await json(request('POST', '/versions', owner, { ...namedGeneralInput, name: '  ' }), 400);
  const generalVersion = await save(namedGeneralInput);
  assert.equal(generalVersion.name, 'Aplicación principal');
  assert.equal(generalVersion.version_number, suggested.version_number);
  assert.equal(generalVersion.kind, 'profile');
  assert.equal(generalVersion.analysis, null);
  const generalList = await json(request('GET', '/versions'), 200);
  assert.equal(generalList.items.find(({ id }) => id === generalVersion.id)?.kind, 'profile');
  const generalVersionPath = versionPath(generalVersion);
  assert.deepEqual(await json(request('GET', generalVersionPath), 200), generalVersion);
  assert.equal(generalVersion.page_count, parsedGeneral.pages);
  assert.deepEqual(await readPdf(generalVersionPath + '/pdf', generalPdf.sha256), generalBytes);
  await assert.rejects(
    db.transaction(({ queryRunner }) => pdfCapacityMigration.down(queryRunner)),
    /Preserve Nodia CV PDFs with more than four pages before reverting/,
  );
  const modifiedProfile = await json(request('PUT', generalProfilePath, owner, {
    revision: generalProfile.revision,
    profile: {
      ...generalProfileInput,
      work_references: [{ ...savedPublished, include_in_general_cv: false }, savedPrivate],
    },
  }), 200);
  assert.equal(modifiedProfile.work_references[0].id, savedPublished.id);
  assert.equal(modifiedProfile.work_references[0].include_in_general_cv ?? false, false);
  const updatedGeneral = await json(request('POST', fromProfile, owner, {
    ...generalIntent,
    request_key: randomUUID(),
    profile_revision: modifiedProfile.revision,
  }), 200);
  const updatedPdf = await prepare(updatedGeneral.id, 'compact', updatedGeneral.review.revision);
  assert.doesNotMatch(updatedPdf.extracted_text, /Professional references/i);
  assert.ok(!updatedPdf.extracted_text.includes(publishedReference.phone));
  const nextAfterNamedSave = await json(request('GET', nextNumber), 200);
  const historicalTitle = professionalVersion.vacancy_title || professionalVersion.profile_name;
  for (const label of ['Versión', 'Version']) {
    await json(
      request('POST', '/versions', owner, {
        ...bodyFor(updatedPdf),
        name: `${label} ${professionalVersion.version_number} · ${historicalTitle}`,
      }),
      409,
      'version_name_conflict',
    );
  }
  await json(
    request('POST', '/versions', owner, { ...bodyFor(updatedPdf), name: 'APLICACIO\u0301N PRINCIPAL' }),
    409,
    'version_name_conflict',
  );
  await json(
    request('POST', '/versions', owner, { ...bodyFor(generalPdf), name: 'Otro nombre' }),
    409,
    'version_already_saved',
  );
  assert.equal((await json(request('GET', nextNumber), 200)).version_number, nextAfterNamedSave.version_number);

  const candidate = { name: '  CV para desarrollo  ' };
  await json(request('PATCH', generalVersionPath, null, candidate), 401);
  await json(request('PATCH', generalVersionPath, unassigned, candidate), 403);
  await json(request('PATCH', generalVersionPath, other, candidate), 404, 'version_not_found');
  await json(request('PATCH', generalVersionPath, owner, { name: null }), 400);
  await json(request('PATCH', generalVersionPath, owner, { name: 'a\nb' }), 400);
  await json(request('PATCH', generalVersionPath, owner, { name: 'x'.repeat(201) }), 400);
  await json(request('PATCH', generalVersionPath, owner, { ...candidate, template: 'classic' }), 400);
  const renamed = await json(request('PATCH', generalVersionPath, owner, candidate), 200);
  assert.equal(renamed.name, 'CV para desarrollo');
  assert.equal(renamed.id, generalVersion.id);
  assert.equal(renamed.version_number, generalVersion.version_number);
  assert.equal(renamed.template, generalVersion.template);
  assert.deepEqual(await json(request('PATCH', generalVersionPath, owner, candidate), 200), renamed);
  assert.deepEqual(await save(namedGeneralInput), { ...generalVersion, name: renamed.name });
  await json(
    request('POST', '/versions', owner, { ...namedGeneralInput, name: renamed.name }),
    409,
    'idempotency_conflict',
  );
  await json(
    request('PATCH', versionPath(professionalVersion), owner, { name: 'cv PARA DESARROLLO' }),
    409,
    'version_name_conflict',
  );
  assert.deepEqual(await readPdf(generalVersionPath + '/pdf', generalPdf.sha256), generalBytes);
  const nameMigration = new NameNodiaCvVersions1794250000000();
  await assert.rejects(
    db.transaction(({ queryRunner }) => nameMigration.down(queryRunner)),
    /nodiaCv:version_name_rollback_would_lose_data/,
  );

  const previewPath = generalVersionPath + '/preview?template=professional';
  await json(request('GET', previewPath, null), 401);
  await json(request('GET', previewPath, unassigned), 403);
  await json(request('GET', previewPath, other), 404, 'version_not_found');
  await json(request('GET', generalVersionPath + '/preview?template=unknown'), 400);
  const variantReply = await request('GET', previewPath);
  assert.equal(variantReply.headers.get('cache-control'), 'private, no-store');
  const variant = await json(variantReply, 200);
  assert.deepEqual(Object.keys(variant).sort(), [
    'extracted_text', 'format', 'language', 'missing_contact', 'page_count',
    'pdf_base64', 'renderer', 'sha256', 'template',
  ]);
  assert.equal(variant.template, 'professional');
  assert.equal(variant.language, generalVersion.language);
  const alternateBytes = Buffer.from(variant.pdf_base64, 'base64');
  assert.equal(digest(alternateBytes), variant.sha256);
  assert.notEqual(variant.sha256, generalVersion.sha256);
  const alternateDocument = await readPdfWithPdfJs(alternateBytes);
  assert.equal(alternateDocument.pages, variant.page_count);
  assert.ok(alternateDocument.text.includes(publishedReference.phone));
  assert.ok(!alternateDocument.text.includes(privateReference.phone));
  assert.ok(alternateDocument.text.includes(generalExperiences.at(-1).highlights.at(-1)));
  assert.deepEqual(await readPdf(generalVersionPath + '/pdf', generalPdf.sha256), generalBytes);
  assert.deepEqual(await json(request('GET', generalVersionPath), 200), { ...generalVersion, name: renamed.name });
  assert.deepEqual(await json(request('GET', nextNumber), 200), nextAfterNamedSave);

  const generalCopy = await json(
    request('POST', generalVersionPath + '/draft-copy', owner, { request_key: randomUUID() }),
    200,
  );
  assert.equal(generalCopy.kind, 'profile');
  assert.equal(generalCopy.selection, null);
  assert.deepEqual(generalCopy.draft.requirements, []);
  assert.deepEqual(generalCopy.recovery.profile.work_references, [savedPublished]);
  await json(
    request('POST', '/drafts/' + generalCopy.id + '/ai-edits', owner, { ...editRequest, request_key: randomUUID() }),
    409,
    'draft_not_ready',
  );
  const generalCopyPdf = await prepare(generalCopy.id, 'professional', generalCopy.review.revision);
  const lastHighlight = generalExperiences.at(-1).highlights.at(-1);
  assert.ok(generalCopyPdf.extracted_text.includes(lastHighlight));
  assert.ok(generalCopyPdf.extracted_text.includes(publishedReference.phone));
  assert.ok(!generalCopyPdf.extracted_text.includes(privateReference.phone));
  const simultaneousInputs = [
    { ...bodyFor(updatedPdf), name: 'Aprendizaje continuo' },
    { ...bodyFor(generalCopyPdf), name: 'APRENDIZAJE CONTINUO' },
  ];
  const simultaneousReplies = await Promise.all(
    simultaneousInputs.map((input) => request('POST', '/versions', owner, input)),
  );
  assert.deepEqual(simultaneousReplies.map(({ status }) => status).sort(), [201, 409]);
  const simultaneousRejected = simultaneousReplies.findIndex(({ status }) => status === 409);
  const simultaneousSaved = 1 - simultaneousRejected;
  await json(simultaneousReplies[simultaneousRejected], 409, 'version_name_conflict');
  const concurrentVersion = await json(simultaneousReplies[simultaneousSaved], 201);
  assert.equal(concurrentVersion.kind, 'profile');
  assert.equal(concurrentVersion.version_number, nextAfterNamedSave.version_number);
  const retried = await save({ ...simultaneousInputs[simultaneousRejected], name: 'Segundo contenido' });
  assert.equal(retried.kind, 'profile');
  assert.equal(retried.version_number, concurrentVersion.version_number + 1);
  const separateProfile = await json(request('POST', '/profiles', other, {
    request_key: randomUUID(),
    profile: {
      profile_name: 'Perfil personal QA',
      full_name: 'Otro perfil sintético',
      summary: 'Experiencia comprobada en un laboratorio.',
    },
  }), 201);
  const separateDraft = await json(request('POST', fromProfile, other, {
    request_key: randomUUID(),
    profile_id: separateProfile.id,
    profile_revision: separateProfile.revision,
    language: 'es',
  }), 200);
  const separatePdf = await json(request('POST', draftPdf(separateDraft.id), other, {
    revision: separateDraft.review.revision,
    template: 'classic',
  }), 200);
  const sameNameOtherOwner = await json(request('POST', '/versions', other, {
    ...bodyFor(separatePdf),
    name: renamed.name,
  }), 201);
  assert.equal(sameNameOtherOwner.name, renamed.name);
  assert.equal(sameNameOtherOwner.version_number, 1);
  assert.deepEqual(await json(request('GET', nextNumber, other), 200), { version_number: 2 });
  await assert.rejects(
    db.transaction(({ queryRunner }) => profileDraftMigration.down(queryRunner)),
    /Preserve Nodia CV profile drafts and versions before reverting/,
  );

  const syntheticEs = {
    profile_name: 'CV de idiomas QA',
    full_name: 'Nicolás Prado',
    professional_title: 'Ingeniero de software',
    summary: 'Diseño sistemas web verificables.',
    contact: { email: 'nico@example.invalid', phone: '+1 (202) 555-0111', whatsapp_enabled: false },
  };
  const syntheticEn = {
    professional_title: 'Software engineer',
    summary: 'I design verifiable web systems.',
    main_stack: ['SQLite'],
    experiences: [{ company: 'North Studio', position: 'Platform Engineer', technologies: ['Terraform'] }],
    projects: [{ name: 'Volunteer Portal', technologies: ['Svelte'] }],
    contact: {
      email: 'nico@example.invalid', phone: '+1 (202) 555-0111', whatsapp_enabled: true,
      github_url: 'https://github.com/visibility-fixture',
      portfolio_url: 'https://example.invalid/visibility-fixture',
    },
  };
  const localizedProfile = await json(request('POST', '/profiles', owner, {
    request_key: randomUUID(),
    profile: {
      ...syntheticEs,
      content_language: 'es',
      translations: { en: syntheticEn },
    },
  }), 201);
  const privateHeadline = 'LinkedIn private fixture marker';
  const linkedIn = await json(request('PUT', `/profiles/${localizedProfile.id}/linkedin-content`, owner, {
    expected_revision: 0,
    expected_profile_revision: localizedProfile.revision,
    variants: { en: { headline: privateHeadline, about: 'Private LinkedIn about' } },
    reviewed_languages: [],
  }), 200);
  assert.equal(linkedIn.variants.en.headline, privateHeadline);
  const versionArtifacts = [];
  for (const language of ['es', 'en']) {
    const draft = await json(request('POST', fromProfile, owner, {
      request_key: randomUUID(),
      profile_id: localizedProfile.id,
      profile_revision: localizedProfile.revision,
      language,
    }), 200);
    versionArtifacts.push(await prepare(draft.id, 'classic', draft.review.revision));
  }
  const [pdfEs, pdfEn] = versionArtifacts;
  const { request_key: _, ...alternate } = bodyFor(pdfEn);
  const dualSave = { ...bodyFor(pdfEs), name: 'Versión de idiomas QA', alternate };
  await json(request('POST', '/versions', owner, {
    ...dualSave,
    alternate: { ...alternate, sha256: '0'.repeat(64) },
  }), 409, 'pdf_stale');
  const bilingual = await save(dualSave);
  const bilingualPath = versionPath(bilingual);
  assert.deepEqual(await save(dualSave), bilingual);
  assert.deepEqual(bilingual.available_languages, ['es', 'en']);
  assert.equal(bilingual.alternate_sha256, pdfEn.sha256);
  assert.equal(bilingual.public_slug, null);
  const editEnglishPath = bilingualPath + '/content';
  const english = await json(request('GET', editEnglishPath + '?language=en'), 200);
  assert.match(english.markdown, /I design verifiable web systems/);
  const spanish = await json(request('GET', bilingualPath + '?language=es'), 200);
  assert.equal(spanish.sha256, pdfEs.sha256);
  assert.equal((await json(request('GET', bilingualPath + '?language=en'), 200)).sha256, pdfEn.sha256);

  const publicationPath = bilingualPath + '/publication';
  const turnOn = { published: true, content_revision: bilingual.content_revision };
  await json(request('PATCH', publicationPath, null, turnOn), 401);
  await json(request('PATCH', publicationPath, other, turnOn), 404, 'version_not_found');
  await json(request('GET', '/public/' + bilingual.id, null), 404, 'version_not_found');
  const localizedPublication = await json(request('PATCH', publicationPath, owner, turnOn), 200);
  assert.notEqual(localizedPublication.public_slug, bilingual.id);
  assert.ok(localizedPublication.published_at);
  const publicPath = '/public/' + localizedPublication.public_slug;
  const publicEn = await json(request('GET', publicPath + '?language=en', null), 200);
  assert.deepEqual(Object.keys(publicEn).sort(), ['available_languages', 'document', 'language', 'markdown', 'template', 'whatsapp_phone']);
  assert.equal(publicEn.language, 'en');
  assert.equal(publicEn.whatsapp_phone, '+12025550111');
  assert.deepEqual(publicEn.available_languages, ['es', 'en']);
  assert.match(publicEn.markdown, /I design verifiable web systems/);
  const publicVisibilityValues = /SQLite|Terraform|Svelte|visibility-fixture/g;
  assert.deepEqual(new Set(publicEn.markdown.match(publicVisibilityValues)), new Set([
    'SQLite', 'Terraform', 'Svelte', 'visibility-fixture',
  ]));
  assert.doesNotMatch(JSON.stringify(publicEn), /Diseño sistemas|profile_id|snapshot|owner_user_id|whatsapp_enabled/);
  const publicEs = await json(request('GET', publicPath + '?language=es', null), 200);
  assert.equal(Object.hasOwn(publicEs, 'whatsapp_phone'), false);
  assert.equal(JSON.stringify(publicEn).includes(privateHeadline), false);
  const publicEnglishPdf = await readPdf(publicPath + '/pdf?language=en&template=classic', pdfEn.sha256, null);
  assert.equal((await readPdfWithPdfJs(publicEnglishPdf)).text.includes(privateHeadline), false);

  const changedText = 'I improve public and private platform reliability.';
  const updateEnglish = { content_revision: bilingual.content_revision, language: 'en',
    markdown: '# Nicolás Prado\n\n**Software engineer**\n\nnico@example.invalid · +1 (212) 555-0111\n\n## Summary\n\n'
      + changedText + '\n\n[Portfolio](https://example.invalid/cv)',
  };
  await json(request('PATCH', editEnglishPath, other, updateEnglish), 404, 'version_not_found');
  const changed = await json(request('PATCH', editEnglishPath, owner, updateEnglish), 200);
  assert.equal(changed.public_slug, localizedPublication.public_slug);
  assert.equal(changed.content_revision, bilingual.content_revision + 1);
  assert.equal(changed.language, 'en');
  assert.notEqual(changed.sha256, pdfEn.sha256);
  assert.equal((await json(request('GET', bilingualPath + '?language=es'), 200)).sha256, pdfEs.sha256);
  await json(request('POST', '/versions', owner, dualSave), 409, 'stale_version');
  await json(request('POST', '/versions', owner, { ...dualSave, request_key: randomUUID() }), 409, 'stale_version');
  assert.match(changed.extracted_text, /I improve public and private platform reliability/);
  await json(request('PATCH', editEnglishPath, owner, updateEnglish), 409, 'stale_version');
  assert.equal((await json(request('GET', editEnglishPath + '?language=en'), 200)).markdown, updateEnglish.markdown);
  const editedPublic = await json(request('GET', publicPath + '?language=en', null), 200);
  assert.equal(Object.hasOwn(editedPublic, 'whatsapp_phone'), false);
  assert.ok(editedPublic.document.blocks.some(({ text }) => text === changedText));
  assert.ok(editedPublic.document.blocks.some(({ url }) => url === 'https://example.invalid/cv'));
  assert.match((await json(request('GET', publicPath, null), 200)).markdown, /Diseño sistemas/);
  await readPdf(publicPath + '/pdf?language=en', changed.sha256, null);
  const alternatePublic = await request('GET', publicPath + '/pdf?language=en&template=editorial', null);
  assert.equal(alternatePublic.status, 200);
  const alternatePublicBytes = Buffer.from(await alternatePublic.arrayBuffer());
  assert.equal(digest(alternatePublicBytes), alternatePublic.headers.get('x-content-sha256'));
  assert.notEqual(digest(alternatePublicBytes), changed.sha256);
  const alternatePublicDocument = await readPdfWithPdfJs(alternatePublicBytes);
  assert.ok(alternatePublicDocument.text.includes(changedText));
  assert.ok(alternatePublicDocument.links.includes('https://example.invalid/cv'));

  const duplicateKey = { request_key: randomUUID() };
  const duplicated = await json(request('POST', bilingualPath + '/duplicate', owner, duplicateKey), 201);
  assert.deepEqual(await json(request('POST', bilingualPath + '/duplicate', owner, duplicateKey), 201), duplicated);
  assert.notEqual(duplicated.id, bilingual.id);
  assert.deepEqual(duplicated.available_languages, bilingual.available_languages);
  assert.equal(duplicated.public_slug, null);
  assert.equal(duplicated.published_at, null);
  const duplicatedEn = await json(request('GET', versionPath(duplicated) + '?language=en'), 200);
  assert.equal(duplicatedEn.sha256, changed.sha256);

  const profileUpdatePath = '/profiles/' + localizedProfile.id;
  const monolingual = await json(request('PUT', profileUpdatePath, owner, {
    revision: localizedProfile.revision,
    profile: {
      ...syntheticEn,
      include_main_stack: false,
      contact: { ...syntheticEn.contact, include_github_url: false, include_portfolio_url: false },
      experiences: localizedProfile.translations.en.experiences.map((entry) => ({ ...entry, include_technologies: false })),
      projects: localizedProfile.translations.en.projects.map((entry) => ({ ...entry, include_technologies: false })),
      profile_name: syntheticEs.profile_name,
      full_name: syntheticEs.full_name,
      content_language: 'en',
      summary: 'The source profile now has only English.',
    },
  }), 200);
  assert.equal(monolingual.include_main_stack, false);
  assert.deepEqual(monolingual.main_stack, syntheticEn.main_stack);
  assert.equal(monolingual.contact.github_url, syntheticEn.contact.github_url);
  assert.equal(monolingual.contact.portfolio_url, syntheticEn.contact.portfolio_url);
  assert.deepEqual(monolingual.experiences[0].technologies, syntheticEn.experiences[0].technologies);
  assert.deepEqual(monolingual.projects[0].technologies, syntheticEn.projects[0].technologies);
  const syncPath = bilingualPath + '/sync';
  const synced = await json(request('POST', syncPath, owner, { content_revision: changed.content_revision }), 200);
  assert.equal(synced.id, bilingual.id);
  assert.equal(synced.name, bilingual.name);
  assert.equal(synced.template, bilingual.template);
  assert.equal(synced.public_slug, localizedPublication.public_slug);
  assert.deepEqual(synced.available_languages, ['en']);
  await json(request('POST', '/versions', owner, dualSave), 409, 'stale_version');
  assert.ok(new Date(synced.synced_at) >= new Date(bilingual.synced_at));
  const syncedPublic = await json(request('GET', publicPath, null), 200);
  assert.deepEqual(syncedPublic.available_languages, ['en']);
  assert.equal(syncedPublic.whatsapp_phone, '+12025550111');
  assert.match(syncedPublic.markdown, /source profile now has only English/);
  assert.match(syncedPublic.markdown, /North Studio[\s\S]*Volunteer Portal/);
  assert.doesNotMatch(JSON.stringify(syncedPublic), publicVisibilityValues);
  assert.doesNotMatch(synced.extracted_text, publicVisibilityValues);
  const syncedPublicPdf = await readPdf(publicPath + '/pdf?language=en', synced.sha256, null);
  const publicPdfContent = await readPdfWithPdfJs(syncedPublicPdf);
  assert.doesNotMatch(publicPdfContent.text + publicPdfContent.links.join(' '), publicVisibilityValues);
  await json(request('GET', publicPath + '?language=es', null), 404, 'version_language_not_found');

  await json(request('PUT', profileUpdatePath, owner, {
    revision: monolingual.revision,
    profile: {
      ...syntheticEn,
      include_main_stack: true,
      contact: { ...syntheticEn.contact, whatsapp_enabled: false, include_github_url: true, include_portfolio_url: true },
      experiences: monolingual.experiences.map((entry) => ({ ...entry, include_technologies: true })),
      projects: monolingual.projects.map((entry) => ({ ...entry, include_technologies: true })),
      profile_name: syntheticEs.profile_name,
      full_name: syntheticEs.full_name,
      content_language: 'en',
      translations: {
        es: { summary: 'La versión en español vuelve al mismo enlace.' },
      },
    },
  }), 200);
  const syncedAgain = await json(request('POST', syncPath, owner, { content_revision: synced.content_revision }), 200);
  assert.deepEqual(syncedAgain.available_languages, ['en', 'es']);
  const restoredEs = await json(request('GET', publicPath + '?language=es', null), 200);
  assert.match(restoredEs.markdown, /vuelve al mismo enlace/);
  const optedOut = await json(request('GET', publicPath + '?language=en', null), 200);
  assert.match(optedOut.markdown, /555-0111/);
  assert.deepEqual(new Set(optedOut.markdown.match(publicVisibilityValues)), new Set([
    'SQLite', 'Terraform', 'Svelte', 'visibility-fixture',
  ]));
  assert.equal(Object.hasOwn(optedOut, 'whatsapp_phone'), false);
  const off = await json(request('PATCH', publicationPath, owner, {
    published: false, content_revision: syncedAgain.content_revision,
  }), 200);
  assert.equal(off.published_at, null);
  assert.equal(off.public_slug, localizedPublication.public_slug);
  await json(request('GET', publicPath, null), 404, 'version_not_found');
  await json(request('GET', publicPath + '/pdf', null), 404, 'version_not_found');
  const republished = await json(request('PATCH', publicationPath, owner, {
    published: true, content_revision: syncedAgain.content_revision,
  }), 200);
  assert.equal(republished.public_slug, localizedPublication.public_slug);

  const offerVersion = await json(request('GET', versionPath(professionalVersion)), 200);
  const offerPath = versionPath(offerVersion);
  await json(request('POST', offerPath + '/sync', owner, {
    content_revision: offerVersion.content_revision,
  }), 409, 'version_not_general');
  const offerPublished = await json(request('PATCH', offerPath + '/publication', owner, {
    published: true, content_revision: offerVersion.content_revision,
  }), 200);
  const offerPublicPath = '/public/' + offerPublished.public_slug;
  const publicOffer = await json(request('GET', offerPublicPath, null), 200);
  assert.equal(publicOffer.language, offerVersion.language);
  assert.doesNotMatch(JSON.stringify(publicOffer), /offer_sha256|requirements|technology_options/);
  const offerCopy = await json(request('POST', offerPath + '/draft-copy', owner, {
    request_key: randomUUID(), language: offerVersion.language,
  }), 200);
  const offerPdf = await prepare(offerCopy.id, offerVersion.template, offerCopy.review.revision);
  const replaceInput = { ...bodyFor(offerPdf), content_revision: offerVersion.content_revision };
  const replaced = await json(request('POST', offerPath + '/replace', owner, replaceInput), 200);
  assert.equal(replaced.id, offerVersion.id);
  assert.equal(replaced.public_slug, offerPublished.public_slug);
  assert.equal(replaced.content_revision, offerVersion.content_revision + 1);
  assert.equal(replaced.sha256, offerPdf.sha256);
  assert.deepEqual(await json(request('POST', offerPath + '/replace', owner, replaceInput), 200), replaced);
  await readPdf(offerPublicPath + '/pdf', offerPdf.sha256, null);
  const localizationMigration = new LocalizeAndPublishNodiaCvVersions1794550000000();
  await assert.rejects(
    db.transaction(({ queryRunner }) => localizationMigration.down(queryRunner)),
    /Preserve localized Nodia CV content and publication addresses before reverting/,
  );

  await db.query(
    'UPDATE user_modules SET is_active=false WHERE user_id=$1 AND module_id=$2',
    [owner, cvModule],
  );
  await json(request('GET', versionPath(first) + '/pdf'), 403);
  await json(request('GET', publicPath + '?language=es', null), 404, 'version_not_found');
  await json(request('GET', publicPath + '/pdf', null), 404, 'version_not_found');
  await json(request('GET', publicPath + '/pdf?template=editorial', null), 404, 'version_not_found');
  await db.query(
    'UPDATE user_modules SET is_active=true WHERE user_id=$1 AND module_id=$2',
    [owner, cvModule],
  );
  const restoredPublication = await json(request('GET', publicPath, null), 200);
  assert.deepEqual(restoredPublication.available_languages, ['en', 'es']);
  await readPdf(offerPublicPath + '/pdf', offerPdf.sha256, null);
  await db.query(
    'UPDATE auth_sessions SET revoked_at=now() WHERE public_id=$1',
    [sessions.get(owner)],
  );
  await json(request('GET', versionPath(first) + '/pdf'), 401);
  assert.equal(providerCalls, 0);
  const [{ ledger }] = await db.query(
    "SELECT count(*)::int AS ledger FROM ai_generation_operations WHERE owner_kind='cv'",
  );
  assert.equal(ledger, 0);
  console.log(
    JSON.stringify({
      suite: 'Nodia CV PDF and versions integration',
      migrations: migrations.length,
      variants: [...matrix, professional].map(
        ({ language, template, page_count, sha256 }) => ({
          language,
          template,
          page_count,
          sha256,
        }),
      ),
      verifiedVersions: [
        first.version_number,
        second.version_number,
        third.version_number,
        professionalVersion.version_number,
        generalVersion.version_number,
      ],
      generalPdf: { page_count: generalPdf.page_count, sha256: generalPdf.sha256 },
      providerCalls,
    }),
  );
} finally {
  if (app) await app.close();
  if (db.isInitialized) await db.destroy();
}
