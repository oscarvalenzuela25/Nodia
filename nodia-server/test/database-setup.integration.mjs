// Real compiled cases and PostgreSQL16; no configured DB, Redis, AI accounts or storage.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { DataSource } from 'typeorm';
import { verifyMarketListsUpgrade } from './fixtures/market-lists-upgrade.fixture.mjs';

// Isolate config before compiled application imports; never load the workspace .env.
process.env.DOTENV_CONFIG_PATH =
  process.platform === 'win32' ? 'NUL' : '/dev/null';
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_STORAGE = 'memory';
process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL = 'synthetic-owner@example.com';
const { SeedAuthUseCase } =
  await import('../dist/auth/use-case/seed-auth.use-case.js');
const { TranslationService } =
  await import('../dist/translation/translation.service.js');
const { Translation } =
  await import('../dist/translation/entities/translation.entity.js');
const { envs } = await import('../dist/config/envs.config.js');
const { InitialCoreSchema1789257400000 } =
  await import('../dist/migrations/1789257400000-InitialCoreSchema.js');
const { InitialBusinessAiSchema1789257500000 } =
  await import('../dist/migrations/1789257500000-InitialBusinessAiSchema.js');

const container = `nodia_database_setup_${process.pid}_${randomBytes(4).toString('hex')}`;
const password = randomBytes(20).toString('hex');
const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const connections = [];
let started = false,
  checks = 0;
function check(value, message) {
  assert.ok(value, message);
  checks++;
}
const noCache = { async delByPattern() {} };

async function verifyAgenticModelRotation(db) {
  const { RotateCuratedAgenticModels1794610000000: Rotation } =
    await import('../dist/migrations/1794610000000-RotateCuratedAgenticModels.js');
  const runner = db.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    const helium = 'gemini-helium-medium';
    const hydrogen = 'gemini-4-hydrogen-medium';
    const neon = 'gemini-4-neon-medium';
    const luna = 'gpt-6-luna';
    const oldSol = 'gpt-6.1-sol';
    const terra = 'gpt-6.1-terra';
    const sol = 'gpt-6.2-sol';
    const api = { selected_model: 'fixture-api-selection', fixture: true };
    const rows = [
      ['gemini', 'agentic', { api_key: api, agentic: {
        allowed_model_ids: [hydrogen, neon, helium],
        selected_model: hydrogen, ocr_focus_model: hydrogen,
        available_models: [{ id: hydrogen, capabilities: ['old-capability'] }, { id: neon }],
        thinking_level: 'medium', thinking_levels: { [hydrogen]: 'medium', [neon]: 'medium' },
      } }],
      ['openai', 'agentic', { agentic: {
        selected_model: oldSol, ocr_model: luna,
        available_models: [{ id: luna }, { id: terra }, { id: oldSol }, {
          id: sol, supportedReasoningEfforts: ['medium', 'high'],
        }],
        thinking_level: 'medium', thinking_levels: { [sol]: 'high', [luna]: 'low' },
      } }],
      ['openai', 'agentic', { agentic: {
        selected_model: oldSol,
        available_models: [{ id: sol, supportedReasoningEfforts: ['medium', 'high'] }],
        thinking_level: 'high', thinking_levels: { [sol]: null },
      } }],
      ['openai', 'agentic', { agentic: {
        selected_model: oldSol,
        available_models: [{ id: sol, supportedReasoningEfforts: ['medium', 'high'] }],
        thinking_level: 'high', thinking_levels: { [oldSol]: 'medium' },
      } }],
      ['gemini', 'api_key', api],
    ];
    for (const [key] of rows) {
      await runner.query(`INSERT INTO ai_provider_catalog (key, name)
        VALUES ($1, $1) ON CONFLICT (key) DO NOTHING`, [key]);
    }
    const names = rows.map(([key, mode], index) => `fixture-rotation-${key}-${mode}-${index}`);
    for (const [index, [key, mode, fields]] of rows.entries()) {
      await runner.query(`INSERT INTO ai_providers (catalog_id, name, default_mode, use_agentic, use_api_key, fields)
        SELECT id, $2, $3, $4, $5, $6::jsonb FROM ai_provider_catalog WHERE key = $1`,
      [key, names[index], mode, mode === 'agentic', mode === 'api_key', JSON.stringify(fields)]);
    }
    const snapshot = () => runner.query(`SELECT fields FROM ai_providers WHERE name = ANY($1::text[]) ORDER BY id`, [names]);
    const rotation = new Rotation();
    await rotation.up(runner);
    const rotated = await snapshot();
    const [gemini, gpt, explicitNull, priorEffort, apiOnly] = rotated.map(row => row.fields);
    assert.deepEqual(gemini.agentic.allowed_model_ids, [helium, neon]);
    assert.equal(gemini.agentic.selected_model, helium);
    assert.equal(gemini.agentic.ocr_focus_model, null);
    assert.deepEqual(gemini.agentic.thinking_levels, { [neon]: 'medium', [helium]: 'medium' });
    assert.deepEqual(gemini.agentic.available_models.find(model => model.id === helium),
      { id: helium, name: 'Gemini Helium (Medium)', displayName: 'Gemini Helium (Medium)' });
    assert.equal(gemini.agentic.available_models.some(model => model.id === hydrogen), false);
    assert.deepEqual(gemini.api_key, api);
    assert.deepEqual(apiOnly, api);
    assert.deepEqual(gpt.agentic.allowed_model_ids, [terra, sol]);
    assert.deepEqual(gpt.agentic.available_models.map(model => model.id), [terra, sol]);
    assert.equal(gpt.agentic.selected_model, sol);
    assert.equal(gpt.agentic.thinking_level, 'high');
    assert.equal(gpt.agentic.ocr_model, null);
    assert.deepEqual(explicitNull.agentic.thinking_levels, { [sol]: null });
    assert.equal(Object.hasOwn(explicitNull.agentic, 'thinking_level'), false);
    assert.equal(priorEffort.agentic.thinking_level, 'medium');
    assert.deepEqual(priorEffort.agentic.thinking_levels, { [sol]: 'medium' });
    await rotation.up(runner);
    assert.deepEqual(await snapshot(), rotated);
    check(true, 'Agentic model rotation keeps modes independent and is idempotent on existing rows');
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
  }
}

