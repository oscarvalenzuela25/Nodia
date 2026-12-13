import { builtinModules } from "node:module";
import { fileURLToPath } from "node:url";
import { build, esmExternalRequirePlugin } from "vite";
import { stableFunctionRoutes } from "./stable-pages-edge.mjs";

const maxWorkerBytes = 64 * 1024 * 1024;
const packageRoot = fileURLToPath(new URL("../", import.meta.url));
const entry = fileURLToPath(new URL("./stable-pages-entry.mjs", import.meta.url));

export function buildStablePagesWorker({ scope, routes, withdrawnRoutes, preview }) {
  return bundlePagesWorker(entry, {
    NODIA_PAGES_SCOPE: JSON.stringify(scope),
    NODIA_PAGES_PREVIEW: JSON.stringify(preview === true),
    NODIA_PAGES_ROUTES: JSON.stringify([...routes].sort()),
    NODIA_PAGES_WITHDRAWN: JSON.stringify([...withdrawnRoutes].sort()),
  }, { include: stableFunctionRoutes, exclude: [] });
}

export async function bundlePagesWorker(entry, define, routes) {
  const result = await build({
    root: packageRoot,
    configFile: false,
    envDir: false,
    publicDir: false,
    logLevel: "silent",
    environments: { client: { keepProcessEnv: true } },
    define: {
      "process.env.NODE_ENV": '"production"',
      ...define,
    },
    resolve: {
      conditions: ["workerd", "worker", "browser", "production"],
      alias: builtinModules.filter(name => !name.startsWith("node:")).map(name => ({
        find: new RegExp("^" + name + "$"),
        replacement: "node:" + name,
      })),
    },
    // The Worker uses native Node-compatible ESM bindings for library requires.
    plugins: [esmExternalRequirePlugin({ external: [/^(?:node|cloudflare):/] })],
    build: {
      target: "es2024",
      write: false,
      sourcemap: false,
      minify: true,
      lib: { entry, formats: ["es"], fileName: () => "_worker.js" },
      rolldownOptions: {
        output: { codeSplitting: false },
      },
    },
  });
  const outputs = Array.isArray(result) ? result.flatMap(part => part.output) : result.output;
  if (outputs?.length !== 1 || outputs[0].type !== "chunk" || outputs[0].imports.some(path => !/^(?:node|cloudflare):/.test(path))
    || outputs[0].dynamicImports.length || outputs[0].referencedFiles?.length) {
    throw new Error("El Worker de Pages debe ser un módulo autocontenido.");
  }
  const script = Buffer.from(outputs[0].code);
  if (!script.length || script.length > maxWorkerBytes) {
    throw new Error("El Worker de Pages supera el límite de tamaño.");
  }
  const routing = Buffer.from(JSON.stringify({ version: 1, ...routes }) + "\n");
  return { script, routing };
}
