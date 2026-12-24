import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { CdRejected, isHex, isSha, numeric, requireCd, safeFailure } from '../cd-github.mjs';

export const MAX_ARCHIVE_BYTES = 64 * 1024 * 1024;
const limits = { entries: 1024, file: 25 * 1024 * 1024, total: 96 * 1024 * 1024, manifest: 1024 * 1024 };
const markerName = 'nodia-db-build.json';
const publicRoot = fileURLToPath(new URL('../../../nodia-db/public/', import.meta.url));
const required = ['index.html', '_headers', 'offline.js', 'favicon-32x32.png', 'assets/404.html',
  'licenses/tweakcn.txt', 'licenses/dbml-parse.txt', 'licenses/lodash-es.txt', 'licenses/luxon.txt', 'licenses/pathe.txt'];
const licensedAssets = [
  [/^assets\/driver\.js-[\w-]{8}\.js$/, 'licenses/driver-js.txt'],
  [/^assets\/barlow-semi-condensed-latin-600-normal-[\w-]{8}\.woff2?$/, 'licenses/barlow-semi-condensed.txt'],
  [/^assets\/ibm-plex-sans-latin-wght-normal-[\w-]{8}\.woff2$/, 'licenses/ibm-plex-sans.txt'],
];
const optionalLicenses = [...licensedAssets.map(([, license]) => license), 'licenses/devicon.txt'];
const asset = /^assets\/[\w-][\w.-]*-[\w-]{8}\.(?:js|css|woff2?)$/;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const encode = value => JSON.stringify(value) + '\n';

export function artifactName({ sha, runId, attempt }) {
  requireCd(isSha(sha) && numeric(runId) && numeric(attempt), 'nodia_db_ci_identity_invalid');
  return ['nodia-db', sha, runId, attempt].join('-');
}

function marker(identity) {
  artifactName(identity);
  requireCd(['development', 'master'].includes(identity.branch), 'nodia_db_branch_invalid');
  return { source_sha: identity.sha, ci_run_id: identity.runId, ci_run_attempt: identity.attempt };
}

function regularDirectory(directory) {
  requireCd(fs.lstatSync(directory).isDirectory(), 'nodia_db_directory_invalid');
}

function regularFile(filename, limit) {
  const entry = fs.lstatSync(filename);
  requireCd(entry.isFile() && entry.nlink === 1 && entry.size > 0 && entry.size <= limit, 'nodia_db_file_invalid');
  return entry.size;
}

// Copy only the inspected bytes. Neither packaging nor deployment executes the candidate.
function inventory(directory, { copyTo, packaged = false } = {}) {
  regularDirectory(directory);
  const files = [];
  const paths = new Set();
  let bytes = 0;
  function visit(prefix) {
    for (const name of fs.readdirSync(path.join(directory, prefix))) {
      const file = prefix + name;
      const source = path.join(directory, file);
      if (file === 'assets' || file === 'licenses') {
        regularDirectory(source);
        if (copyTo) fs.mkdirSync(path.join(copyTo, file));
        visit(file + '/');
        continue;
      }
      requireCd(required.includes(file) || optionalLicenses.includes(file) || (packaged && file === markerName) || asset.test(file),
        'nodia_db_unexpected_static_file');
      const key = file.toLowerCase();
      requireCd(!paths.has(key), 'nodia_db_duplicate_file');
      paths.add(key);
      const size = regularFile(source, limits.file);
      bytes += size;
      requireCd(bytes <= limits.total && files.length < limits.entries - 4, 'nodia_db_site_limit');
      const content = fs.readFileSync(source);
      if (file === '_headers' || file === 'assets/404.html') {
        requireCd(content.equals(fs.readFileSync(path.join(publicRoot, file))), 'nodia_db_pages_policy_mismatch');
      }
      if (copyTo) fs.writeFileSync(path.join(copyTo, file), content, { flag: 'wx' });
      files.push({ path: file, bytes: content.length, sha256: sha256(content) });
    }
  }
  visit('');
  requireCd(required.every(file => paths.has(file)) && (!packaged || paths.has(markerName)) &&
    files.some(file => file.path.endsWith('.css')), 'nodia_db_required_file_missing');
  for (const [pattern, license] of licensedAssets) {
    requireCd(!files.some(file => pattern.test(file.path)) || paths.has(license), 'nodia_db_required_file_missing');
  }
  const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
  const entry = html.match(/<script[^>]+type="module"[^>]+src="\/(assets\/[^"\s]+\.js)"/)?.[1];
  requireCd(files.some(file => file.path === entry), 'nodia_db_spa_entry_invalid');
  return files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

