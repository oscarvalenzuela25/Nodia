import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { artifactName, extractArtifact, packageArtifact, verifyArtifact, verifyStaticBuild } from './artifact.mjs';

const identity = { sha: 'a'.repeat(40), branch: 'development', runId: '321', attempt: '2' };
const entry = 'assets/index-Abcd_12-.js';
const publicAssets = new URL('../../../nodia-db/public/', import.meta.url);

function fixture(t) {
  const base = path.resolve('.tmp');
  fs.mkdirSync(base, { recursive: true });
  const root = fs.mkdtempSync(path.join(base, 'db-artifact-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dist = path.join(root, 'dist');
  const out = path.join(root, 'candidate');
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(dist, 'licenses'));
  for (const filename of ['_headers', 'assets/404.html', 'offline.js', 'favicon-32x32.png']) {
    fs.copyFileSync(new URL(filename, publicAssets), path.join(dist, filename));
  }
  for (const name of ['dbml-parse', 'tweakcn', 'lodash-es', 'luxon', 'pathe']) {
    fs.writeFileSync(path.join(dist, 'licenses', name + '.txt'), 'fixture');
  }
  fs.writeFileSync(path.join(dist, 'index.html'), '<script type="module" src="/' + entry + '"></script>');
  fs.writeFileSync(path.join(dist, entry), 'throw Error("static content must never execute");');
  fs.writeFileSync(path.join(dist, 'assets/index-12345678.css'), 'body { margin: 0 }');
  const options = { dist, out, ...identity };
  return { root, options, ...packageArtifact(options) };
}

const zipSource = String.raw`
import json, pathlib, stat, sys, warnings, zipfile
root = pathlib.Path(sys.argv[1])
warnings.simplefilter("ignore", UserWarning)
with zipfile.ZipFile(sys.argv[2], "w", zipfile.ZIP_DEFLATED) as archive:
    for path in root.rglob("*"):
        archive.write(path, path.relative_to(root).as_posix())
    for extra in json.loads(sys.argv[3]):
        item = zipfile.ZipInfo(extra["name"])
        item.create_system = 3
        kind = stat.S_IFLNK if extra.get("link") else stat.S_IFREG
        item.external_attr = (kind | 0o644) << 16
        item.compress_type = zipfile.ZIP_BZIP2 if extra.get("bzip") else zipfile.ZIP_DEFLATED
        archive.writestr(item, b"x" * extra.get("size", 1))
`;

function zip({ root, options }, extras = []) {
  const archive = path.join(root, 'synthetic.zip');
  execFileSync(process.platform === 'win32' ? 'python' : 'python3',
    ['-I', '-c', zipSource, options.out, archive, JSON.stringify(extras)], { stdio: 'pipe' });
  const data = fs.readFileSync(archive);
  const digest = 'sha256:' + createHash('sha256').update(data).digest('hex');
  return { archive, out: path.join(root, 'expanded'), size: data.length, digest, ...identity };
}

test('package and extract reproduce a static site, binding branch, exact attempt and public marker', t => {
  const built = fixture(t);
  assert.equal(artifactName(identity), 'nodia-db-' + identity.sha + '-321-2');
  assert.throws(() => artifactName({ ...identity, attempt: '02' }), /identity_invalid/);
  const { directory, metadata } = extractArtifact(zip(built));
  assert.deepEqual(metadata, built.metadata);
  assert.equal(metadata.versions.node, process.versions.node);
  assert.match(metadata.tree_sha256, /^[a-f0-9]{64}$/);
  assert.equal(fs.existsSync(path.join(directory, 'manifest.json')), false);
  assert.equal(fs.existsSync(path.join(built.options.dist, 'nodia-db-build.json')), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, 'nodia-db-build.json'))),
    { source_sha: identity.sha, ci_run_id: '321', ci_run_attempt: '2' });
  assert.throws(() => verifyArtifact({ ...built.options, branch: 'master' }), /manifest_mismatch/);
  assert.throws(() => verifyArtifact({ ...built.options, runId: '4' }), /marker_invalid/);
  assert.throws(() => verifyArtifact({ ...built.options, attempt: '3' }), /marker_invalid/);
  assert.throws(() => verifyArtifact({ ...built.options, sha: 'b'.repeat(40) }), /marker_invalid/);
  assert.throws(() => packageArtifact({ ...built.options, branch: 'topic' }), /branch_invalid/);
  assert.throws(() => packageArtifact(built.options), /output_exists/);
});

