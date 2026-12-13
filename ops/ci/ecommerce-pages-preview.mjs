import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { CdRejected, isHex, isSha, numeric, outputs, requireCd, writeState } from './cd-github.mjs';

const project = 'nodia-ecommerce-pilot';
const host = project + '.pages.dev';
const stableOrigin = 'https://' + host;
const productionBranch = 'piloto';
const previewBranch = 'ec-f1-20-preview';
const buildMarker = 'ecommerce-build.json';
const deploymentId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const deploymentUrl = /^https:\/\/[a-f0-9]{8}\.nodia-ecommerce-pilot\.pages\.dev\/?$/;
const wrangler = fileURLToPath(new URL('./ecommerce-pages-tools/node_modules/wrangler/bin/wrangler.js', import.meta.url));
const run = promisify(execFile);

function cloudflareCredentials(environment) {
  const account = environment.CLOUDFLARE_ACCOUNT_ID;
  const token = environment.CLOUDFLARE_API_TOKEN;
  if (!account && !token && environment.GITHUB_ACTIONS !== 'true') return null;
  requireCd(/^[a-f0-9]{32}$/i.test(account ?? '') && typeof token === 'string' && token && !/\s/.test(token),
    'ecommerce_pages_preview_credentials_required');
  return { account, token };
}

function deployment(id, url) {
  requireCd(typeof id === 'string' && deploymentId.test(id) && typeof url === 'string' && deploymentUrl.test(url),
    'ecommerce_pages_deployment_identity_invalid');
  return { id, url: new URL(url).origin };
}

async function readProject({ account, token }, request) {
  const url = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/pages/projects/' + project;
  let payload;
  try {
    const response = await request(url, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(20_000),
    });
    requireCd(response.ok, 'ecommerce_pages_project_lookup_failed');
    payload = await response.json();
  } catch {
    throw new CdRejected('ecommerce_pages_project_lookup_failed');
  }
  const data = payload?.result;
  const canonical = data?.canonical_deployment;
  requireCd(payload?.success === true && data?.name === project && data.subdomain === host && !data.source &&
    data.production_branch === productionBranch && canonical?.environment === 'production' &&
    canonical.deployment_trigger?.metadata?.branch === productionBranch &&
    canonical.latest_stage?.name === 'deploy' && canonical.latest_stage?.status === 'success',
  'ecommerce_pages_project_configuration_mismatch');
  return deployment(canonical.id, canonical.url);
}

