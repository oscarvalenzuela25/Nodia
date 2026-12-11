import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { sameEpoch, scopeSchema } from "./catalog-cache-policy.mjs";
import { createPagesCatalogObserver } from "./pages-catalog-authority.mjs";

export const pagesRevisionFile = "ecommerce-market-revision.json";
export const stablePagesHost = "nodia-ecommerce-pilot.pages.dev";
export const maxPagesFiles = 20_000;

const sourcePattern = /^[a-f0-9]{40}$/;
const documentRoute = /^\/(?:productos|categorias|paginas)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaRoute = /^\/media\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{64}$/;
const maxStaticRedirects = 2000;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function missingDirectory(path) {
  try {
    await lstat(path);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  throw new Error("El destino del paquete debe ser nuevo.");
}

export function createPagesSnapshot(
  { host, storeId, serverOrigin, rendererKey, cacheDirectory, sourceSha },
  exportFiles,
  prepareFunctions,
) {
  if (!scopeSchema.shape.host.safeParse(host).success || !sourcePattern.test(sourceSha ?? "")
    || !scopeSchema.shape.storeId.safeParse(storeId).success
    || typeof cacheDirectory !== "string" || !cacheDirectory) {
    throw new Error("La exportación de Pages requiere la tienda, el commit y una caché privada.");
  }
  const observeCatalog = createPagesCatalogObserver({ host, storeId, serverOrigin, rendererKey });

  async function observe() {
    if (process.env.NODIA_STOREFRONT_SERVER_ORIGIN !== serverOrigin
      || process.env.NODIA_STOREFRONT_INTERNAL_TOKEN !== rendererKey) {
      throw new Error("El origen privado del exportador debe coincidir con el del renderer.");
    }
    return observeCatalog();
  }

  async function exportSnapshot({ scope, outputDirectory, previousRoutes = [] }) {
    const expected = scopeSchema.safeParse(scope);
    if (!expected.success || expected.data.host !== host || expected.data.storeId !== storeId
      || typeof outputDirectory !== "string" || !outputDirectory) {
      throw new Error("La revisión y el destino deben corresponder a la tienda configurada.");
    }
    if (!Array.isArray(previousRoutes)) throw new Error("Las rutas anteriores deben formar una lista.");
    const historicalRoutes = [...new Set(previousRoutes)];
    if (!historicalRoutes.every(route => typeof route === "string" && route === route.trim()
      && route.length <= 132 && (documentRoute.test(route) || mediaRoute.test(route)))) {
      throw new Error("Las rutas anteriores deben ser rutas públicas canónicas del catálogo.");
    }
    if (!sameEpoch(expected.data, await observe())) {
      throw new Error("El catálogo cambió antes de la exportación.");
    }

    const directory = resolve(outputDirectory);
    await missingDirectory(directory);
    const parent = dirname(directory);
    await mkdir(parent, { recursive: true });
    const staging = await mkdtemp(join(parent, ".market-pages-"));
    const stagingPath = await realpath(staging);
    if (dirname(stagingPath) !== await realpath(parent) || !basename(stagingPath).startsWith(".market-pages-")) {
      throw new Error("El directorio temporal no pertenece al destino del paquete.");
    }

    try {
      const payload = join(stagingPath, "site");
      const snapshot = await exportFiles({
        host, expectedStoreId: storeId, expectedScope: expected.data, outputDirectory: payload, cacheDirectory,
      });
      const files = [...snapshot.files];
      const currentFiles = new Set(files.map(({ path }) => path));
      const withdrawnRoutes = historicalRoutes.filter(route => {
        const filename = route.slice(1);
        return !currentFiles.has(documentRoute.test(route) ? filename + ".html" : filename);
      }).sort();
      if (withdrawnRoutes.length > maxStaticRedirects) {
        throw new Error("El retiro supera el límite de 2.000 redirecciones estáticas de Pages.");
      }

      const additions = [];
      let withdrawalTarget = null;
      if (withdrawnRoutes.length) {
        const withdrawalId = sha256(JSON.stringify([host, sourceSha, expected.data, withdrawnRoutes])).slice(0, 16);
        withdrawalTarget = "/__ecommerce-withdrawn/" + withdrawalId;
        const body = Buffer.from(withdrawnRoutes.map(route => route + " " + withdrawalTarget + " 302").join("\n") + "\n");
        additions.push(["_redirects", body]);
      }
      let functions;
      if (prepareFunctions) {
        const { script, routing } = await prepareFunctions({ scope: expected.data, routes: snapshot.routes, withdrawnRoutes });
        if (script.includes(rendererKey) || script.includes(new URL(serverOrigin).origin)) {
          throw new Error("El Worker contiene datos del entorno privado de render.");
        }
        functions = { workerSha256: sha256(script), routesSha256: sha256(routing) };
        additions.push(["_worker.js", script], ["_routes.json", routing]);
      }
      if (files.length + additions.length + 1 > maxPagesFiles) {
        throw new Error("El paquete sellado supera el límite de archivos de Pages.");
      }
      for (const [path, body] of additions) {
        await writeFile(join(payload, path), body, { flag: "wx" });
        files.push({ path, bytes: body.length, sha256: sha256(body) });
      }

      const marker = {
        schemaVersion: 1,
        host,
        sourceSha,
        catalogRevision: expected.data.catalogRevision,
        contentRevision: expected.data.contentRevision,
        storeVersion: expected.data.storeVersion,
        build: snapshot.build,
        contentSha256: sha256(JSON.stringify(files)),
        acceptsNewOrders: false,
      };
      const markerBytes = Buffer.from(JSON.stringify(marker) + "\n");
      const markerSha256 = sha256(markerBytes);
      await writeFile(join(payload, pagesRevisionFile), markerBytes, { flag: "wx" });

      if (!sameEpoch(expected.data, await observe())) {
        throw new Error("El catálogo cambió antes de cerrar el paquete.");
      }
      await missingDirectory(directory);
      await rename(payload, directory);
      files.push({ path: pagesRevisionFile, bytes: markerBytes.length, sha256: markerSha256 });
      return {
        ...snapshot, files, bytes: files.reduce((total, file) => total + file.bytes, 0), scope: expected.data,
        directory, marker, markerSha256, withdrawnRoutes, withdrawalTarget,
        ...(functions ? { functions } : {}),
      };
    } finally {
      await rm(stagingPath, { recursive: true, force: true });
    }
  }

  return { observe, export: exportSnapshot };
}