test('validates the guided tour license before packaging and preserves earlier candidates', t => {
  const built = fixture(t);
  const { dist } = built.options;
  verifyStaticBuild(dist);
  const options = { ...built.options, out: path.join(built.root, 'guided-tour') };
  fs.writeFileSync(path.join(dist, 'assets/driver.js-Abcd_12-.js'), 'guided tour fixture');
  assert.throws(() => verifyStaticBuild(dist), /required_file_missing/);
  assert.throws(() => packageArtifact(options), /required_file_missing/);

  const license = 'licenses/driver-js.txt';
  fs.writeFileSync(path.join(dist, license), 'license fixture');
  verifyStaticBuild(dist);
  const { metadata } = packageArtifact(options);
  assert(metadata.files.some(file => file.path === license));
  assert.deepEqual(extractArtifact(zip({ ...built, options })).metadata, metadata);
  assert.deepEqual(verifyArtifact(built.options).metadata, built.metadata);
});

test('checks official ZIP size and digest before extraction, then validates tree and receipt independently', t => {
  const built = fixture(t);
  const original = zip(built);
  assert.throws(() => extractArtifact({ ...original, size: original.size + 1 }), /zip_size_mismatch/);
  assert.throws(() => extractArtifact({ ...original, digest: 'sha256:' + '0'.repeat(64) }), /zip_digest_mismatch/);
  assert.throws(() => extractArtifact({ ...original, out: built.options.out }), /output_exists/);
  fs.appendFileSync(path.join(built.directory, entry), '/* changed */');
  assert.throws(() => extractArtifact(zip(built)), /manifest_mismatch/);
  fs.copyFileSync(path.join(built.options.dist, entry), path.join(built.directory, entry));
  fs.writeFileSync(path.join(built.directory, 'nodia-db-build.json'), '{"source_sha":"different"}');
  assert.throws(() => extractArtifact(zip(built)), /marker_invalid/);
  assert.equal(fs.existsSync(original.out), false);
});

test('requires the corresponding license for each editorial font and retains older builds', t => {
  const built = fixture(t);
  const { dist } = built.options;
  verifyStaticBuild(dist);

  for (const [font, license] of [
    ['barlow-semi-condensed-latin-600-normal', 'barlow-semi-condensed'],
    ['ibm-plex-sans-latin-wght-normal', 'ibm-plex-sans'],
  ]) {
    fs.writeFileSync(path.join(dist, 'assets', font + '-Abcd_12-.woff2'), 'font fixture');
    assert.throws(() => verifyStaticBuild(dist), /required_file_missing/);
    fs.writeFileSync(path.join(dist, 'licenses', license + '.txt'), 'license fixture');
    verifyStaticBuild(dist);
  }
});

test('rejects server code, unversioned assets, changed Pages policy, hidden files and hard links', t => {
  const { directory, options, root } = fixture(t);
  for (const file of ['_worker.js', 'functions', '404.html', '_redirects', '.env', 'assets/debug.js', 'assets/main.map', 'licenses/extra.txt']) {
    const target = path.join(directory, file);
    fs.writeFileSync(target, 'not a static asset');
    assert.throws(() => verifyArtifact(options), /unexpected_static_file/);
    fs.unlinkSync(target);
  }
  for (const file of ['_headers', 'assets/404.html']) {
    const target = path.join(directory, file);
    fs.appendFileSync(target, 'changed');
    assert.throws(() => verifyArtifact(options), /pages_policy_mismatch/);
    fs.copyFileSync(path.join(options.dist, file), target);
  }
  fs.linkSync(path.join(directory, entry), path.join(root, 'external'));
  assert.throws(() => verifyArtifact(options), /file_invalid/);
});

test('rejects path traversal, aliases, links, unsupported codecs and oversized entries without publishing partial data', t => {
  const built = fixture(t);
  for (const extra of [
    { name: '../outside' }, { name: 'site/../../outside' }, { name: 'site/..\\outside' }, { name: '/site/extra' },
    { name: 'site/assets/CON.js' }, { name: 'site/index.html' }, { name: 'site/INDEX.html' },
    { name: 'site/assets/link-12345678.js', link: true }, { name: 'site/assets/bzip-12345678.js', bzip: true },
    { name: 'site/assets/huge-12345678.js', size: 25 * 1024 * 1024 + 1 },
  ]) {
    const options = zip(built, [extra]);
    assert.throws(() => extractArtifact(options), /zip_invalid/);
    assert.equal(fs.existsSync(options.out), false);
    assert.equal(fs.existsSync(path.join(built.root, 'outside')), false);
  }
});