function wranglerProvider(workspace, environment, request = fetch, branch = previewBranch) {
  requireCd(branch !== productionBranch, 'ecommerce_pages_preview_branch_required');
  const credentials = cloudflareCredentials(environment);
  const outFile = path.join(workspace, 'wrangler-output.ndjson');
  const systemKeys = ['PATH', 'SystemRoot', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'XDG_CONFIG_HOME', 'TMP', 'TEMP', 'TMPDIR'];
  const env = Object.fromEntries(systemKeys.filter(key => environment[key]).map(key => [key, environment[key]]));
  Object.assign(env, {
    CI: 'true', WRANGLER_SEND_METRICS: 'false',
    WRANGLER_OUTPUT_FILE_PATH: outFile, WRANGLER_LOG_PATH: path.join(workspace, 'wrangler.log'),
  });
  if (credentials) Object.assign(env, { CLOUDFLARE_ACCOUNT_ID: credentials.account, CLOUDFLARE_API_TOKEN: credentials.token });

  async function invoke(args) {
    const { stdout } = await run(process.execPath, [wrangler, ...args], {
      cwd: workspace, env, windowsHide: true, timeout: 180_000, maxBuffer: 2 * 1024 * 1024,
    });
    return stdout;
  }
  async function list(environmentName) {
    try {
      const rows = JSON.parse(await invoke([
        'pages', 'deployment', 'list', '--project-name', project, '--environment', environmentName, '--json',
      ]));
      requireCd(Array.isArray(rows), 'ecommerce_pages_deployment_list_invalid');
      return rows;
    } catch {
      throw new CdRejected('ecommerce_pages_deployment_list_failed');
    }
  }
  return {
    async production() {
      if (credentials) return readProject(credentials, request);
      const row = (await list('production'))[0];
      requireCd(row?.Environment === 'Production' && row?.Branch === productionBranch,
        'ecommerce_pages_production_branch_mismatch');
      return deployment(row.Id, row.Deployment);
    },
    async previews(sourceSha) {
      return (await list('preview'))
        .filter(row => row?.Environment === 'Preview' && row?.Branch === branch && row?.Source === sourceSha.slice(0, 7))
        .map(row => deployment(row.Id, row.Deployment));
    },
    async submit(directory, metadata, commitMessage) {
      const message = commitMessage ?? ['nodia-ecommerce-preview', metadata.source_sha, metadata.tree_sha256,
        metadata.ci.run_id, metadata.ci.run_attempt].join(':');
      try {
        await invoke([
          'pages', 'deploy', path.resolve(directory), '--project-name', project, '--branch', branch,
          '--commit-hash', metadata.source_sha, '--commit-message', message, '--commit-dirty=false', '--force',
        ]);
      } catch {
        // The provider may have created a deployment before the command stopped.
        return null;
      }
      let detail;
      try {
        const records = fs.readFileSync(outFile, 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line));
        detail = records.find(record => record.type === 'pages-deploy-detailed');
      } catch {
        return null;
      }
      if (!detail) return null;
      requireCd(detail.pages_project === project && detail.environment === 'preview' &&
        (detail.production_branch === undefined || detail.production_branch === productionBranch) &&
        detail.deployment_trigger?.metadata?.commit_hash === metadata.source_sha,
      'ecommerce_pages_unexpected_deployment_receipt');
      return deployment(detail.deployment_id, detail.url);
    },
  };
}

async function observe(origin, route, request, limit) {
  const url = new URL(route, origin);
  requireCd(url.origin === origin, 'ecommerce_pages_check_origin_invalid');
  try {
    const options = { redirect: 'manual', signal: AbortSignal.timeout(20_000) };
    let response = await request(url, options);
    if ([301, 302, 307, 308].includes(response.status)) {
      const target = new URL(response.headers.get('location') ?? '', url);
      requireCd(target.origin === origin && !target.username && !target.password &&
        !target.search && !target.hash && target.pathname !== url.pathname &&
        target.pathname.replace(/\/$/, '') === url.pathname.replace(/\/$/, ''),
      'ecommerce_pages_check_redirect_invalid');
      await response.body?.cancel();
      response = await request(target, options);
    }
    const sha256 = createHash('sha256');
    let bytes = 0;
    for await (const chunk of response.body ?? []) {
      bytes += chunk.byteLength;
      requireCd(bytes <= limit, 'ecommerce_pages_check_size_limit');
      sha256.update(chunk);
    }
    return { status: response.status, sha256: sha256.digest('hex'), bytes,
      noindex: /\bnoindex\b/i.test(response.headers.get('x-robots-tag') ?? '') };
  } catch (error) {
    if (error instanceof CdRejected) throw error;
    throw new CdRejected('ecommerce_pages_check_fetch_failed');
  }
}

function matches(observation, file) {
  return observation.bytes === file.bytes && observation.sha256 === file.sha256;
}

async function stableSnapshot(provider, request, origin = stableOrigin) {
  const current = await provider.production();
  const [stable, canonical] = await Promise.all([
    observe(origin, '/', request, 2 * 1024 * 1024),
    observe(current.url, '/', request, 2 * 1024 * 1024),
  ]);
  requireCd(stable.status === 200 && canonical.status === 200 && stable.sha256 === canonical.sha256,
    'ecommerce_pages_stable_baseline_mismatch');
  return { deployment_id: current.id, home_sha256: stable.sha256 };
}

function stableUnchanged(before, after) {
  return before.deployment_id === after.deployment_id && before.home_sha256 === after.home_sha256;
}

