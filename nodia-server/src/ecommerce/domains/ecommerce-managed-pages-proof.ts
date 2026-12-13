import { ecommerceError } from '../ecommerce-errors.js';

export const managedPagesPilot = Object.freeze({
  name: 'nodia-ecommerce-pilot',
  hostname: 'nodia-ecommerce-pilot.pages.dev',
  customHostname: 'ecommerce.nodia-tools.cv',
  productionBranch: 'piloto',
});

export interface ManagedPagesCredentials {
  accountId: string;
  apiToken: string;
  projectId: string;
}

const deadlineMs = 8_000;
const maxPagesResponseBytes = 2 * 1024 * 1024;

export function isManagedPagesHostname(hostname: string): boolean {
  return hostname === managedPagesPilot.hostname || hostname === managedPagesPilot.customHostname;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readPagesPayload(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('missing project body');
  const chunks: Buffer[] = [];
  let count = 0;
  let complete = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        complete = true;
        return JSON.parse(Buffer.concat(chunks, count).toString('utf8')) as unknown;
      }
      count += value.length;
      if (count > maxPagesResponseBytes) throw new Error('oversized Pages response');
      chunks.push(Buffer.from(value));
    }
  } finally {
    if (!complete) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

async function readPagesResource(url: string, apiToken: string, signal: AbortSignal, request: typeof fetch) {
  let payload: unknown;
  try {
    const response = await request(url, {
      headers: { Authorization: 'Bearer ' + apiToken, Accept: 'application/json' },
      redirect: 'error',
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Pages read failed');
    }
    payload = await readPagesPayload(response);
  } catch {
    // Do not include provider response bodies or transport errors in receipts.
    throw ecommerceError(503, 'MANAGED_PAGES_PROOF_UNAVAILABLE', 'managed_pages_proof_unavailable');
  }

  if (!record(payload) || payload.success !== true || !Array.isArray(payload.errors) || payload.errors.length ||
      !record(payload.result)) return null;
  return payload.result;
}

/** The operator may link either hostname of this exact Pages project. */
export async function verifyManagedPagesProject(
  { accountId, apiToken, projectId }: ManagedPagesCredentials, hostname: string, request = fetch,
): Promise<string> {
  if (!isManagedPagesHostname(hostname)) {
    throw ecommerceError(400, 'INVALID_DOMAIN', 'invalid_domain');
  }
  if (!/^[a-f0-9]{32}$/i.test(accountId) || !/^[\x21-\x7e]{1,2048}$/.test(apiToken) ||
      !/^[A-Za-z0-9-]{1,128}$/.test(projectId)) {
    throw ecommerceError(503, 'MANAGED_PAGES_CONFIGURATION_REQUIRED', 'managed_pages_configuration_required');
  }

  const { name, hostname: projectHostname, customHostname, productionBranch } = managedPagesPilot;
  const projectUrl = 'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/pages/projects/' + name;
  const signal = AbortSignal.timeout(deadlineMs);
  const project = await readPagesResource(projectUrl, apiToken, signal, request);
  if (!project || project.id !== projectId || project.name !== name || project.subdomain !== projectHostname ||
      project.production_branch !== productionBranch || project.source != null) {
    throw ecommerceError(409, 'MANAGED_PAGES_PROJECT_MISMATCH', 'managed_pages_project_mismatch');
  }

  if (hostname === customHostname) {
    const association = await readPagesResource(projectUrl + '/domains/' + customHostname, apiToken, signal, request);
    if (association?.name !== customHostname || association.status !== 'active') {
      throw ecommerceError(409, 'MANAGED_PAGES_DOMAIN_MISMATCH', 'domain_not_verifiable');
    }
  }

  try {
    const response = await request('https://' + hostname + '/', {
      method: 'HEAD',
      redirect: 'error',
      signal,
    });
    if (!response.ok) throw new Error('HTTPS test failed');
  } catch {
    throw ecommerceError(503, 'MANAGED_PAGES_HTTPS_UNAVAILABLE', 'managed_pages_https_unavailable');
  }

  return projectId;
}
