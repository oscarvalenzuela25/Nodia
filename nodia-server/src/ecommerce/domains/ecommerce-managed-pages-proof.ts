import { ecommerceError } from '../ecommerce-errors.js';

export const managedPagesPilot = Object.freeze({
  name: 'nodia-ecommerce-pilot',
  hostname: 'nodia-ecommerce-pilot.pages.dev',
  productionBranch: 'piloto',
});

export interface ManagedPagesCredentials {
  accountId: string;
  apiToken: string;
  projectId: string;
}

const deadlineMs = 8_000;
const maxProjectBytes = 2 * 1024 * 1024;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readProjectPayload(response: Response): Promise<unknown> {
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
      if (count > maxProjectBytes) throw new Error('oversized project body');
      chunks.push(Buffer.from(value));
    }
  } finally {
    if (!complete) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** Only this exact project may be linked by the operator command. The caller cannot supply an origin. */
export async function verifyManagedPagesProject(
  { accountId, apiToken, projectId }: ManagedPagesCredentials, request = fetch,
): Promise<string> {
  if (!/^[a-f0-9]{32}$/i.test(accountId) || !/^[\x21-\x7e]{1,2048}$/.test(apiToken) ||
      !/^[A-Za-z0-9-]{1,128}$/.test(projectId)) {
    throw ecommerceError(503, 'MANAGED_PAGES_CONFIGURATION_REQUIRED', 'managed_pages_configuration_required');
  }

  const { name, hostname, productionBranch } = managedPagesPilot;
  let payload: unknown;
  try {
    const response = await request(
      'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/pages/projects/' + name,
      {
        headers: { Authorization: 'Bearer ' + apiToken, Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(deadlineMs),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('project read failed');
    }
    payload = await readProjectPayload(response);
  } catch {
    // Vendor messages and transport errors must never reach output or audit.
    throw ecommerceError(503, 'MANAGED_PAGES_PROOF_UNAVAILABLE', 'managed_pages_proof_unavailable');
  }

  if (!record(payload) || payload.success !== true || !Array.isArray(payload.errors) || payload.errors.length ||
      !record(payload.result) || payload.result.id !== projectId || payload.result.name !== name ||
      payload.result.subdomain !== hostname || payload.result.production_branch !== productionBranch ||
      payload.result.source != null) {
    throw ecommerceError(409, 'MANAGED_PAGES_PROJECT_MISMATCH', 'managed_pages_project_mismatch');
  }

  try {
    const response = await request('https://' + hostname + '/', {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(deadlineMs),
    });
    if (!response.ok) throw new Error('HTTPS test failed');
  } catch {
    throw ecommerceError(503, 'MANAGED_PAGES_HTTPS_UNAVAILABLE', 'managed_pages_https_unavailable');
  }

  return projectId;
}
