// Seal the checked storefront build for staged adoption.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { inventory } from '../production/package-backend-release.mjs';
import { ciIdentity, digestFile } from './artifact-release.mjs';
import { isSha, numeric, repository, requireCd, safeFailure } from './cd-github.mjs';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const manifestName = 'ecommerce-commercial-release.json';
const entrypoint = 'runtime/start.mjs';
const runtimeFiles = [entrypoint, 'runtime/render.mjs', 'runtime/catalog-artifacts.mjs',
  'runtime/catalog-cache-policy.mjs', 'runtime/catalog-document-cache.mjs'];
const packageFiles = ['package.json', 'package-lock.json'];
const fixedFiles = [...runtimeFiles, ...packageFiles];
const clientAsset = /^build\/client\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2?)$/;
const serverAsset = /^build\/server\/assets\/[A-Za-z0-9_.-]+\.js$/;
const configInputs = ['react-router.config.ts', 'vite.config.ts', 'package.json', 'package-lock.json'];
const contractInputs = ['src/routes.ts', 'src/storefront/bootstrap.server.ts', 'src/commerce/transport.server.ts'];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const readJson = filename => JSON.parse(fs.readFileSync(filename, 'utf8'));

function directory(filename) {
  const info = fs.lstatSync(filename, { throwIfNoEntry: false });
  requireCd(info?.isDirectory() && !info.isSymbolicLink(), 'ecommerce_commercial_directory_invalid');
  return fs.readdirSync(filename);
}

function regularFile(filename) {
  const info = fs.lstatSync(filename, { throwIfNoEntry: false });
  requireCd(info?.isFile() && !info.isSymbolicLink(), 'ecommerce_commercial_file_invalid');
  return info;
}

function requireEntries(location, expected) {
  requireCd(isDeepStrictEqual(directory(location).sort(), [...expected].sort()), 'ecommerce_commercial_layout_invalid');
}

function buildFiles(app) {
  const build = path.join(app, 'build');
  requireEntries(build, ['client', 'server']);
  requireEntries(path.join(build, 'client'), ['assets']);
  const serverEntries = directory(path.join(build, 'server'));
  requireCd(serverEntries.includes('index.js') && serverEntries.every(name => ['index.js', 'assets'].includes(name)),
    'ecommerce_commercial_build_incomplete');
  // Source inventory rejects symbolic links. The layout above also excludes its omitted root .git entry.
  const files = inventory(build, { source: true }).map(({ path: name, bytes, sha256 }) => ({
    path: 'build/' + name, bytes, sha256,
  }));
  requireCd(files.some(file => clientAsset.test(file.path) && file.path.endsWith('.js')) && files.some(file =>
    file.path === 'build/server/index.js' && file.bytes > 0), 'ecommerce_commercial_build_incomplete');
  requireCd(files.every(file => file.path === 'build/server/index.js' || serverAsset.test(file.path) || clientAsset.test(file.path)),
    'ecommerce_commercial_build_file_invalid');
  requireCd(files.length <= 4096 && files.every(file => file.bytes <= 32 * 1024 * 1024) &&
    files.reduce((bytes, file) => bytes + file.bytes, 0) <= 128 * 1024 * 1024,
  'ecommerce_commercial_build_limit');
  return files;
}

function appFiles(app, installed) {
  requireEntries(app, ['build', 'runtime', ...packageFiles, ...(installed ? ['node_modules'] : [])]);
  if (installed) directory(path.join(app, 'node_modules'));
  requireEntries(path.join(app, 'runtime'), runtimeFiles.map(name => path.basename(name)));
  const inputs = fixedFiles.map(name => {
    const filename = path.join(app, name);
    return { path: name, bytes: regularFile(filename).size, sha256: digestFile(filename) };
  });
  const files = [...buildFiles(app), ...inputs].sort((a, b) => a.path < b.path ? -1 : 1);
  requireCd(new Set(files.map(file => file.path.toLowerCase())).size === files.length, 'ecommerce_commercial_file_collision');
  return files;
}

function snapshotInputs(source, names) {
  return digest(names.map(name => {
    const filename = path.join(source, name);
    regularFile(filename);
    return [name, digestFile(filename)];
  }));
}

function checkoutIdentity(root) {
  const git = args => execFileSync('git', ['-C', root, '-c', 'core.fsmonitor=false', ...args], {
    encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024,
  }).trim();
  const sourceSha = git(['rev-parse', '--verify', 'HEAD']);
  requireCd(isSha(sourceSha), 'ecommerce_commercial_source_required');
  return { sourceSha, dirty: Boolean(git(['status', '--porcelain=v1', '--untracked-files=all'])) };
}

function releaseMetadata(app, source, provenance, installed) {
  const files = appFiles(app, installed);
  const pkg = readJson(path.join(app, 'package.json'));
  const lock = readJson(path.join(app, 'package-lock.json'));
  requireCd(pkg.name === 'nodia-ecommerce' && pkg.type === 'module' && typeof pkg.packageManager === 'string' &&
    lock.name === pkg.name && lock.version === pkg.version && lock.lockfileVersion === 3 &&
    isDeepStrictEqual(lock.packages?.['']?.dependencies, pkg.dependencies), 'ecommerce_commercial_lock_invalid');
  return {
    schema_version: 1,
    component: 'nodia-ecommerce',
    profile: 'commercial-staging',
    provenance,
    runtime: { kind: 'node-ssr', node_version: process.versions.node, entrypoint,
      package_manager: pkg.packageManager, lock_sha256: files.find(file => file.path === 'package-lock.json').sha256 },
    build_configuration_sha256: snapshotInputs(source, configInputs),
    contracts: { storefront_api: '/api/v1/ecommerce/storefront', checkout: 'lab-only',
      source_sha256: snapshotInputs(source, contractInputs) },
    public_asset_tree_sha256: digest(files.filter(file => clientAsset.test(file.path))),
    tree_sha256: digest(files),
    files,
  };
}

