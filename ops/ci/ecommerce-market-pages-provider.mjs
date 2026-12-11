import { setTimeout as sleep } from 'node:timers/promises';
import { CdRejected, isHex, isSha, requireCd } from './cd-github.mjs';
import { canonicalHost, pagesProject } from './ecommerce-pages-artifact.mjs';
import { cloudflareCredentials, deployment, readProject, stableSnapshot, withPagesWorkspace, wranglerProvider } from './ecommerce-pages-preview.mjs';

const branches = new Set(['ec-f1-21-naranjo', 'ec-f1-21-bruma']);
const missingDeployment = 8000009;
const notReady = 'ecommerce_market_pages_preview_not_ready';

export function createMarketPagesProvider({ branch, environment = process.env }, {
  request = fetch,
  wait = sleep,
  upload = (directory, sourceSha, marker) => withPagesWorkspace(workspace =>
    wranglerProvider(workspace, environment, request, branch).submit(directory, { source_sha: sourceSha }, marker)),
} = {}) {
  requireCd(branches.has(branch), 'ecommerce_market_pages_preview_branch_invalid');
  const credentials = cloudflareCredentials(environment);
  requireCd(credentials, 'ecommerce_market_pages_credentials_required');
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + credentials.account + '/pages/projects/' + pagesProject;
  const alias = 'https://' + branch + '.' + canonicalHost;
  const markerPrefix = 'nodia-ecommerce-market-preview:v1:' + branch + ':';

  function validateMarker(identity) {
    const { sourceSha, marker } = identity ?? {};
    requireCd(isSha(sourceSha) && typeof marker === 'string' &&
      marker.startsWith(markerPrefix) && isHex(marker.slice(markerPrefix.length)),
    'ecommerce_market_pages_revision_identity_invalid');
  }

  async function pages(resource, method = 'GET') {
    let response;
    let body;
    try {
      response = await request(base + resource, {
        method, redirect: 'error', signal: AbortSignal.timeout(20_000),
        headers: { Authorization: 'Bearer ' + credentials.token, Accept: 'application/json' },
      });
      body = await response.json();
    } catch {
      throw new CdRejected('ecommerce_market_pages_' + (method === 'DELETE' ? 'revoke_outcome_unknown' : 'read_failed'));
    }
    if (response.status === 404 && body?.success === false &&
      body.errors?.length === 1 && body.errors[0]?.code === missingDeployment) return null;
    requireCd(response.ok && body?.success === true && (!Object.hasOwn(body, 'errors') ||
      Array.isArray(body.errors) && body.errors.length === 0) && Object.hasOwn(body, 'result'),
    'ecommerce_market_pages_api_rejected');
    return body;
  }

  function preview(record, identity) {
    const trigger = record?.deployment_trigger?.metadata;
    requireCd(record?.project_name === pagesProject && record.environment === 'preview' && trigger?.branch === branch &&
      trigger.commit_hash === identity.sourceSha && trigger.commit_message === identity.marker,
    'ecommerce_market_pages_preview_identity_mismatch');
    const reference = deployment(record.id, record.url);
    const status = record.latest_stage?.status;
    requireCd(record.latest_stage?.name === 'deploy' && status === 'success', notReady);
    return reference;
  }

  async function find(identity) {
    validateMarker(identity);
    const matches = [];
    const pageSize = 25;
    const pageLimit = 80;
    for (let page = 1; page <= pageLimit; page++) {
      const result = await pages('/deployments?env=preview&per_page=' + pageSize + '&page=' + page);
      requireCd(Array.isArray(result?.result) && result.result.length <= pageSize &&
        (result.result_info?.page === undefined || result.result_info.page === page), 'ecommerce_market_pages_preview_history_invalid');
      for (const entry of result.result) {
        const trigger = entry?.deployment_trigger?.metadata;
        if (trigger?.branch === branch && trigger.commit_hash === identity.sourceSha && trigger.commit_message === identity.marker) {
          matches.push(entry);
        }
      }
      if (result.result.length < pageSize) break;
      requireCd(page < pageLimit, 'ecommerce_market_pages_preview_history_incomplete');
    }
    requireCd(matches.length <= 1, 'ecommerce_market_pages_preview_identity_ambiguous');
    return matches.length ? preview(matches[0], identity) : null;
  }

  async function production() {
    const state = await stableSnapshot({ production: () => readProject(credentials, request) }, request);
    return { id: state.deployment_id, homeSha256: state.home_sha256 };
  }

  async function publish({ directory, sourceSha, marker, beforeUpload = async () => {} }) {
    const identity = { sourceSha, marker };
    requireCd(!await find(identity), 'ecommerce_market_pages_existing_preview_requires_reconciliation');
    await readProject(credentials, request);
    await beforeUpload();
    const submitted = await upload(directory, sourceSha, marker);
    for (let attempt = 0; attempt < 6; attempt++) {
      if (attempt > 0) await wait(1500);
      let confirmed;
      try { confirmed = await find(identity); }
      catch (error) {
        if (!(error instanceof CdRejected) ||
          ![notReady, 'ecommerce_market_pages_read_failed'].includes(error.message)) throw error;
      }
      if (confirmed) {
        requireCd(!submitted || submitted.id === confirmed.id && submitted.url === confirmed.url,
          'ecommerce_market_pages_preview_receipt_mismatch');
        return confirmed;
      }
    }
    return null;
  }

  async function revoke({ deployment: retired, sourceSha, marker, active }) {
    validateMarker({ sourceSha, marker });
    validateMarker(active);
    const old = deployment(retired?.id, retired?.url);
    const current = deployment(active?.id, active?.url);
    requireCd(old.id !== current.id && old.url !== current.url, 'ecommerce_market_pages_release_still_active');
    const canonical = await readProject(credentials, request);
    requireCd(old.id !== canonical.id && old.url !== canonical.url && current.id !== canonical.id && current.url !== canonical.url,
      'ecommerce_market_pages_canonical_deployment_protected');
    const activeRecord = (await pages('/deployments/' + current.id))?.result;
    const proved = preview(activeRecord, active);
    requireCd(proved.id === current.id && proved.url === current.url &&
      Array.isArray(activeRecord.aliases) && activeRecord.aliases.includes(alias),
    'ecommerce_market_pages_current_alias_unconfirmed');
    const resource = '/deployments/' + old.id;
    const oldRecord = await pages(resource);
    if (oldRecord === null) return;
    const prior = preview(oldRecord.result, { sourceSha, marker });
    requireCd(prior.id === old.id && prior.url === old.url &&
      (oldRecord.result.aliases === null || Array.isArray(oldRecord.result.aliases) && oldRecord.result.aliases.length === 0),
    'ecommerce_market_pages_prior_release_still_aliased');
    try {
      // The provider still rejects deletion if an alias has moved back since the read.
      await pages(resource, 'DELETE');
    } catch {
      // A failed response can arrive after deletion. Reconcile by ID without replaying DELETE.
    }
    for (let attempt = 0; attempt < 6; attempt++) {
      if (attempt > 0) await wait(1500);
      try { if (await pages(resource) === null) return; }
      catch (error) {
        if (!(error instanceof CdRejected) || error.message !== 'ecommerce_market_pages_read_failed') throw error;
      }
    }
    throw new CdRejected('ecommerce_market_pages_revoke_unconfirmed');
  }

  return { alias, production, find, publish, revoke };
}
