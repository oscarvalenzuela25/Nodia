import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { inventory } from '../production/package-backend-release.mjs';
import { ciIdentity, digestFile } from './artifact-release.mjs';
import { isHex, isSha, numeric, repository, requireCd, safeFailure } from './cd-github.mjs';

export const pagesProject = 'nodia-ecommerce-pilot';
export const canonicalHost = pagesProject + '.pages.dev';
const manifestName = 'ecommerce-pages-release.json';
const rootFiles = new Set(['index.html', '404.html', 'productos.html', 'sitemap.xml', 'robots.txt', '_headers', 'ecommerce-build.json']);
const staticRoute = /^(?:productos|categorias|paginas)\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const asset = /^assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2?|png|jpe?g|webp|avif|svg)$/;
const media = /^media\/[a-f0-9-]{36}\/[a-f0-9]{64}$/;

export function ecommercePagesArtifactName({ sourceSha, runId, runAttempt }) {
  requireCd(isSha(sourceSha) && numeric(runId) && numeric(runAttempt), 'ecommerce_pages_ci_identity_invalid');
  return ['ecommerce-pages-preview', sourceSha, runId, runAttempt].join('-');
}

function regularDirectory(directory) {
  const entry = fs.lstatSync(directory);
  requireCd(entry.isDirectory() && !entry.isSymbolicLink(), 'ecommerce_pages_directory_invalid');
}

function previewFiles(directory) {
  regularDirectory(directory);
  const files = inventory(directory, { source: true }).map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 }));
  const paths = new Set(files.map(file => file.path));
  requireCd(files.length <= 20_000 &&
    ['index.html', '404.html', 'sitemap.xml', 'robots.txt', '_headers', 'ecommerce-build.json'].every(name => paths.has(name)) &&
    (paths.has('productos.html') || paths.has('productos/index.html')) &&
    files.some(file => asset.test(file.path) && file.path.endsWith('.js')),
  'ecommerce_pages_required_files_missing');
  requireCd(files.every(file => (file.bytes > 0 || asset.test(file.path) && file.path.endsWith('.js')) && file.bytes <= 25 * 1024 * 1024 &&
    (rootFiles.has(file.path) || staticRoute.test(file.path) || asset.test(file.path) || media.test(file.path))),
  'ecommerce_pages_unexpected_static_file');
  // inventory's source mode skips a top-level .git entry.
  requireCd(!fs.readdirSync(directory).includes('.git'), 'ecommerce_pages_unexpected_static_file');
  const headers = fs.readFileSync(path.join(directory, '_headers'), 'utf8');
  requireCd(/^\/\*\r?\n(?:[ \t]+[^\r\n]+\r?\n)*[ \t]+X-Robots-Tag:\s*noindex(?:[,\s]|$)/im.test(headers),
    'ecommerce_pages_noindex_required');
  return files;
}

const treeDigest = files => createHash('sha256').update(JSON.stringify(files)).digest('hex');

export function sealEcommercePagesArtifact(artifactRoot, serverBuild, environment = process.env) {
  regularDirectory(artifactRoot);
  const ci = ciIdentity(environment, environment.GITHUB_SHA);
  requireCd(ci.repository === repository && (ci.event === 'workflow_dispatch' ||
    ci.event === 'push' && ci.ref === 'refs/heads/development'), 'ecommerce_pages_ci_event_invalid');
  const directory = path.join(artifactRoot, 'site');
  regularDirectory(directory);
  const build = {
    profile: 'synthetic-preview',
    source_sha: environment.GITHUB_SHA,
    ci_run_id: ci.run_id,
    ci_run_attempt: ci.run_attempt,
    storefront_build_sha256: digestFile(serverBuild),
  };
  fs.writeFileSync(path.join(directory, 'ecommerce-build.json'), JSON.stringify(build) + '\n', { flag: 'wx' });
  const files = previewFiles(directory);
  const metadata = {
    schema_version: 1,
    component: 'nodia-ecommerce',
    runtime: 'cloudflare-pages-static',
    profile: 'synthetic-preview',
    project: pagesProject,
    canonical_host: canonicalHost,
    source_sha: environment.GITHUB_SHA,
    ci,
    storefront_build_sha256: build.storefront_build_sha256,
    tree_sha256: treeDigest(files),
    files,
  };
  fs.writeFileSync(path.join(artifactRoot, manifestName), JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' });
  return metadata;
}

export function verifyEcommercePagesArtifact(artifactRoot, { sourceSha, runId, runAttempt }) {
  ecommercePagesArtifactName({ sourceSha, runId, runAttempt });
  regularDirectory(artifactRoot);
  requireCd(fs.readdirSync(artifactRoot).sort().join(',') === manifestName + ',site', 'ecommerce_pages_artifact_contents_invalid');
  const manifestFile = path.join(artifactRoot, manifestName);
  const manifest = fs.lstatSync(manifestFile);
  requireCd(manifest.isFile() && !manifest.isSymbolicLink() && manifest.size <= 12 * 1024 * 1024,
    'ecommerce_pages_manifest_invalid');
  const metadata = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  requireCd(metadata?.schema_version === 1 && metadata.component === 'nodia-ecommerce' &&
    metadata.runtime === 'cloudflare-pages-static' && metadata.profile === 'synthetic-preview' &&
    metadata.source_sha === sourceSha && metadata.ci?.repository === repository &&
    metadata.ci.run_id === runId && metadata.ci.run_attempt === runAttempt &&
    (metadata.ci.event === 'workflow_dispatch' && metadata.ci.ref?.startsWith('refs/heads/') ||
      metadata.ci.event === 'push' && metadata.ci.ref === 'refs/heads/development') &&
    metadata.project === pagesProject && metadata.canonical_host === canonicalHost &&
    isHex(metadata.storefront_build_sha256) && isHex(metadata.tree_sha256),
  'ecommerce_pages_artifact_identity_invalid');
  const directory = path.join(artifactRoot, 'site');
  const files = previewFiles(directory);
  requireCd(treeDigest(files) === metadata.tree_sha256 && JSON.stringify(files) === JSON.stringify(metadata.files),
    'ecommerce_pages_artifact_digest_mismatch');
  const build = JSON.parse(fs.readFileSync(path.join(directory, 'ecommerce-build.json'), 'utf8'));
  requireCd(build?.profile === metadata.profile && build.source_sha === sourceSha && build.ci_run_id === runId &&
    build.ci_run_attempt === runAttempt && build.storefront_build_sha256 === metadata.storefront_build_sha256,
  'ecommerce_pages_build_marker_invalid');
  return { directory, metadata };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [operation, root, first, second, third] = process.argv.slice(2);
    requireCd(root && first && ['seal', 'verify'].includes(operation), 'ecommerce_pages_artifact_command_invalid');
    const metadata = operation === 'seal'
      ? sealEcommercePagesArtifact(root, first)
      : verifyEcommercePagesArtifact(root, { sourceSha: first, runId: second, runAttempt: third }).metadata;
    console.log(JSON.stringify({ files: metadata.files.length, tree_sha256: metadata.tree_sha256,
      storefront_build_sha256: metadata.storefront_build_sha256 }));
  } catch (error) {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  }
}
