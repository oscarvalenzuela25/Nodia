import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  catalogArtifacts, documentHeaders, maxPreparedBytes, maxPreparedRoutes, readRenderedBody,
} from "./catalog-artifacts.mjs";
import { cacheHost, catalogInvalidation, createCatalogCacheClient, preparedDocument, sameEpoch } from "./catalog-cache-policy.mjs";
import { pagesProjectHost, stablePagesHost } from "./pages-hosts.mjs";
import { maxPagesFiles, pagesRevisionFile } from "./pages-snapshot.mjs";
import { renderStorefront } from "./render.mjs";

const buildFile = new URL("../build/server/index.js", import.meta.url);
const assetDirectory = fileURLToPath(new URL("../build/client/assets/", import.meta.url));
const publicAsset = /^[a-z0-9_.-]+\.(?:js|css|woff2?)$/i;
const publicMedia = /(?:src|href|content)="(?:https:\/\/[^/"\s]+)?(\/media\/[a-f0-9-]{36}\/[a-f0-9]{64})"/g;
const documentLink = /\bhref="(\/[^"?#]*)"/g;
const notFoundPath = "/__nodia_pages_missing";
const maxAssetBytes = 25 * 1024 * 1024;
const maxMediaBytes = 2 * 1024 * 1024;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

const sharedHeaders = `  X-Content-Type-Options: nosniff
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/media/*
  Content-Type: image/jpeg
  Cache-Control: private, no-store
`;

const previewHeaders = `/*
  X-Robots-Tag: noindex, nofollow
${sharedHeaders}`;

const stableHeaders = `/*
${sharedHeaders}/buscar
  X-Robots-Tag: noindex
/404
  X-Robots-Tag: noindex
/__ecommerce-withdrawn/*
  X-Robots-Tag: noindex
/${pagesRevisionFile}
  X-Robots-Tag: noindex
  Cache-Control: private, no-store
https://${pagesProjectHost}/*
  X-Robots-Tag: noindex
https://:deployment.${pagesProjectHost}/*
  X-Robots-Tag: noindex
`;

// The synthetic snapshot serves document paths. Hide controls for queries that require an origin.
const previewStyle = `a[href='/buscar'], form[action='/buscar'], nav:has(a[href*='?variante=']), nav:has(a[href*='?page=']) {
  display: none !important;
}
body::before {
  content: 'Vista previa · catálogo sintético';
  display: block;
  padding: 6px 16px;
  text-align: center;
  color: #512611;
  background: #fcddc6;
  font: 600 14px/1.4 system-ui, sans-serif;
}
`;
const previewStylePath = "assets/preview-scope-" + sha256(previewStyle).slice(0, 16) + ".css";

function sitemapRoutes(body, host) {
  const xml = body.toString("utf8");
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)];
  const origin = "https://" + host;
  const routes = new Set();
  for (const [, location] of locations) {
    const target = location.slice(origin.length);
    const qualified = preparedDocument(target);
    if (!location.startsWith(origin + "/") || !qualified || target.includes("?")
      || qualified.kind === "robots" || qualified.kind === "sitemap" || routes.has(target)) {
      throw new Error("El sitemap contiene una ruta ajena, repetida o no representable en Pages.");
    }
    routes.add(target);
  }
  if (!routes.has("/") || !routes.has("/productos") || routes.size + 2 > maxPreparedRoutes) {
    throw new Error("El sitemap está incompleto o supera el límite de rutas de exportación.");
  }
  return routes;
}

async function readDocument(url, status = 200) {
  const response = await renderStorefront(new Request(url, { signal: AbortSignal.timeout(15_000) }));
  const headers = documentHeaders(response.headers, new URL(url).pathname);
  if (response.status !== status || !headers) {
    await response.body?.cancel();
    throw new Error(`Respuesta ${response.status} inesperada al renderizar ${new URL(url).pathname}.`);
  }
  const body = await readRenderedBody(response);
  if (!body?.length) throw new Error("El documento está vacío o supera el límite de exportación.");
  return { body, headers };
}