function previewChecks(metadata) {
  const files = new Map(metadata.files.map(file => [file.path, file]));
  const script = metadata.files.find(file => /^assets\/[a-zA-Z0-9._-]+\.js$/.test(file.path));
  const checks = [
    { route: '/', file: files.get('index.html'), status: 200, noindex: true, name: 'home' },
    { route: '/productos', file: files.get('productos/index.html') ?? files.get('productos.html'), status: 200, noindex: true, name: 'catalog' },
    { route: '/sitemap.xml', file: files.get('sitemap.xml'), status: 200, noindex: true, name: 'sitemap' },
    { route: '/' + buildMarker, file: files.get(buildMarker), status: 200, noindex: true, name: 'build_marker' },
    { route: '/__nodia_ecommerce_preview_route_missing__', file: files.get('404.html'), status: 404, noindex: false, name: 'missing_route' },
    { route: '/' + script?.path, file: script, status: 200, noindex: false, name: 'asset' },
  ];
  requireCd(checks.every(check => check.file), 'ecommerce_pages_preview_smoke_files_missing');
  return checks;
}

async function matchPreview(provider, metadata, marker, request, expected) {
  const candidates = await provider.previews(metadata.source_sha);
  const matching = [];
  for (const candidate of candidates) {
    if (expected && (candidate.id !== expected.id || candidate.url !== expected.url)) continue;
    const observation = await observe(candidate.url, '/' + buildMarker, request, 32 * 1024);
    requireCd(observation.status === 200 || observation.status === 404, 'ecommerce_pages_preview_marker_unavailable');
    if (observation.status === 200 && matches(observation, marker)) matching.push(candidate);
  }
  requireCd(matching.length <= 1, 'ecommerce_pages_preview_receipt_ambiguous');
  return matching[0];
}

