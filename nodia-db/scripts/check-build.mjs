import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { verifyStaticBuild } from "../../ops/ci/nodia-db/artifact.mjs";

const require = createRequire(import.meta.url);
const output = new URL("../dist/", import.meta.url);
verifyStaticBuild(fileURLToPath(output));
const html = await readFile(new URL("index.html", output), "utf8");
assert.match(html, /<meta name="color-scheme" content="dark light"/);
const entry = html.match(/<script[^>]+type="module"[^>]+src="\/(assets\/[^"\s]+\.js)"/)?.[1];
assert(entry, "The SPA needs a local JavaScript entry in assets/");
assert((await stat(new URL(entry, output))).size > 0);

const tools = html.match(/<meta name="nodia-tools" content="([a-f0-9]{16})" data-assets='([^']+)'/);
assert(tools, "Missing offline tools manifest");
assert.equal(tools[1], createHash("sha256").update(tools[2]).digest("hex").slice(0, 16));
const assets = JSON.parse(tools[2]);
const paths = new Set(assets.map(({ path }) => path));
assert.equal(paths.size, assets.length);
assert(paths.size <= 48 && !paths.has("/" + entry));
let size = 0;
for (const { path, integrity } of assets) {
  assert.match(path, /^\/assets\/[\w.-]+-[\w-]{8}\.js$/);
  assert(!path.startsWith("/assets/WorkspacePage-"));
  const bytes = await readFile(new URL(path.slice(1), output));
  assert.equal(integrity, "sha256-" + createHash("sha256").update(bytes).digest("base64"), path);
  assert(bytes.length <= 2 * 1024 * 1024);
  size += bytes.length;
}
for (const tool of ["driver.js", "FormatDialogs", "visual", "DbmlPanel", "backupArchive", "readJson.worker",
  "parse.worker", "readSql.worker", "writeSql.worker", "writeText.worker", "writeInterchange.worker", "seed.worker"]) {
  assert([...paths].some((path) => path.startsWith("/assets/" + tool + "-")), "Missing offline tool " + tool);
}
assert.deepEqual(await readFile(new URL("offline.js", output)), await readFile(new URL("../public/offline.js", import.meta.url)));
console.log(`Verified offline tools: ${paths.size} files, ${size} bytes.`);

const attribution = await readFile(new URL("licenses/tweakcn.txt", output));
assert.deepEqual(attribution, await readFile(require.resolve("@nodia/ui-preferences/licenses/tweakcn.txt")));
for (const [name, path] of Object.entries({
  "driver-js.txt": "driver.js/license",
  "dbml-parse.txt": "@dbml/parse/LICENSE",
  "lodash-es.txt": "lodash-es/LICENSE",
  "luxon.txt": "luxon/LICENSE.md",
  "pathe.txt": "pathe/LICENSE",
})) {
  assert.deepEqual(await readFile(new URL("licenses/" + name, output)), await readFile(new URL("../node_modules/" + path, import.meta.url)));
}
assert.deepEqual(
  await readFile(new URL("licenses/devicon.txt", output)),
  await readFile(new URL("../public/licenses/devicon.txt", import.meta.url)),
);
console.log("SPA entry, static artifact and third-party attribution verified.");
