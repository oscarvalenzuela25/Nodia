import { setTimeout as sleep } from 'node:timers/promises';
import { CdRejected, requireCd } from '../cd-github.mjs';
import { deploymentId, productionOrigin, project } from './pages.mjs';
import { smoke } from './smoke.mjs';

export function releaseMarker(manifest) {
  return ['nodia-db', manifest.source_sha, manifest.tree_sha256, manifest.ci_run_id, manifest.ci_run_attempt].join(':');
}

async function findDeployment(provider, manifest) {
  const environment = manifest.branch === 'master' ? 'production' : 'preview';
  const rows = await provider.history(environment);
  const matches = rows.filter(row => row.deployment_trigger?.metadata?.commit_message === releaseMarker(manifest));
  requireCd(matches.length <= 1, 'db_pages_duplicate_marker');
  const [row] = matches;
  if (!row) return null;
  const metadata = row.deployment_trigger.metadata;
  requireCd(row.environment === environment && metadata.commit_hash === manifest.source_sha &&
    metadata.branch === manifest.branch && deploymentId(row.id) &&
    row.url === provider.origin.replace('https://', 'https://' + row.id.slice(0, 8) + '.'),
  'db_pages_deployment_mismatch');
  return { id: row.id, url: row.url, stage: row.latest_stage?.name, status: row.latest_stage?.status };
}

function ready(found) {
  return found?.stage === 'deploy' && found.status === 'success';
}

// Persist this intent outside the runner before invoking submit. A retry can only observe the marker.
export async function planDelivery({ provider, manifest, action, target, current, inspect = smoke }) {
  requireCd(['publish', 'rollback', 'reconcile'].includes(action), 'db_pages_action_invalid');
  const previous = await provider.baseline();
  const found = await findDeployment(provider, manifest);
  let operation = 'observe';
  if (action === 'rollback') {
    requireCd(manifest.branch === 'master' && ready(found) && found.id === target && deploymentId(current) &&
      current === previous && previous !== target, 'db_pages_rollback_target_invalid');
    await inspect({ url: found.url, manifest });
    operation = 'rollback';
  } else if (action === 'publish' && !found) {
    operation = 'upload';
  }
  return { project: provider.name, branch: manifest.branch, marker: releaseMarker(manifest),
    previous, operation, target: found?.id ?? null, automatic_retry_allowed: false };
}

export async function submit({ provider, intent, directory, manifest }) {
  requireCd(intent.marker === releaseMarker(manifest) && intent.project === provider.name &&
    intent.branch === manifest.branch && intent.previous === await provider.baseline(), 'db_pages_baseline_changed');
  const found = await findDeployment(provider, manifest);
  if (intent.operation === 'observe' || (intent.operation === 'upload' && found)) return 'observe';
  if (intent.operation === 'rollback') {
    requireCd(manifest.branch === 'master' && ready(found) && found.id === intent.target, 'db_pages_target_changed');
  } else {
    requireCd(intent.operation === 'upload', 'db_pages_unknown_operation');
  }
  try {
    if (intent.operation === 'rollback') await provider.rollback(found.id);
    else await provider.deploy(directory, manifest, intent.marker);
    return 'submitted';
  } catch {
    // A transport failure cannot distinguish a failed POST from a lost response.
    return 'unknown';
  }
}

export async function reconcile({ provider, manifest, intent, inspect = smoke, wait = sleep, attempts = 12 }) {
  requireCd(intent.marker === releaseMarker(manifest) && intent.project === provider.name, 'db_pages_receipt_changed');
  let failure;
  for (let pass = 0; pass < attempts; pass++) {
    if (pass) await wait(5000);
    try {
      const found = await findDeployment(provider, manifest);
      if (!ready(found)) continue;
      requireCd(!intent.target || intent.target === found.id, 'db_pages_target_changed');
      const production = manifest.branch === 'master';
      const expected = production ? found.id : intent.previous;
      if (await provider.baseline() !== expected) continue;
      const immutable = await inspect({ url: found.url, manifest });
      const stable = production ? await inspect({ url: provider.origin, manifest }) : null;
      const canonical = production && provider.name === project
        ? await inspect({ url: productionOrigin, manifest }) : null;
      requireCd(await provider.baseline() === expected, 'db_pages_baseline_changed');
      return { ...intent, deployment: found, immutable, stable, canonical, status: 'verified' };
    } catch (error) {
      failure = error;
    }
  }
  throw failure ?? new CdRejected('db_pages_unconfirmed_reconcile_only');
}
