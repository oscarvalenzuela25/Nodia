import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bundlePagesWorker } from "./build-stable-pages-worker.mjs";
import { referencePagesBranch, referencePagesMarker, referencePagesOrigin } from "./reference-pages-edge.mjs";

const entry = fileURLToPath(new URL("./reference-pages-entry.mjs", import.meta.url));
const build = new URL("../build/server/index.js", import.meta.url);
const appAssets = fileURLToPath(new URL("../build/client/assets/", import.meta.url));
const publicAsset = /^[a-z0-9_.-]+\.(?:js|css|woff2?)$/i;
const maxAssetBytes = 25 * 1024 * 1024;
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const staticHeaders = `/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/${referencePagesMarker}
  Cache-Control: private, no-store
`;

function isClientOrigin(value) {
  if (typeof value !== "string" || value.length > 280 || !URL.canParse(value)) return false;
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".localhost");
  return value === url.origin && (url.protocol === "https:" || (url.protocol === "http:" && loopback));
}

function git(...args) {
  return execFileSync("git", ["-C", import.meta.dirname, ...args], { encoding: "utf8", windowsHide: true }).trim();
}

async function ensureNew(directory) {
  try {
    await lstat(directory);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  throw new Error("El destino de Pages preview debe ser nuevo.");
}

export async function prepareReferencePages(output, clientOrigin) {
  if (!output || !isClientOrigin(clientOrigin) || clientOrigin === referencePagesOrigin) {
    throw new Error("Pages preview requiere un destino nuevo y el origen exacto de Client.");
  }
  const directory = resolve(output);
  await ensureNew(directory);
  const sourceSha = git("rev-parse", "HEAD");
  const sourceDirty = Boolean(git("status", "--porcelain=v1"));
  const storefrontBuildSha256 = sha256(await readFile(build));
  const { script, routing } = await bundlePagesWorker(entry, {
    "process.env.NODIA_ECOMMERCE_REFERENCE_ORIGIN": JSON.stringify(referencePagesOrigin),
    "process.env.NODIA_ECOMMERCE_DEMO_CLIENT_ORIGIN": JSON.stringify(clientOrigin),
    "process.env.NODIA_STOREFRONT_SERVER_ORIGIN": "undefined",
    "process.env.NODIA_STOREFRONT_INTERNAL_TOKEN": "undefined",
  }, { include: ["/*"], exclude: ["/assets/*", "/" + referencePagesMarker] });

  const parent = dirname(directory);
  await mkdir(parent, { recursive: true });
  const stagingPrefix = ".reference-pages-";
  const staging = await realpath(await mkdtemp(join(parent, stagingPrefix)));
  if (dirname(staging) !== await realpath(parent) || !basename(staging).startsWith(stagingPrefix)) {
    throw new Error("El temporal de Pages preview no corresponde a su destino.");
  }

  try {
    const hashes = [];
    async function write(path, bytes) {
      await writeFile(join(staging, path), bytes, { flag: "wx" });
      hashes.push([path, sha256(bytes)]);
    }

    const assets = (await readdir(appAssets, { withFileTypes: true })).sort((left, right) =>
      left.name < right.name ? -1 : Number(left.name > right.name));
    if (!assets.length || assets.length > 19_996 || !assets.some(asset => asset.name.endsWith(".js"))) {
      throw new Error("La build no contiene los recursos esperados del cliente.");
    }
    await mkdir(join(staging, "assets"));
    for (const asset of assets) {
      if (!asset.isFile() || !publicAsset.test(asset.name)) {
        throw new Error("La build de Pages preview contiene un recurso no permitido.");
      }
      const file = join(appAssets, asset.name);
      if ((await lstat(file)).size > maxAssetBytes) throw new Error("Un recurso supera el límite de Pages.");
      await write("assets/" + asset.name, await readFile(file));
    }
    await write("_headers", staticHeaders);
    await write("_routes.json", routing);
    await write("_worker.js", script);
    const marker = {
      schemaVersion: 1,
      profile: "reference-preview",
      branch: referencePagesBranch,
      origin: referencePagesOrigin,
      clientOrigin,
      sourceSha,
      sourceDirty,
      storefrontBuildSha256,
      workerSha256: sha256(script),
      routesSha256: sha256(routing),
      siteSha256: sha256(JSON.stringify(hashes)),
      acceptsNewOrders: false,
    };
    await writeFile(join(staging, referencePagesMarker), JSON.stringify(marker) + "\n", { flag: "wx" });
    await ensureNew(directory);
    await rename(staging, directory);
    return marker;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [output, clientOrigin, extra] = process.argv.slice(2);
    if (extra !== undefined) throw new Error("Usar un destino de Pages preview y un origen de Client.");
    console.log(JSON.stringify(await prepareReferencePages(output, clientOrigin)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