export function verifyStaticBuild(dist) {
  inventory(path.resolve(dist));
}

function manifest(directory, identity, versions) {
  const expected = marker(identity);
  requireCd(fs.readFileSync(path.join(directory, markerName), 'utf8') === encode(expected),
    'nodia_db_marker_invalid');
  const files = inventory(directory, { packaged: true });
  const { node, npm, vite } = versions ?? {};
  requireCd([node, npm, vite].every(version => typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version)),
    'nodia_db_build_versions_invalid');
  return { schema_version: 1, component: 'nodia-db', ...expected, branch: identity.branch,
    versions: { node, npm, vite }, tree_sha256: sha256(JSON.stringify(files)), files };
}

export function verifyArtifact({ out, ...identity }) {
  const directory = path.resolve(out, 'site');
  regularDirectory(out);
  requireCd(fs.readdirSync(out).sort().join(',') === 'manifest.json,site', 'nodia_db_artifact_contents_invalid');
  regularDirectory(directory);
  const source = path.join(out, 'manifest.json');
  regularFile(source, limits.manifest);
  regularFile(path.join(directory, markerName), 1024);
  const text = fs.readFileSync(source, 'utf8');
  const metadata = manifest(directory, identity, JSON.parse(text)?.versions);
  requireCd(text === encode(metadata), 'nodia_db_manifest_mismatch');
  return { directory, metadata };
}

// Never merge into an existing workspace. Publish a directory only after full verification.
function stage(out, identity, populate) {
  const target = path.resolve(out);
  requireCd(!fs.lstatSync(target, { throwIfNoEntry: false }), 'nodia_db_output_exists');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = fs.mkdtempSync(path.join(path.dirname(target), '.nodia-db-'));
  try {
    populate(temporary);
    const { metadata } = verifyArtifact({ ...identity, out: temporary });
    fs.renameSync(temporary, target);
    return { directory: path.join(target, 'site'), metadata };
  } catch (error) {
    fs.rmSync(temporary, { recursive: true, force: true });
    throw error;
  }
}

export function packageArtifact({ dist, out, ...identity }) {
  const build = marker(identity);
  const lock = JSON.parse(fs.readFileSync(new URL('../../../nodia-db/package-lock.json', import.meta.url), 'utf8'));
  const npm = process.platform === 'win32'
    ? execFileSync('cmd.exe', ['/d', '/c', 'npm', '--version'])
    : execFileSync('npm', ['--version']);
  const versions = { node: process.versions.node, npm: npm.toString().trim(), vite: lock.packages['node_modules/vite'].version };
  return stage(out, identity, root => {
    const site = path.join(root, 'site');
    fs.mkdirSync(site);
    inventory(path.resolve(dist), { copyTo: site });
    fs.writeFileSync(path.join(site, markerName), encode(build), { flag: 'wx' });
    fs.writeFileSync(path.join(root, 'manifest.json'), encode(manifest(site, identity, versions)), { flag: 'wx' });
  });
}

export function extractArtifact({ archive, out, digest, size, ...identity }) {
  marker(identity);
  requireCd(Number.isSafeInteger(size) && size === regularFile(archive, MAX_ARCHIVE_BYTES), 'nodia_db_zip_size_mismatch');
  const bytes = fs.readFileSync(archive);
  requireCd(bytes.length === size && typeof digest === 'string' && isHex(digest.slice(7)) &&
    digest === 'sha256:' + sha256(bytes), 'nodia_db_zip_digest_mismatch');
  return stage(out, identity, root => {
    // Feed exactly the verified bytes to the isolated reader, without reopening the archive.
    try {
      execFileSync(process.platform === 'win32' ? 'python' : 'python3',
        ['-I', fileURLToPath(new URL('./extract.py', import.meta.url)), root, JSON.stringify(limits)],
        { input: bytes, timeout: 60_000, maxBuffer: 16_384, stdio: 'pipe' });
    } catch {
      throw new CdRejected('nodia_db_zip_invalid');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ args: process.argv.slice(3),
      options: Object.fromEntries(['dist', 'out', 'sha', 'branch', 'run-id', 'attempt'].map(key => [key, { type: 'string' }])) });
    requireCd(process.argv[2] === 'package' && values.out && values.dist, 'nodia_db_package_arguments_invalid');
    const options = { ...values, runId: values['run-id'] };
    const { metadata } = packageArtifact(options);
    console.log(JSON.stringify({ name: artifactName(options), tree_sha256: metadata.tree_sha256, files: metadata.files.length }));
  } catch (error) {
    console.error(JSON.stringify(safeFailure(error)));
    process.exitCode = 1;
  }
}