export function packEcommerceCommercialArtifact({ root = repoRoot, output, lab = false, environment = process.env }) {
  root = fs.realpathSync(root);
  const { sourceSha, dirty } = checkoutIdentity(root);
  let provenance;
  if (lab) {
    provenance = { kind: 'worktree', source_sha: sourceSha, worktree_changes: dirty };
  } else {
    const ci = ciIdentity(environment, sourceSha);
    requireCd(!dirty && ci.repository === repository, 'ecommerce_commercial_clean_ci_checkout_required');
    provenance = { kind: 'github-actions', source_sha: sourceSha, ci };
  }
  const requested = path.resolve(output);
  fs.mkdirSync(path.dirname(requested), { recursive: true, mode: 0o700 });
  const parent = fs.realpathSync(path.dirname(requested));
  const destination = path.join(parent, path.basename(requested));
  const relative = path.relative(root, destination);
  requireCd(lab || path.isAbsolute(relative) || relative.startsWith('..' + path.sep),
    'ecommerce_commercial_output_inside_checkout');
  requireCd(!fs.lstatSync(destination, { throwIfNoEntry: false }), 'ecommerce_commercial_output_exists');
  const source = path.join(root, 'nodia-ecommerce');
  directory(source);
  directory(path.join(source, 'runtime'));
  const build = buildFiles(source);
  const pending = fs.mkdtempSync(path.join(parent, '.ecommerce-commercial-'));
  try {
    const app = path.join(pending, 'app');
    for (const name of [...build.map(file => file.path), ...fixedFiles]) {
      const input = path.join(source, name);
      const target = path.join(app, name);
      regularFile(input);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(input, target, fs.constants.COPYFILE_EXCL);
    }
    const metadata = releaseMetadata(app, source, provenance, false);
    requireCd(isDeepStrictEqual(metadata.files.filter(file => file.path.startsWith('build/')), build),
      'ecommerce_commercial_build_changed');
    fs.writeFileSync(path.join(pending, manifestName), JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    fs.renameSync(pending, destination);
    return metadata;
  } catch (error) {
    fs.rmSync(pending, { recursive: true, force: true });
    throw error;
  }
}

export function verifyEcommerceCommercialArtifact(artifact, {
  root = repoRoot, sourceSha, runId, runAttempt, lab = false, installed = false,
} = {}) {
  requireEntries(artifact, ['app', manifestName]);
  const manifest = path.join(artifact, manifestName);
  requireCd(regularFile(manifest).size <= 2 * 1024 * 1024, 'ecommerce_commercial_manifest_limit');
  const metadata = readJson(manifest);
  const { provenance } = metadata;
  const checkout = checkoutIdentity(root);
  if (lab) {
    requireCd(isDeepStrictEqual(provenance, {
      kind: 'worktree', source_sha: checkout.sourceSha, worktree_changes: checkout.dirty,
    }), 'ecommerce_commercial_source_identity_invalid');
  } else {
    requireCd(isSha(sourceSha) && numeric(runId) && numeric(runAttempt) && checkout.sourceSha === sourceSha &&
      provenance?.kind === 'github-actions' && provenance.source_sha === sourceSha && provenance.ci?.repository === repository &&
      provenance.ci.run_id === runId && provenance.ci.run_attempt === runAttempt &&
      ['push', 'pull_request', 'workflow_dispatch'].includes(provenance.ci.event) &&
      /^refs\/(?:heads\/[A-Za-z0-9._/-]+|pull\/[0-9]+\/merge)$/.test(provenance.ci.ref),
    'ecommerce_commercial_source_identity_invalid');
  }
  requireCd(metadata.runtime?.node_version === process.versions.node, 'ecommerce_commercial_runtime_mismatch');
  const observed = releaseMetadata(path.join(artifact, 'app'), path.join(root, 'nodia-ecommerce'), provenance, installed);
  requireCd(isDeepStrictEqual(metadata, observed), 'ecommerce_commercial_digest_mismatch');
  return { metadata, manifestSha256: digestFile(manifest) };
}

function execute(args) {
  const [command, artifact, ...options] = args;
  const installed = ['verify', 'verify-lab'].includes(command) && options.at(-1) === '--installed';
  if (installed) options.pop();
  requireCd(artifact && ((['pack', 'pack-lab', 'verify-lab'].includes(command) && options.length === 0) ||
    (command === 'verify' && options.length === 3)), 'ecommerce_commercial_arguments_invalid');
  const lab = command.endsWith('-lab');
  const [sourceSha, runId, runAttempt] = options;
  const packed = command.startsWith('pack');
  let metadata;
  let manifestSha256;
  if (packed) {
    metadata = packEcommerceCommercialArtifact({ output: artifact, lab });
    manifestSha256 = digestFile(path.join(artifact, manifestName));
  } else {
    ({ metadata, manifestSha256 } = verifyEcommerceCommercialArtifact(artifact, { sourceSha, runId, runAttempt, lab, installed }));
  }
  return { status: packed ? 'packaged' : 'verified', ...metadata.provenance, node_version: metadata.runtime.node_version,
    manifest_sha256: manifestSha256, tree_sha256: metadata.tree_sha256, files: metadata.files.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(execute(process.argv.slice(2)))); }
  catch (error) {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  }
}
