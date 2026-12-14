import { CdRejected, githubClient, isSha, numeric, repository, requireCd } from '../cd-github.mjs';
import { verifyCandidate } from './candidate.mjs';

export async function dispatchDb({ eventName, repo, event, dispatch }, client = githubClient()) {
  const runId = String(event?.id);
  const attempt = String(event?.run_attempt);
  const sourceSha = event?.head_sha;
  requireCd(eventName === 'workflow_run' && repo === repository && numeric(runId) && numeric(attempt) &&
    isSha(sourceSha) && event.conclusion === 'success' && event.event === 'push' &&
    event.head_branch === 'master' && event.head_repository?.full_name === repository,
  'db_dispatch_event_not_trusted');

  const candidate = await verifyCandidate({ branch: 'master', runId, attempt, automatic: true, sourceSha }, client);
  if (candidate.status !== 'verified') return { status: candidate.status, source_sha: sourceSha };

  const [owner, name] = repository.split('/');
  try {
    await dispatch({
      owner, repo: name, workflow_id: 'nodia-db-pages.yml', ref: 'master',
      inputs: { ci_run_id: runId, ci_run_attempt: attempt, operation: 'publish' },
      request: { timeout: 20_000 },
    });
  } catch {
    throw new CdRejected('db_dispatch_outcome_unknown_do_not_retry_automatically');
  }
  return { status: 'dispatch_acknowledged', source_sha: sourceSha, deployment_confirmed: false };
}
