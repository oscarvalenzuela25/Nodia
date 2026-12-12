import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { githubClient, outputs, repository, requireCd, safeFailure, writeState } from '../cd-github.mjs';
import { verifyArtifact } from './artifact.mjs';
import { verifyCandidate, downloadCandidate } from './candidate.mjs';
import { planDelivery, reconcile, submit } from './delivery.mjs';
import { deploymentId, pagesClient } from './pages.mjs';

export function selection(env) {
  const { GITHUB_REF_NAME: branch, OPERATION: action, TARGET_ID: target, CURRENT_ID: current } = env;
  const manual = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
  requireCd(env.GITHUB_REPOSITORY === repository && env.GITHUB_REF === 'refs/heads/' + branch &&
    ['development', 'master'].includes(branch) &&
    (manual || (env.GITHUB_EVENT_NAME === 'workflow_run' && branch === 'development' && action === 'publish')),
  'db_delivery_ref_invalid');
  requireCd(['publish', 'rollback', 'reconcile'].includes(action), 'db_delivery_action_invalid');
  if (action === 'rollback') {
    requireCd(branch === 'master' && deploymentId(target) && deploymentId(current) && target !== current,
      'db_rollback_ids_required');
  } else {
    requireCd(!target && !current, 'db_unexpected_deployment_ids');
  }
  return { branch, runId: env.CI_ID, attempt: env.CI_ATTEMPT, action, target, current,
    historical: branch === 'master' && action !== 'publish' };
}

async function main(step, env) {
  const options = selection(env);
  const root = env.RUNNER_TEMP;
  const receipt = path.join(root, 'db-receipt.json');
  const intentFile = path.join(root, 'db-intent.json');
  const client = githubClient(env);
  const candidate = await verifyCandidate(options, client);
  if (step === 'gate') {
    requireCd(candidate.status === 'verified' || env.GITHUB_EVENT_NAME === 'workflow_run', 'db_no_current_candidate');
    outputs({ status: candidate.status, candidate: JSON.stringify(candidate) });
    console.log(JSON.stringify(candidate));
    return;
  }
  requireCd(candidate.status === 'verified' && JSON.stringify(candidate) === env.EXPECTED_CANDIDATE,
    'db_candidate_changed');
  if (step === 'inspect') {
    await downloadCandidate(candidate, root, client);
    return;
  }
  const provider = pagesClient(env);
  if (step === 'verify') {
    const { metadata: manifest } = await downloadCandidate(candidate, root, client);
    const intent = JSON.parse(env.PAGES_INTENT);
    writeState(receipt, { candidate, intent, status: 'verification_pending' });
    const result = await reconcile({ provider, manifest, intent });
    writeState(receipt, { candidate, ...result });
    console.log(JSON.stringify(result));
    return;
  }
  const { directory, metadata: manifest } = verifyArtifact({ out: path.join(root, 'candidate'), ...candidate });
  if (step === 'plan') {
    const intent = await planDelivery({ provider, manifest, ...options });
    const key = ['db-intent', candidate.id, intent.operation, options.current || 'initial'].join('-');
    if (intent.operation !== 'observe') {
      const prior = await client.get('actions/artifacts?name=' + key + '&per_page=1');
      requireCd(prior.total_count === 0, 'db_previous_intent_requires_reconciliation');
    }
    writeState(intentFile, { candidate, intent });
    outputs({ intent: JSON.stringify(intent), key, operation: intent.operation });
    return;
  }
  requireCd(step === 'submit', 'db_delivery_step_invalid');
  const { intent } = JSON.parse(fs.readFileSync(intentFile, 'utf8'));
  requireCd(JSON.stringify(intent) === env.PAGES_INTENT, 'db_intent_changed');
  const outcome = await submit({ provider, manifest, directory, intent });
  console.log(JSON.stringify({ outcome, automatic_retry_allowed: false }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main(process.argv[2], process.env).catch(error => {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  });
}
