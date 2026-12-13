import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { packEcommerceCommercialArtifact, verifyEcommerceCommercialArtifact } from './ecommerce-commercial-artifact.mjs';

const manifestName = 'ecommerce-commercial-release.json';

function write(root, filename, content) {
  const target = path.join(root, filename);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function fixture(t) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'nodia-commercial-artifact-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const root = path.join(temporary, 'checkout');
  const app = path.join(root, 'nodia-ecommerce');
  const output = path.join(temporary, 'candidate');
  for (const filename of [
    'react-router.config.ts', 'vite.config.ts', 'src/routes.ts', 'src/storefront/bootstrap.server.ts',
    'src/commerce/transport.server.ts', 'runtime/start.mjs', 'runtime/render.mjs',
    'runtime/catalog-artifacts.mjs', 'runtime/catalog-cache-policy.mjs', 'runtime/catalog-document-cache.mjs',
  ]) write(app, filename, 'export default {};\n');
  const identity = { name: 'nodia-ecommerce', version: '0.1.0' };
  const dependencies = { 'react-router': '8.5.4' };
  write(app, 'package.json', JSON.stringify({ ...identity, dependencies, type: 'module', packageManager: 'npm@11.19.1' }));
  write(app, 'package-lock.json', JSON.stringify({ ...identity, lockfileVersion: 3,
    packages: { '': { ...identity, dependencies } },
  }));
  write(root, '.gitignore', 'nodia-ecommerce/build/\n');
  write(app, 'build/client/assets/entry-app1.js', 'accepted public byte sequence');
  write(app, 'build/server/index.js', 'accepted server byte sequence');
  const git = args => execFileSync('git', ['-C', root, '-c', 'core.autocrlf=false', '-c',
    'user.name=Lab', '-c', 'user.email=lab@example.invalid', '-c', 'core.hooksPath=/dev/null',
    '-c', 'commit.gpgsign=false', ...args], {
    encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  git(['init', '--quiet']);
  git(['add', 'nodia-ecommerce', '.gitignore']);
  git(['commit', '--quiet', '-m', 'commercial build inputs']);
  const sourceSha = git(['rev-parse', 'HEAD']);
  const expected = { root, sourceSha, runId: '1928', runAttempt: '2' };
  const environment = { GITHUB_ACTIONS: 'true', GITHUB_SHA: sourceSha, GITHUB_REPOSITORY: 'oscarvalenzuela25/Nodia',
    GITHUB_RUN_ID: expected.runId, GITHUB_RUN_ATTEMPT: expected.runAttempt, GITHUB_EVENT_NAME: 'push',
    GITHUB_REF: 'refs/heads/development' };
  const pack = patch => packEcommerceCommercialArtifact({ root, output, environment, ...patch });
  return { root, output, expected, pack, temporary };
}

test('seals identical bytes twice and verifies the exact CI attempt and runtime', t => {
  const { output, expected, temporary, pack } = fixture(t);
  const again = path.join(temporary, 'same-candidate');
  const first = pack();
  assert.deepEqual(pack({ output: again }), first);
  assert.deepEqual(fs.readFileSync(path.join(output, manifestName)), fs.readFileSync(path.join(again, manifestName)));
  assert.equal(first.runtime.entrypoint, 'runtime/start.mjs');
  assert.equal(first.contracts.checkout, 'lab-only');
  assert.deepEqual(verifyEcommerceCommercialArtifact(output, expected).metadata, first);
  assert.throws(() => pack(), /output_exists/);
  assert.throws(() => verifyEcommerceCommercialArtifact(output, { ...expected, runAttempt: '1' }), /source_identity_invalid/);
  assert.throws(() => verifyEcommerceCommercialArtifact(output, { ...expected, sourceSha: 'a'.repeat(40) }), /source_identity_invalid/);
});

test('rejects missing packages, missing public assets and changed SSR bytes', t => {
  const { output, expected, pack, temporary } = fixture(t);
  assert.throws(() => verifyEcommerceCommercialArtifact(output, expected), /directory_invalid/);
  pack();
  fs.rmSync(path.join(output, 'app/build/client/assets/entry-app1.js'));
  assert.throws(() => verifyEcommerceCommercialArtifact(output, expected), /build_incomplete/);
  const other = path.join(temporary, 'changed-ssr');
  pack({ output: other });
  fs.appendFileSync(path.join(other, 'app/build/server/index.js'), 'additional byte');
  assert.throws(() => verifyEcommerceCommercialArtifact(other, expected), /digest_mismatch/);
});

test('checks the sealed files after dependency installation and rejects extra release files', t => {
  const { output, expected, pack } = fixture(t);
  pack();
  write(output, 'app/node_modules/react-router/index.js', 'fixture dependency');
  assert.throws(() => verifyEcommerceCommercialArtifact(output, expected), /layout_invalid/);
  assert.ok(verifyEcommerceCommercialArtifact(output, { ...expected, installed: true }).manifestSha256);
  write(output, 'app/.env', 'SYNTHETIC_TEST_VALUE=1');
  assert.throws(() => verifyEcommerceCommercialArtifact(output, { ...expected, installed: true }), /layout_invalid/);
});

test('keeps a dirty worktree receipt out of the CI adoption path', t => {
  const { root, output, expected, pack } = fixture(t);
  write(root, 'local-work.txt', 'uncommitted');
  assert.throws(() => pack(), /clean_ci_checkout_required/);
  const local = pack({ lab: true });
  assert.equal(local.provenance.worktree_changes, true);
  assert.deepEqual(verifyEcommerceCommercialArtifact(output, { root, lab: true }).metadata, local);
  assert.throws(() => verifyEcommerceCommercialArtifact(output, expected), /source_identity_invalid/);
});

test('rejects an incompatible Node runtime and changed checkout contract inputs', t => {
  const { root, output, expected, pack } = fixture(t);
  const metadata = pack();
  const manifest = { ...metadata, runtime: { ...metadata.runtime, node_version: '22.0.0' } };
  write(output, manifestName, JSON.stringify(manifest));
  assert.throws(() => verifyEcommerceCommercialArtifact(output, expected), /runtime_mismatch/);
  write(output, manifestName, JSON.stringify(metadata));
  write(root, 'nodia-ecommerce/src/commerce/transport.server.ts', 'different transport contract');
  assert.throws(() => verifyEcommerceCommercialArtifact(output, expected), /digest_mismatch/);
});
