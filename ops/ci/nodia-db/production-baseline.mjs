import { isSha, numeric } from '../cd-github.mjs';
import { buildMarkerPath, productionOrigin } from './pages.mjs';

export async function readProductionDbSha(request = fetch) {
  try {
    const response = await request(productionOrigin + buildMarkerPath, {
      credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10_000),
    });
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    const cache = response.headers.get('cache-control')?.toLowerCase().split(',').map(value => value.trim());
    if (response.status !== 200 || response.redirected || mime !== 'application/json' || !cache?.includes('no-store')) {
      await response.body?.cancel();
      return null;
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of response.body ?? []) {
      size += chunk.byteLength;
      if (size > 1024) return null;
      chunks.push(chunk);
    }
    const marker = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return isSha(marker?.source_sha) && numeric(marker.ci_run_id) && numeric(marker.ci_run_attempt)
      ? marker.source_sha : null;
  } catch {
    return null;
  }
}