function previewHtml(body, stylesheet = previewStylePath) {
  const html = body.toString("utf8");
  if (!html.includes("</head>")) throw new Error("El documento no tiene una cabecera HTML completa.");
  const robots = '<meta name="robots" content="noindex, nofollow">';
  const link = stylesheet ? '<link rel="stylesheet" href="/' + stylesheet + '">' : "";
  return html.replace("</head>", robots + link + "</head>");
}

async function readMedia(origin, path) {
  const response = await renderStorefront(new Request(origin + path, { signal: AbortSignal.timeout(15_000) }));
  if (response.status !== 200 || response.headers.get("content-type") !== "image/jpeg"
    || Number(response.headers.get("content-length")) > maxMediaBytes) {
    await response.body?.cancel();
    throw new Error("No se pudo recuperar un derivado público de la revisión exportada.");
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxMediaBytes || sha256(bytes) !== path.split("/").at(-1)) {
    throw new Error("El derivado público no coincide con el digest de su URL.");
  }
  return bytes;
}

async function ensureNewDirectory(path) {
  const existing = await lstat(path).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (existing) throw new Error("El destino de exportación debe ser un directorio nuevo.");
}

async function exportPages(
  { host, expectedStoreId, outputDirectory, cacheDirectory, expectedScope },
  { prepareHtml, headers, extraFiles = [] },
) {
  if (cacheHost(host ?? "") !== host || !z.uuid().safeParse(expectedStoreId).success || !outputDirectory) {
    throw new Error("Se requiere hostname canónico, tienda esperada y directorio de salida.");
  }
  const origin = "https://" + host;
  const apiOrigin = process.env.NODIA_STOREFRONT_SERVER_ORIGIN;
  const renderKey = process.env.NODIA_STOREFRONT_INTERNAL_TOKEN;
  const client = createCatalogCacheClient(apiOrigin, renderKey);
  const build = sha256(await readFile(buildFile));
  const cache = cacheDirectory ? catalogArtifacts(resolve(cacheDirectory), host, build) : null;
  const previous = await cache?.load();
  const observed = await client.read(host, previous?.scope.catalogRevision);
  if (observed.status !== 200 || observed.scope.storeId !== expectedStoreId) {
    throw new Error("El hostname de exportación no resuelve a la tienda esperada.");
  }
  const { scope, changes } = observed;
  if (expectedScope && !sameEpoch(expectedScope, scope)) {
    throw new Error("La revisión del catálogo cambió antes de renderizar.");
  }
  const invalidates = previous && !sameEpoch(previous.scope, scope)
    ? catalogInvalidation(previous.scope, scope, changes)
    : () => !previous;

  const output = resolve(outputDirectory);
  await ensureNewDirectory(output);
  const outputParent = dirname(output);
  await mkdir(outputParent, { recursive: true });
  const staging = await mkdtemp(join(outputParent, ".nodia-pages-"));
  if (dirname(staging) !== outputParent || !basename(staging).startsWith(".nodia-pages-")) {
    throw new Error("El directorio temporal no pertenece al destino de exportación.");
  }
  const entries = new Map();
  const rendered = [];
  const reused = [];
  const files = [];
  const media = new Set();
  let documentBytes = 0;

  async function document(target) {
    const prior = previous?.entries.get(target);
    const reusedBody = prior && !invalidates(target) ? await cache.read(prior) : null;
    const fresh = reusedBody ? null : await readDocument(origin + target);
    const body = reusedBody ?? fresh.body;
    documentBytes += body.length;
    if (documentBytes > maxPreparedBytes) throw new Error("Los documentos superan el tamaño permitido de exportación.");
    if (reusedBody) {
      reused.push(target);
      entries.set(target, prior);
    } else {
      rendered.push(target);
      if (cache) entries.set(target, await cache.write(body, fresh.headers));
    }
    return body;
  }

  async function record(path, data) {
    const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data);
    if (bytes.length > maxAssetBytes || files.length >= maxPagesFiles) {
      throw new Error("El paquete no cumple los límites de archivos de Pages.");
    }
    if (bytes.includes(renderKey) || bytes.includes(new URL(apiOrigin).origin)) {
      throw new Error("Un archivo de salida contiene datos del entorno interno de render.");
    }
    const file = join(staging, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, bytes, { flag: "wx" });
    files.push({ path, bytes: bytes.length, sha256: sha256(bytes) });
  }

  try {
    const sitemap = await document("/sitemap.xml");
    const routes = sitemapRoutes(sitemap, host);
    for (const target of routes) {
      const html = prepareHtml(await document(target));
      if (!html.includes('rel="canonical" href="' + origin + target + '"')) {
        throw new Error("El documento no declara la URL canónica esperada.");
      }
      for (const [, path] of html.matchAll(publicMedia)) media.add(path);
      // A visible empty category can have a navigation link while being absent from the sitemap.
      for (const [, path] of html.matchAll(documentLink)) {
        const page = preparedDocument(path);
        if (page && page.kind !== "robots" && page.kind !== "sitemap") routes.add(path);
      }
      if (routes.size + 2 > maxPreparedRoutes) throw new Error("La navegación supera el límite de rutas de exportación.");
      await record(target === "/" ? "index.html" : target.slice(1) + ".html", html);
    }
    for (const path of media) await record(path.slice(1), await readMedia(origin, path));
    await record("sitemap.xml", sitemap);
    await record("robots.txt", await document("/robots.txt"));
    await record("404.html", prepareHtml((await readDocument(origin + notFoundPath, 404)).body));
    await record("_headers", headers);
    for (const [path, bytes] of extraFiles) await record(path, bytes);
    for (const entry of await readdir(assetDirectory, { withFileTypes: true })) {
      if (entry.isFile() && publicAsset.test(entry.name)) {
        await record("assets/" + entry.name, await readFile(join(assetDirectory, entry.name)));
      }
    }

    const latest = await client.read(host);
    if (latest.status !== 200 || !sameEpoch(scope, latest.scope)) {
      throw new Error("El dominio o la revisión cambiaron durante la exportación. Genera un paquete nuevo.");
    }
    const removed = [...(previous?.entries.keys() ?? [])].filter((target) => !entries.has(target));
    if (cache) {
      await cache.save({ scope, entries, dirty: new Set() });
      await cache.prune(new Set([...entries.values()].map((entry) => entry.file)));
    }
    await ensureNewDirectory(output);
    await rename(staging, output);
    files.sort((first, second) => first.path.localeCompare(second.path));
    return {
      host, build, revision: scope.catalogRevision, contentRevision: scope.contentRevision, files,
      routes: [...routes], media: [...media], rendered, reused, removed,
      bytes: files.reduce((total, file) => total + file.bytes, 0),
    };
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export function exportPagesPreview(options) {
  return exportPages(options, {
    prepareHtml: previewHtml,
    headers: previewHeaders,
    extraFiles: [[previewStylePath, previewStyle]],
  });
}

export async function exportStablePagesFiles(options, { preview = false } = {}) {
  if (options.host !== stablePagesHost || !options.expectedScope) {
    throw new Error("El paquete de Pages requiere la revisión del dominio estable del piloto.");
  }
  return exportPages(options, {
    prepareHtml: preview ? body => previewHtml(body, null) : body => body.toString("utf8"),
    headers: preview ? previewHeaders : stableHeaders,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , host, expectedStoreId, outputDirectory, cacheDirectory] = process.argv;
  const receipt = await exportPagesPreview({ host, expectedStoreId, outputDirectory, cacheDirectory });
  console.log(JSON.stringify(receipt));
}