export async function deliverPreview({ directory, metadata, receiptFile, requireReconciliation = false },
  { provider, request = fetch, wait = sleep }) {
  const checks = previewChecks(metadata);
  const marker = checks.find(check => check.name === 'build_marker').file;
  const identity = { source_sha: metadata.source_sha, tree_sha256: metadata.tree_sha256, ci: metadata.ci };
  let previous;
  if (fs.existsSync(receiptFile)) {
    try { previous = JSON.parse(fs.readFileSync(receiptFile, 'utf8')); }
    catch { throw new CdRejected('ecommerce_pages_preview_receipt_invalid'); }
    requireCd(previous?.schema_version === 1 && previous.project === project && previous.preview_branch === previewBranch &&
      previous.source_sha === identity.source_sha && previous.tree_sha256 === identity.tree_sha256 &&
      previous.ci?.run_id === identity.ci.run_id && previous.ci?.run_attempt === identity.ci.run_attempt,
    'ecommerce_pages_preview_receipt_identity_mismatch');
  }
  const priorBaseline = previous?.stable_before;
  requireCd(!priorBaseline || deploymentId.test(priorBaseline.deployment_id) && isHex(priorBaseline.home_sha256),
    'ecommerce_pages_previous_production_receipt_invalid');
  let receipt = {
    schema_version: 1, ...identity, project, preview_branch: previewBranch,
    ...(priorBaseline ? { stable_before: { deployment_id: priorBaseline.deployment_id, home_sha256: priorBaseline.home_sha256 } } : {}),
    deployment_requested: previous?.deployment_requested === true, automatic_retry_allowed: false,
  };
  let recorded = false;
  const record = (status, patch = {}) => {
    const next = { ...receipt, ...patch, status };
    if (!previous && !recorded) {
      fs.writeFileSync(receiptFile, JSON.stringify(next, null, 2) + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    } else {
      writeState(receiptFile, next);
    }
    receipt = next;
    recorded = true;
  };
  let baseline;
  let after;
  try {
    baseline = await stableSnapshot(provider, request);
    if (priorBaseline) {
      requireCd(stableUnchanged(priorBaseline, baseline), 'ecommerce_pages_prior_production_baseline_changed');
    }
    let confirmed = await matchPreview(provider, metadata, marker, request);
    if (!confirmed) {
      requireCd(!receipt.deployment_requested && !requireReconciliation, 'ecommerce_pages_preview_reconciliation_required');
      record('submission_requested', { stable_before: baseline, deployment_requested: true });
      const expected = await provider.submit(directory, metadata);
      for (let retry = 0; retry < 5 && !confirmed; retry++) {
        if (retry > 0) await wait(2_000);
        try {
          confirmed = await matchPreview(provider, metadata, marker, request, expected);
        } catch (error) {
          if (!(error instanceof CdRejected) || !['ecommerce_pages_deployment_list_failed',
            'ecommerce_pages_check_fetch_failed', 'ecommerce_pages_preview_marker_unavailable'].includes(error.message)) throw error;
        }
      }
      requireCd(confirmed, 'ecommerce_pages_preview_submit_outcome_unknown');
    }
    record('preview_found', { stable_before: baseline, preview: confirmed });
    const observed = await Promise.all(checks.map(async check => {
      const value = await observe(confirmed.url, check.route, request, Math.max(check.file.bytes, 32 * 1024));
      requireCd(value.status === check.status && matches(value, check.file) && (!check.noindex || value.noindex),
        'ecommerce_pages_preview_check_failed_' + check.name);
      return [check.name, { status: value.status, sha256: value.sha256, noindex: value.noindex }];
    }));
    after = await stableSnapshot(provider, request);
    requireCd(stableUnchanged(baseline, after), 'ecommerce_pages_stable_deployment_changed');
    record('preview_verified', { checks: Object.fromEntries(observed), stable_after: after, stable_unchanged: true });
    return receipt;
  } catch (error) {
    let code = error instanceof CdRejected ? error.message : 'ecommerce_pages_preview_failed';
    const patch = {};
    if (recorded && receipt.deployment_requested && baseline) {
      after ??= await stableSnapshot(provider, request).catch(() => null);
      if (after) {
        patch.stable_after = after;
        patch.stable_unchanged = stableUnchanged(baseline, after);
        if (!patch.stable_unchanged) code = 'ecommerce_pages_stable_deployment_changed';
      }
    }
    if (recorded || previous || !fs.existsSync(receiptFile)) record('preview_failed', { ...patch, error_code: code });
    throw new CdRejected(code);
  }
}

async function main() {
  const [artifactRoot, sourceSha, runId, runAttempt, receiptPath, extra] = process.argv.slice(2);
  requireCd(artifactRoot && isSha(sourceSha) && numeric(runId) && numeric(runAttempt) && receiptPath && !extra,
    'ecommerce_pages_preview_inputs_invalid');
  const { verifyEcommercePagesArtifact } = await import('./ecommerce-pages-artifact.mjs');
  const artifact = await verifyEcommercePagesArtifact(artifactRoot, { sourceSha, runId, runAttempt });
  const receiptFile = path.resolve(receiptPath);
  const root = path.resolve(artifactRoot);
  const receiptRelativePath = path.relative(root, receiptFile);
  requireCd(receiptRelativePath.startsWith('..' + path.sep) || path.isAbsolute(receiptRelativePath),
    'ecommerce_pages_receipt_must_be_outside_artifact');
  const receipt = await withPagesWorkspace(workspace => deliverPreview({ ...artifact, receiptFile,
    requireReconciliation: process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_RUN_ATTEMPT !== '1' },
  { provider: wranglerProvider(workspace, process.env) }));
  outputs({ preview_url: receipt.preview.url, deployment_id: receipt.preview.id });
  console.log(JSON.stringify(receipt));
}

async function withPagesWorkspace(work) {
  const tmpRoot = fs.realpathSync(os.tmpdir());
  const workspace = fs.mkdtempSync(path.join(tmpRoot, 'nodia-ecommerce-pages-'));
  try {
    return await work(workspace);
  } finally {
    requireCd(path.dirname(fs.realpathSync(workspace)) === tmpRoot, 'ecommerce_pages_temp_workspace_invalid');
    fs.rmSync(workspace, { recursive: true, force: true });
  }
}

export { cloudflareCredentials, deployment, observe as observePagesRoute, readProject, stableSnapshot,
  withPagesWorkspace, wranglerProvider };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(); }
  catch (error) {
    console.error(JSON.stringify({ status: 'preview_failed', error_code: error instanceof CdRejected ? error.message : 'ecommerce_pages_preview_failed',
      automatic_retry_allowed: false }));
    process.exitCode = 1;
  }
}
