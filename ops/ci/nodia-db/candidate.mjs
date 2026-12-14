import path from 'node:path';
import { githubClient, isHex, isSha, numeric, repository, requireCd } from '../cd-github.mjs';
import { artifactName, extractArtifact, MAX_ARCHIVE_BYTES } from './artifact.mjs';

export async function verifyCandidate({ branch, runId, attempt, historical = false, automatic = false,
  sourceSha }, client = githubClient()) {
  requireCd(numeric(runId) && numeric(attempt) && ['development', 'master'].includes(branch) &&
    (!historical || branch === 'master'), 'db_ci_inputs_invalid');
  const run = await client.get('actions/runs/' + runId);
  requireCd(String(run?.id) === runId && String(run.run_attempt) === attempt &&
    run.status === 'completed' && run.conclusion === 'success' &&
    (run.event === 'push' || (!automatic && run.event === 'workflow_dispatch')) &&
    (sourceSha === undefined || run.head_sha === sourceSha) &&
    run.name === 'Nodia CI' && run.path === '.github/workflows/ci.yml' && run.head_branch === branch &&
    run.repository?.full_name === repository && run.head_repository?.full_name === repository &&
    run.repository.id === run.head_repository.id && isSha(run.head_sha), 'db_ci_run_not_trusted');
  const sha = run.head_sha;
  if (!historical) {
    const head = await client.get('git/ref/heads/' + branch);
    requireCd(head.ref === 'refs/heads/' + branch && head.object?.type === 'commit' && isSha(head.object.sha),
      'db_branch_unknown');
    if (head.object.sha !== sha) return { status: 'superseded' };
  }
  const identity = { sha, branch, runId, attempt };
  const name = artifactName(identity);
  const artifacts = await client.artifacts({ run_id: runId });
  const matches = artifacts.filter(a => a.name === name);
  if (!matches.length && (automatic || branch === 'development') && run.event === 'push') {
    const result = await client.get('actions/runs/' + runId + '/attempts/' + attempt + '/jobs?per_page=100');
    const jobs = result.jobs?.filter(job => job.name === 'Nodia DB - typecheck, lint, tests and build');
    if (jobs?.length === 1 && jobs[0].conclusion === 'skipped') return { status: 'not_selected' };
  }
  requireCd(matches.length === 1, 'db_ci_artifact_missing_or_ambiguous');
  const [file] = matches;
  requireCd(numeric(String(file.id)) && file.expired === false &&
    typeof file.digest === 'string' && file.digest.startsWith('sha256:') && isHex(file.digest.slice(7)) &&
    Number.isSafeInteger(file.size_in_bytes) && file.size_in_bytes > 0 && file.size_in_bytes <= MAX_ARCHIVE_BYTES &&
    String(file.workflow_run?.id) === runId && file.workflow_run.head_sha === sha &&
    file.workflow_run.head_branch === branch, 'db_ci_artifact_not_trusted');
  return { status: 'verified', ...identity, name, id: String(file.id), digest: file.digest, size: file.size_in_bytes };
}

export async function downloadCandidate(current, root, client = githubClient()) {
  requireCd(current.status === 'verified', 'db_ci_candidate_required');
  const archive = path.join(root, 'site.zip');
  const result = await client.download(current, archive);
  requireCd(result.bytes === current.size, 'db_ci_size_changed');
  return extractArtifact({ ...current, archive, out: path.join(root, 'candidate') });
}
