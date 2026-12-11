import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ecommercePagesArtifactName, sealEcommercePagesArtifact, verifyEcommercePagesArtifact } from './ecommerce-pages-artifact.mjs';
import { verifyPreviewCandidate } from './ecommerce-pages-candidate.mjs';
import { repository } from './cd-github.mjs';

const sourceSha = 'a'.repeat(40);
const runId = '123';
const runAttempt = '2';
const identity = { sourceSha, runId, runAttempt };

function packageFixture(t, { headers = '/*\n  X-Robots-Tag: noindex, nofollow\n' } = {}) {
  const artifact = fs.mkdtempSync(path.join(os.tmpdir(), 'ecommerce-pages-test-'));
  t.after(() => fs.rmSync(artifact, { recursive: true, force: true }));
  const root = path.join(artifact, 'bundle');
  const site = path.join(root, 'site');
  fs.mkdirSync(path.join(site, 'assets'), { recursive: true });
  const files = { 'index.html': '<h1>Naranjo</h1>', 'productos.html': '<h1>Productos</h1>',
    '404.html': '<h1>404</h1>', 'robots.txt': 'User-agent: *\n', 'sitemap.xml': '<urlset/>',
    '_headers': headers, 'assets/build.js': 'export {};', };
  for (const [filename, contents] of Object.entries(files)) fs.writeFileSync(path.join(site, filename), contents);
  const serverBuild = path.join(artifact, 'server.js');
  fs.writeFileSync(serverBuild, 'compiled storefront');
  const environment = {
    GITHUB_ACTIONS: 'true', GITHUB_SHA: sourceSha, GITHUB_REPOSITORY: repository,
    GITHUB_RUN_ID: runId, GITHUB_RUN_ATTEMPT: runAttempt,
    GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/development',
  };
  return { root, site, serverBuild, environment };
}

test('Pages preview archive verifies exact source and bytes without mode dependence', t => {
  const { root, site, serverBuild, environment } = packageFixture(t);
  const built = sealEcommercePagesArtifact(root, serverBuild, environment);
  const { directory, metadata } = verifyEcommercePagesArtifact(root, identity);
  assert.equal(built.tree_sha256, metadata.tree_sha256);
  assert.equal(directory, site);
  assert.ok(metadata.files.some(file => file.path === 'ecommerce-build.json'));
  assert.throws(() => verifyEcommercePagesArtifact(root, { ...identity, runAttempt: '1' }), /identity_invalid/);
  fs.appendFileSync(path.join(site, 'index.html'), '<p>Different copy</p>');
  assert.throws(() => verifyEcommercePagesArtifact(root, identity), /digest_mismatch/);
});

test('Pages package rejects an executable Pages Worker and requires noindex', t => {
  const invalidWorker = packageFixture(t);
  fs.writeFileSync(path.join(invalidWorker.site, '_worker.js'), 'export default {};');
  assert.throws(() => sealEcommercePagesArtifact(invalidWorker.root, invalidWorker.serverBuild,
    invalidWorker.environment), /unexpected_static_file/);

  const indexable = packageFixture(t, { headers: '/*\n  X-Robots-Tag: index, follow\n' });
  assert.throws(() => sealEcommercePagesArtifact(indexable.root, indexable.serverBuild,
    indexable.environment), /noindex_required/);
});

function candidateClient({ runPatch, branchSha = sourceSha, artifactPatch, missing = false, packaged = false } = {}) {
  const origin = { id: 42, full_name: repository };
  const run = { id: Number(runId), run_attempt: Number(runAttempt), name: 'Nodia CI', path: '.github/workflows/ci.yml',
    status: 'completed', conclusion: 'success', event: 'push', head_branch: 'development', head_sha: sourceSha,
    repository: origin, head_repository: origin, ...runPatch };
  return {
    async get(resource) {
      if (resource === 'actions/runs/' + runId) return run;
      if (resource === 'git/ref/heads/development') {
        return { ref: 'refs/heads/development', object: { type: 'commit', sha: branchSha } };
      }
      assert.equal(resource, 'actions/runs/' + runId + '/jobs?filter=latest&per_page=100');
      const steps = packaged ? [{ name: 'Package Ecommerce Pages preview', conclusion: 'success' }] : [];
      return { total_count: 1, jobs: [{ steps }] };
    },
    async artifacts() {
      return missing ? [] : [{ id: 44, expired: false, size_in_bytes: 120, name: ecommercePagesArtifactName(identity),
        digest: 'sha256:' + '4'.repeat(64), workflow_run: { id: Number(runId), head_branch: 'development', head_sha: sourceSha },
        ...artifactPatch }];
    },
  };
}

test('Preview authorizes an exact same-repository development CI artifact', async () => {
  const verified = await verifyPreviewCandidate({ runId, runAttempt, client: candidateClient() });
  assert.equal(verified.status, 'verified');
  assert.equal(verified.artifact_id, '44');
  assert.equal(verified.source_sha, sourceSha);
  const superseded = await verifyPreviewCandidate({ runId, client: candidateClient({ branchSha: 'b'.repeat(40) }) });
  assert.deepEqual(superseded, { status: 'superseded' });
  const unselected = await verifyPreviewCandidate({ runId, client: candidateClient({ missing: true }) });
  assert.deepEqual(unselected, { status: 'not_selected' });
});

test('Preview rejects PR/fork runs, wrong attempts and missing or expired packages', async () => {
  await assert.rejects(verifyPreviewCandidate({ runId, client: candidateClient({ runPatch: { event: 'pull_request' } }) }),
    /trusted_ecommerce_preview_ci_required/);
  await assert.rejects(verifyPreviewCandidate({ runId, runAttempt: '1', client: candidateClient() }),
    /trusted_ecommerce_preview_ci_required/);
  await assert.rejects(verifyPreviewCandidate({ runId, client: candidateClient({
    runPatch: { head_repository: { id: 83, full_name: 'unknown/Nodia' } },
  }) }), /trusted_ecommerce_preview_ci_required/);
  await assert.rejects(verifyPreviewCandidate({ runId, client: candidateClient({ missing: true, packaged: true }) }),
    /required_artifact_missing/);
  await assert.rejects(verifyPreviewCandidate({ runId, client: candidateClient({ artifactPatch: { expired: true } }) }),
    /artifact_provenance_invalid/);
});
