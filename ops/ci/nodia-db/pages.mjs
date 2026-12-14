import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { CdRejected, requireCd } from '../cd-github.mjs';

export const project = 'nodia-db-editor';
export const productionOrigin = 'https://db.nodia-tools.cv';
export const buildMarkerPath = '/nodia-db-build.json';
export const lab = 'nodia-db-rollback-lab';
const cli = fileURLToPath(new URL('../ecommerce-pages-tools/node_modules/wrangler/bin/wrangler.js', import.meta.url));
const run = promisify(execFile);

export function deploymentId(value) {
  return typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
}

export function pagesClient(env = process.env, request = fetch) {
  const account = env.CLOUDFLARE_ACCOUNT_ID;
  const token = env.CLOUDFLARE_API_TOKEN;
  const name = env.NODIA_DB_PAGES_PROJECT;
  requireCd(name === project || (name === lab && env.GITHUB_ACTIONS !== 'true'), 'db_pages_project_forbidden');
  requireCd(/^[a-f0-9]{32}$/.test(account ?? '') && token && !/\s/.test(token), 'db_pages_credentials_required');
  const host = name + '.pages.dev';
  const root = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/pages/projects/' + name;

  async function api(resource, method = 'GET') {
    try {
      const response = await request(root + resource, { method, redirect: 'error', signal: AbortSignal.timeout(20_000),
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } });
      requireCd(response.ok, 'db_pages_http_' + response.status);
      const data = await response.json();
      requireCd(data?.success === true && data.result, 'db_pages_invalid_response');
      return data.result;
    } catch (error) {
      if (error instanceof CdRejected) throw error;
      throw new CdRejected('db_pages_request_failed');
    }
  }

  return {
    name, origin: 'https://' + host,
    async baseline() {
      const info = await api('');
      requireCd(info.name === name && info.subdomain === host && !info.source &&
        info.production_branch === 'master' && Object.hasOwn(info, 'canonical_deployment'),
      'db_pages_wrong_target');
      const active = info.canonical_deployment;
      if (active === null) return null;
      requireCd(active?.environment === 'production' && deploymentId(active.id) &&
        active.deployment_trigger?.metadata?.branch === 'master', 'db_pages_bad_baseline');
      return active.id;
    },
    async history(environment) {
      requireCd(['preview', 'production'].includes(environment), 'db_pages_environment_invalid');
      const found = [];
      for (let page = 1; page <= 10; page++) {
        const rows = await api('/deployments?env=' + environment + '&per_page=25&page=' + page);
        requireCd(Array.isArray(rows) && rows.length <= 25, 'db_pages_history_invalid');
        found.push(...rows);
        if (rows.length < 25) return found;
      }
      throw new CdRejected('db_pages_history_limit');
    },
    async rollback(id) {
      requireCd(deploymentId(id), 'db_pages_rollback_id_invalid');
      await api('/deployments/' + id + '/rollback', 'POST');
    },
    async deploy(directory, manifest, marker) {
      const cwd = mkdtempSync(path.join(tmpdir(), 'nodia-db-pages-'));
      try {
        const system = ['PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP', 'TMPDIR'];
        const clean = Object.fromEntries(system.filter(key => env[key]).map(key => [key, env[key]]));
        await run(process.execPath, [cli, 'pages', 'deploy', path.resolve(directory), '--project-name', name,
          '--branch', manifest.branch, '--commit-hash', manifest.source_sha, '--commit-message', marker,
          '--commit-dirty=false'], {
          cwd, windowsHide: true, timeout: 180_000, maxBuffer: 2 * 1024 * 1024,
          env: { ...clean, CI: 'true', WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: path.join(cwd, 'wrangler.log'),
            CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token },
        });
      } catch {
        throw new CdRejected('db_pages_submission_uncertain');
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
  };
}
