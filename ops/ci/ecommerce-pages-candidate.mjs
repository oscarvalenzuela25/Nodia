import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecommercePagesArtifactName } from './ecommerce-pages-artifact.mjs';
import { githubClient, isHex, isSha, numeric, outputs, repository, requireCd, safeFailure } from './cd-github.mjs';

const featureBranch = 'codex/nodia-ecommerce-f0-implementation';
const packagingStep = 'Package Ecommerce Pages preview';

export async function verifyPreviewCandidate({ runId, runAttempt, branch = 'development', client = githubClient() }) {
  requireCd(numeric(runId) && (runAttempt === undefined || numeric(runAttempt)) &&
    ['development', featureBranch].includes(branch), 'ecommerce_preview_run_input_invalid');
  const run = await client.get('actions/runs/' + runId);
  const attempt = String(run?.run_attempt);
  requireCd(numeric(attempt) && (runAttempt === undefined || attempt === runAttempt) &&
    run?.status === 'completed' && run.conclusion === 'success' && String(run.id) === runId &&
    run.name === 'Nodia CI' && run.path === '.github/workflows/ci.yml' &&
    (run.event === 'workflow_dispatch' || run.event === 'push' && branch === 'development') &&
    run.head_branch === branch && isSha(run.head_sha) && run.repository?.full_name === repository &&
    run.head_repository?.full_name === repository && run.repository.id === run.head_repository.id,
  'trusted_ecommerce_preview_ci_required');

  const current = await client.get('git/ref/heads/' + branch);
  requireCd(current?.ref === 'refs/heads/' + branch && current.object?.type === 'commit' &&
    isSha(current.object.sha), 'ecommerce_preview_branch_invalid');
  if (current.object.sha !== run.head_sha) return { status: 'superseded' };

  const identity = { sourceSha: run.head_sha, runId, runAttempt: attempt };
  const name = ecommercePagesArtifactName(identity);
  const artifacts = await client.artifacts({ run_id: runId });
  const matches = artifacts.filter(artifact => artifact.name === name);
  requireCd(matches.length <= 1, 'ecommerce_preview_artifact_ambiguous');
  if (!matches.length) {
    const jobs = await client.get('actions/runs/' + runId + '/jobs?filter=latest&per_page=100');
    requireCd(Array.isArray(jobs?.jobs) && jobs.total_count === jobs.jobs.length, 'ecommerce_preview_ci_jobs_invalid');
    requireCd(!jobs.jobs.some(job => job.steps?.some(step => step.name === packagingStep &&
      step.conclusion === 'success')), 'ecommerce_preview_required_artifact_missing');
    return { status: 'not_selected' };
  }
  const [artifact] = matches;
  requireCd(numeric(String(artifact.id)) && artifact.expired === false &&
    typeof artifact.digest === 'string' && artifact.digest.startsWith('sha256:') && isHex(artifact.digest.slice(7)) &&
    Number.isSafeInteger(artifact.size_in_bytes) && artifact.size_in_bytes > 0 &&
    String(artifact.workflow_run?.id) === runId && artifact.workflow_run.head_branch === branch &&
    artifact.workflow_run.head_sha === run.head_sha, 'ecommerce_preview_artifact_provenance_invalid');
  return { status: 'verified', source_sha: run.head_sha, run_id: runId, run_attempt: attempt,
    artifact_name: name, artifact_id: String(artifact.id), digest: artifact.digest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [runId, runAttempt, branch] = process.argv.slice(2);
    const candidate = await verifyPreviewCandidate({ runId, runAttempt: runAttempt || undefined, branch });
    const { status, source_sha = '', run_id = '', run_attempt = '', artifact_name = '', artifact_id = '', digest = '' } = candidate;
    outputs({ status, source_sha, run_id, run_attempt, artifact_name, artifact_id, digest });
    console.log(JSON.stringify(candidate));
  } catch (error) {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  }
}
