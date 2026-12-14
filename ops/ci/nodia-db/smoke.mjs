import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { CdRejected, requireCd } from '../cd-github.mjs';
import { buildMarkerPath, productionOrigin } from './pages.mjs';

const pagesOrigin = /^https:\/\/(?:([a-f0-9]{8})\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev\/?$/;
const assetPath = /^assets\/[\w.-]+-[\w-]{8}\.(js|css|woff2?)$/;
const mime = {
  html: ['text/html'], json: ['application/json'], js: ['application/javascript', 'text/javascript'],
  css: ['text/css'], woff: ['font/woff'], woff2: ['font/woff2'],
};

// Compare with the trusted checkout, never with a policy supplied by an HTTP response.
const policy = readFileSync(new URL('../../../nodia-db/public/_headers', import.meta.url), 'utf8')
  .match(/^  Content-Security-Policy: (.+)$/m)?.[1];

function verifyHeaders({ headers, status }, type, preview, immutable) {
  const actual = headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  requireCd(mime[type].includes(actual), 'nodia_db_smoke_mime');
  requireCd(headers.get('x-content-type-options') === 'nosniff', 'nodia_db_smoke_nosniff');
  if (type === 'html' || type === 'js') {
    requireCd(policy && headers.get('content-security-policy') === policy, 'nodia_db_smoke_csp');
  }
  if (type === 'html' && status === 200) {
    requireCd(headers.get('x-frame-options')?.toUpperCase() === 'SAMEORIGIN' &&
      headers.get('referrer-policy') === 'no-referrer', 'nodia_db_smoke_document_policy');
    requireCd(!preview || /(?:^|,)\s*noindex\s*(?:,|$)/i.test(headers.get('x-robots-tag') ?? ''),
      'nodia_db_smoke_preview_indexable');
  }
  const directives = (headers.get('cache-control') ?? '').toLowerCase().split(',').map(value => value.trim());
  if (immutable) {
    requireCd(directives.includes('immutable') && directives.includes('max-age=31536000') &&
      !directives.includes('no-store') && !directives.includes('no-cache'), 'nodia_db_smoke_asset_cache');
  } else {
    requireCd(!directives.includes('immutable') && (directives.includes('no-store') ||
      (type !== 'json' && directives.includes('no-cache'))), 'nodia_db_smoke_cache');
  }
}

async function check({ origin, preview, fetchImpl }, path, file, status = 200) {
  const type = file.path.split('.').at(-1);
  try {
    const response = await fetchImpl(origin + path, {
      credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20_000),
    });
    try {
      requireCd(response.status === status && !response.redirected, 'nodia_db_smoke_status');
      verifyHeaders(response, type, preview, assetPath.test(file.path));
      const hash = createHash('sha256');
      let bytes = 0;
      for await (const chunk of response.body ?? []) {
        bytes += chunk.byteLength;
        requireCd(bytes <= file.bytes, 'nodia_db_smoke_size');
        hash.update(chunk);
      }
      requireCd(bytes === file.bytes && hash.digest('hex') === file.sha256, 'nodia_db_smoke_digest');
    } finally {
      if (!response.bodyUsed) await response.body?.cancel();
    }
  } catch (error) {
    if (error instanceof CdRejected) throw error;
    throw new CdRejected('nodia_db_smoke_request_failed');
  }
}

// The caller authenticates the project, deployment and manifest before this public read.
export async function smoke({ url, manifest, fetchImpl = fetch }) {
  const preview = manifest?.branch === 'development';
  const match = typeof url === 'string' && pagesOrigin.exec(url);
  const canonical = manifest?.branch === 'master' && (url === productionOrigin || url === productionOrigin + '/');
  requireCd(canonical || (match && match[0] === url && (!preview || match[1])), 'nodia_db_smoke_origin');
  requireCd((preview || manifest?.branch === 'master') && Array.isArray(manifest.files), 'nodia_db_smoke_manifest');
  const context = { origin: new URL(url).origin, preview, fetchImpl };
  const get = path => manifest.files.find(file => file.path === path);
  const assets = manifest.files.filter(file => assetPath.test(file.path));
  const index = get('index.html');
  const marker = get(buildMarkerPath.slice(1));
  const worker = get('offline.js');
  const missing = get('assets/404.html');
  requireCd(index && marker && worker && missing && assets.some(file => file.path.endsWith('.js')) &&
    assets.some(file => file.path.endsWith('.css')), 'nodia_db_smoke_manifest');

  // Check identity before testing deeper routes. Pages redirects /index.html to /.
  await check(context, buildMarkerPath, marker);
  await Promise.all([
    check(context, '/', index),
    check(context, '/diagrams/db06-smoke', index),
    check(context, '/offline.js', worker),
    check(context, '/assets/missing.js', missing, 404),
  ]);
  for (let i = 0; i < assets.length; i += 6) {
    await Promise.all(assets.slice(i, i + 6).map(file => check(context, '/' + file.path, file)));
  }
  const files = [index, marker, worker, missing, ...assets];
  return {
    url: context.origin, checkedAt: new Date().toISOString(),
    files: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0),
  };
}
