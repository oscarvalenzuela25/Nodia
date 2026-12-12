import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const output = new URL("../dist/", import.meta.url);
const html = await readFile(new URL("index.html", output), "utf8");
assert.match(html, /<meta name="color-scheme" content="dark light"/);
const entry = html.match(/<script[^>]+type="module"[^>]+src="\/(assets\/[^"\s]+\.js)"/)?.[1];
assert(entry, "The SPA needs a local JavaScript entry in assets/");
assert((await stat(new URL(entry, output))).size > 0);

const files = await readdir(output, { recursive: true });
const runtimeFile = files.find((file) => {
  const parts = file.split(/[\\/]/);
  return parts.includes("_worker.js") || parts[0] === "functions";
});
assert(!runtimeFile, "The deployment contains only static assets");
const attribution = await readFile(new URL("licenses/tweakcn.txt", output));
assert.deepEqual(attribution, await readFile(require.resolve("@nodia/ui-preferences/licenses/tweakcn.txt")));
for (const [name, path] of Object.entries({
  "dbml-parse.txt": "@dbml/parse/LICENSE",
  "lodash-es.txt": "lodash-es/LICENSE",
  "luxon.txt": "luxon/LICENSE.md",
  "pathe.txt": "pathe/LICENSE",
})) {
  assert.deepEqual(await readFile(new URL("licenses/" + name, output)), await readFile(new URL("../node_modules/" + path, import.meta.url)));
}
console.log("SPA entry, static artifact and third-party attribution verified.");