try {
  docker(
    'run',
    '-d',
    '--rm',
    '--name',
    container,
    '-e',
    'POSTGRES_USER=install_test',
    '-e',
    `POSTGRES_PASSWORD=${password}`,
    '-e',
    'POSTGRES_DB=install_test',
    '-p',
    '127.0.0.1::5432',
    'postgres:16-alpine',
  );
  started = true;
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      docker(
        'exec',
        container,
        'pg_isready',
        '-h',
        '127.0.0.1',
        '-U',
        'install_test',
      );
      break;
    } catch (error) {
      if (attempt === 79) throw error;
      await delay(250);
    }
  }
  const options = {
    type: 'postgres',
    host: '127.0.0.1',
    port: Number(docker('port', container, '5432/tcp').split(':').at(-1)),
    username: 'install_test',
    password,
    database: 'install_test',
    synchronize: false,
    logging: false,
    entities: [
      fileURLToPath(new URL('../dist/**/*.entity.js', import.meta.url)),
    ],
    migrations: [
      fileURLToPath(new URL('../dist/migrations/*.js', import.meta.url)),
    ],
  };
  const db = new DataSource(options);
  connections.push(db);
  await db.initialize();
  const executed = await db.runMigrations();
  check(
    executed.length === db.migrations.length,
    'Every registered migration installs on a truly empty database',
  );
  check(
    (await db.runMigrations()).length === 0,
    'A repeated migration run is inert',
  );
  await verifyAgenticModelRotation(db);
  // Exercise alias expansion against legacy rows in a separate role/database,
  // reusing only this fixture's owned disposable PostgreSQL container.
  const { verifyProductAliases } = await import('./product-alias.integration.mjs');
  const { AddProductAlias1793660000000: AliasMigration } = await import('../dist/migrations/1793660000000-AddProductAlias.js');
  const { applyProductLookupFilters } = await import('../dist/product/product-lookup-filters.js');
  const { normalizeProductAlias } = await import('../dist/product/product-alias.js');
  const { productSnapshot } = await import('../dist/product/product-catalog.js');
  assert.match(password, /^[a-f0-9]{40}$/);
  await db.query(`CREATE ROLE product_alias_test LOGIN PASSWORD '${password}'`);
  await db.query('CREATE DATABASE product_alias_test OWNER product_alias_test');
  const aliasDb = new DataSource({ ...options, username: 'product_alias_test', database: 'product_alias_test', entities: [], migrations: [] });
  connections.push(aliasDb);
  await aliasDb.initialize();
  const aliases = await verifyProductAliases(aliasDb, { Migration: AliasMigration,
    applyFilters: applyProductLookupFilters, normalizeAlias: normalizeProductAlias, productSnapshot });
  check(aliases.status === 'passed' && aliases.checks.length === 5,
    'Product alias migration, search, identifier completeness and snapshots pass on disposable PostgreSQL');
  const columns = await db.query(`SELECT table_name,column_name
    FROM information_schema.columns WHERE table_schema='public'`);
  for (const metadata of db.entityMetadatas) {
    const tableColumns = columns.filter(({ table_name }) => table_name === metadata.tableName);
    assert.ok(tableColumns.length > 0, `Missing entity table: ${metadata.tableName}`);
    for (const column of metadata.columns.filter(
      ({ isVirtualProperty }) => !isVirtualProperty,
    )) {
      assert.ok(
        tableColumns.some(({ column_name }) => column_name === column.databaseName),
        `Missing column: ${metadata.tableName}.${column.databaseName}`,
      );
    }
  }
  check(
    db.entityMetadatas.length > 0,
    'Every registered entity table and its persisted columns exist',
  );
  await verifyMarketListsUpgrade(db, options, check);
  const [initial] =
    await db.query(`SELECT (SELECT count(*)::int FROM roles WHERE key='super_admin') AS roles,
    (SELECT count(*)::int FROM users) AS users,
    (SELECT count(*)::int FROM ai_api_keys) AS keys,(SELECT count(*)::int FROM ai_providers) AS connections`);
  check(
    initial.roles === 1 &&
      initial.users === 0 &&
      initial.keys === 0 &&
      initial.connections === 0,
    'Migrations create Core defaults but never accounts or credentials',
  );
  assert.deepEqual(
    await db.query('SELECT key FROM module_groups ORDER BY key'),
    [{ key: 'general_settings' }, { key: 'tools' }],
    'Full installation preserves the Core group and registers the NodiaAI navigation group',
  );
  checks++;
  assert.deepEqual(
    await db.query(`SELECT m.key,g.key AS group_key FROM modules m
      JOIN module_groups g ON g.id=m.module_group_id ORDER BY m.key`),
    [
      { key: 'actions', group_key: 'general_settings' },
      { key: 'ecommerce_settings', group_key: 'general_settings' },
      { key: 'modules', group_key: 'general_settings' },
      { key: 'nodia_ai', group_key: 'tools' },
      { key: 'roles', group_key: 'general_settings' },
      { key: 'users', group_key: 'general_settings' },
    ],
    'Migrations register the four Core identities, Ecommerce Settings and NodiaAI',
  );
  checks++;
  const catalog = await db.query(
    'SELECT key,can_use_api_key,can_use_agentic FROM ai_provider_catalog ORDER BY key',
  );
  check(
    catalog.length === 17 &&
      ['gemini', 'openai', 'anthropic', 'mistral', 'moonshot'].every((key) =>
        catalog.some((value) => value.key === key),
      ),
    'Catalog preserves16 providers and adds Kimi',
  );
  const kimi = catalog.find((value) => value.key === 'moonshot');
  const openai = catalog.find((value) => value.key === 'openai');
  check(
    !kimi.can_use_api_key &&
      !kimi.can_use_agentic &&
      openai.can_use_api_key &&
      openai.can_use_agentic,
    'Catalog does not invent Kimi integrations or change OpenAI modes',
  );
  const seed = () =>
    new SeedAuthUseCase(
      db,
      new TranslationService(db.getRepository(Translation)),
      noCache,
    );
  const [first, concurrent] = await Promise.all([
    seed().bootstrap(),
    seed().bootstrap(),
  ]);
  check(
    first.super_admin_email === concurrent.super_admin_email,
    'Concurrent bootstrap for the same identity is idempotent',
  );
  const [counts] =
    await db.query(`SELECT (SELECT count(*)::int FROM users) AS users,
    (SELECT count(*)::int FROM user_roles) AS roles,(SELECT count(*)::int FROM user_modules) AS modules`);
  check(
    counts.users === 1 && counts.roles === 1 && counts.modules === 4,
    'Exactly one administrator and its five relationships exist',
  );
  await assert.rejects(
    db.query(
      "INSERT INTO user_roles(user_id,role_id) SELECT -1,id FROM roles WHERE key='super_admin'",
    ),
    (error) => error.code === '23503',
  );
  checks++;
  await assert.rejects(
    db.query(
      'INSERT INTO user_modules(user_id,module_id) SELECT user_id,-1 FROM user_modules LIMIT 1',
    ),
    (error) => error.code === '23503',
  );
  checks++;
  await assert.rejects(
    db.query(
      'INSERT INTO user_modules(user_id,module_id) SELECT user_id,module_id FROM user_modules LIMIT 1',
    ),
    (error) => error.code === '23505',
  );
  checks++;
  assert.deepEqual(
    await db.query(`SELECT m.key FROM user_modules um JOIN modules m ON m.id=um.module_id
      JOIN module_groups g ON g.id=m.module_group_id
      WHERE um.is_active AND m.is_active AND g.is_active AND g.key='general_settings'
      ORDER BY m.key`),
    [{ key: 'actions' }, { key: 'modules' }, { key: 'roles' }, { key: 'users' }],
    'Bootstrap assigns exactly the four active Core identities',
  );
  checks++;
  envs.BOOTSTRAP_SUPER_ADMIN_EMAIL = 'another-owner@example.com';
  await assert.rejects(seed().bootstrap(), /cannot replace or promote/);
  checks++;
  check(
    (await db.query('SELECT count(*)::int AS count FROM users'))[0].count === 1,
    'Changing the environment cannot add another administrator',
  );
  envs.BOOTSTRAP_SUPER_ADMIN_EMAIL = '';
  await assert.rejects(seed().bootstrap(), /BOOTSTRAP_SUPER_ADMIN_EMAIL/);
  checks++;

  // Adoption is scoped to a complete baseline-era schema. Removing ledger rows
  // from today's evolved schema is not a supported reconciliation procedure.
  await db.query('CREATE DATABASE baseline_era');
  const baseline = new DataSource({
    ...options,
    database: 'baseline_era',
    entities: [],
    migrations: [InitialCoreSchema1789257400000, InitialBusinessAiSchema1789257500000],
  });
  connections.push(baseline);
  await baseline.initialize();
  const baselineRunner = baseline.createQueryRunner();
  await baselineRunner.startTransaction();
  try {
    await new InitialCoreSchema1789257400000().up(baselineRunner);
    await new InitialBusinessAiSchema1789257500000().up(baselineRunner);
    await baselineRunner.commitTransaction();
  } catch (error) {
    await baselineRunner.rollbackTransaction();
    throw error;
  } finally {
    await baselineRunner.release();
  }
  await baseline.query(
    "INSERT INTO users(email,name,is_active) VALUES('synthetic-legacy@example.invalid','Preserved baseline-era user',false)",
  );
  const baselineUsersBefore = await baseline.query('SELECT * FROM users ORDER BY id');
  const baselineTables = () => baseline.query(`SELECT c.oid::text,c.relname FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r' AND c.relname<>'migrations' ORDER BY c.relname`);
  const baselineTablesBefore = await baselineTables();
  assert.deepEqual(
    (await baseline.runMigrations()).map(migration => migration.name),
    ['InitialCoreSchema1789257400000', 'InitialBusinessAiSchema1789257500000'],
    'A complete baseline-era schema records exactly its two unrecorded baselines',
  );
  checks++;
  check(
    (await baseline.runMigrations()).length === 0,
    'Recorded baseline-era adoption is idempotent',
  );
  assert.deepEqual(
    await baselineTables(),
    baselineTablesBefore,
    'Adopting a baseline-era schema preserves domain table identities',
  );
  checks++;
  assert.deepEqual(
    await baseline.query('SELECT * FROM users ORDER BY id'),
    baselineUsersBefore,
    'Adopting a baseline-era schema preserves existing user fields and activity',
  );
  checks++;

  // Core stands on its own, without Business/AI schemas or entities.
  await db.query('CREATE DATABASE core_only');
  const core = new DataSource({
    ...options,
    database: 'core_only',
    entities: [],
    migrations: [],
  });
  connections.push(core);
  await core.initialize();
  const coreRunner = core.createQueryRunner();
  await coreRunner.startTransaction();
  await new InitialCoreSchema1789257400000().up(coreRunner);
  await coreRunner.commitTransaction();
  await coreRunner.release();
  check(
    (
      await core.query(
        `SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='public'`,
      )
    )[0].count === 9,
    'Reusable Core creates only its nine tables',
  );
  check(
    (await core.query('SELECT count(*)::int AS count FROM translations'))[0]
      .count === 12,
    'Core translations initialize both languages',
  );
  await assert.rejects(
    new InitialCoreSchema1789257400000().down(),
    /verified backup/,
  );
  checks++;

  await db.query('CREATE DATABASE rollback_test');
  const rollback = new DataSource({ ...options, database: 'rollback_test' });
  connections.push(rollback);
  await rollback.initialize();
  await rollback.runMigrations();
  await rollback.query(
    "UPDATE translations SET value='synthetic different label' WHERE source_entity='roles'",
  );
  await rollback.query(
    "UPDATE roles SET is_active=false WHERE key='super_admin'",
  );
  await rollback.query(
    `CREATE FUNCTION fail_translation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic translation failure'; END $$`,
  );
  await rollback.query(
    `CREATE TRIGGER fail_translation BEFORE INSERT OR UPDATE ON translations FOR EACH ROW EXECUTE FUNCTION fail_translation()`,
  );
  envs.BOOTSTRAP_SUPER_ADMIN_EMAIL = 'rollback-owner@example.com';
  const failed = new SeedAuthUseCase(
    rollback,
    new TranslationService(rollback.getRepository(Translation)),
    noCache,
  );
  await assert.rejects(failed.bootstrap(), /synthetic translation failure/);
  checks++;
  check(
    (await rollback.query('SELECT count(*)::int AS count FROM users'))[0]
      .count === 0,
    'Translation failure rolls back the whole bootstrap',
  );
  check(
    (
      await rollback.query(
        "SELECT is_active FROM roles WHERE key='super_admin'",
      )
    )[0].is_active === false,
    'Role reactivation is rolled back with failed translations',
  );
  await rollback.query('DROP TRIGGER fail_translation ON translations');
  await rollback.query(
    `CREATE FUNCTION fail_module_assignment() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic assignment failure'; END $$`,
  );
  await rollback.query(
    `CREATE TRIGGER fail_module_assignment BEFORE INSERT ON user_modules FOR EACH ROW EXECUTE FUNCTION fail_module_assignment()`,
  );
  await assert.rejects(failed.bootstrap(), /synthetic assignment failure/);
  checks++;
  check(
    (
      await rollback.query(
        `SELECT (SELECT count(*) FROM users)::int + (SELECT count(*) FROM user_roles)::int + (SELECT count(*) FROM user_modules)::int AS count`,
      )
    )[0].count === 0,
    'Failure after account/role writes rolls them all back',
  );
  await rollback.query('DROP TRIGGER fail_module_assignment ON user_modules');
  envs.BOOTSTRAP_SUPER_ADMIN_EMAIL = 'racing-a@example.com';
  const raceA = failed.bootstrap();
  envs.BOOTSTRAP_SUPER_ADMIN_EMAIL = 'racing-b@example.com';
  const race = await Promise.allSettled([raceA, failed.bootstrap()]);
  check(
    race.filter((value) => value.status === 'fulfilled').length === 1 &&
      race.filter((value) => value.status === 'rejected').length === 1,
    'Two different initial identities cannot both become bootstrap administrator',
  );

  await db.query('CREATE DATABASE partial_core');
  const partial = new DataSource({
    ...options,
    database: 'partial_core',
    entities: [],
    migrations: [],
  });
  connections.push(partial);
  await partial.initialize();
  await partial.query('CREATE TABLE users(id bigint PRIMARY KEY)');
  const partialRunner = partial.createQueryRunner();
  await assert.rejects(
    new InitialCoreSchema1789257400000().up(partialRunner),
    /partial schema/,
  );
  checks++;
  await partialRunner.release();
  check(
    (
      await partial.query(
        `SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='public'`,
      )
    )[0].count === 1,
    'Partial legacy schemas are rejected without rewriting their tables',
  );
  await assert.rejects(
    new InitialBusinessAiSchema1789257500000().down(),
    /verified backup/,
  );
  checks++;

  // Exercise the shipped CLI with synthetic environment variables and loopback only.
  await db.query('CREATE DATABASE cli_setup');
  const cliDb = new DataSource({ ...options, database: 'cli_setup' });
  connections.push(cliDb);
  await cliDb.initialize();
  const cliEnv = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP,
    DOTENV_CONFIG_PATH: process.platform === 'win32' ? 'NUL' : '/dev/null',
    NODE_ENV: 'test',
    RATE_LIMIT_STORAGE: 'memory',
    POSTGRES_HOST: '127.0.0.1',
    POSTGRES_PORT: String(options.port),
    POSTGRES_DB: 'cli_setup',
    POSTGRES_USER: 'install_test',
    POSTGRES_PASSWORD: password,
    REDIS_HOST: '127.0.0.1',
    REDIS_PORT: '1',
    BOOTSTRAP_SUPER_ADMIN_EMAIL: 'CLI-Owner@example.com',
  };
  const runCli = (environment) =>
    promisify(execFile)(
      process.execPath,
      [
        fileURLToPath(new URL('../scripts/seed-core.mjs', import.meta.url)),
        '--migrate',
      ],
      { env: environment, timeout: 20000, maxBuffer: 1024 * 1024 },
    );
  await runCli(cliEnv);
  check(
    (await cliDb.query('SELECT email FROM users'))[0].email ===
      'cli-owner@example.com',
    'Shipped CLI consumes the environment email and installs from scratch',
  );
  await runCli(cliEnv);
  check(
    (await cliDb.query('SELECT count(*)::int AS count FROM users'))[0].count ===
      1,
    'Shipped CLI repeats without duplicating the account',
  );
  await assert.rejects(
    runCli({ ...cliEnv, BOOTSTRAP_SUPER_ADMIN_EMAIL: 'changed@example.com' }),
    (error) => error.stderr.includes('cannot replace or promote'),
  );
  checks++;
  await cliDb.query(
    "DELETE FROM migrations WHERE name='InitialCoreSchema1789257400000'",
  );
  await assert.rejects(runCli(cliEnv), (error) =>
    error.stderr.includes('Reconcile existing migration history'),
  );
  checks++;
  check(
    (await cliDb.query('SELECT count(*)::int AS count FROM migrations'))[0]
      .count ===
      db.migrations.length - 1,
    'CLI refuses partial history without applying missing migrations',
  );
  await assert.rejects(
    runCli({ ...cliEnv, BOOTSTRAP_SUPER_ADMIN_EMAIL: '', POSTGRES_PORT: '1' }),
    (error) =>
      error.stderr.includes('Configure a valid BOOTSTRAP_SUPER_ADMIN_EMAIL') &&
      !error.stderr.includes('ECONNREFUSED'),
  );
  checks++;
  console.log(
    `Database setup integration: ${checks} checks passed; empty install, Market Lists upgrade, reusable Core, legacy preservation, rollback and concurrency verified.`,
  );
} finally {
  for (const connection of connections.reverse())
    if (connection.isInitialized) await connection.destroy();
  if (started) docker('rm', '--force', container);
}
