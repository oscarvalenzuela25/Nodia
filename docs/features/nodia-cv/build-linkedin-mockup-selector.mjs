import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const nodeModules = resolve(
  process.env.NODIA_LINKEDIN_MOCKUP_NODE_MODULES || resolve(root, "nodia-client/node_modules"),
);
const dependencyImporter = resolve(nodeModules, "../package.json");
const require = createRequire(dependencyImporter);

let viteEntry;
try {
  viteEntry = require.resolve("vite", { paths: [nodeModules] });
} catch {
  console.error("Instala las dependencias de nodia-client o apunta NODIA_LINKEDIN_MOCKUP_NODE_MODULES a su node_modules.");
  process.exit(1);
}

const { build } = await import(pathToFileURL(viteEntry).href);
await build({
  configFile: false,
  root,
  publicDir: false,
  plugins: [{
    name: "resolve-mockup-client-dependencies",
    enforce: "pre",
    async resolveId(source, importer) {
      if (!importer || !/^(?:@[\w-]+\/)?[\w-]/.test(source) || source[0] === "#" || source.includes(":")) return null;
      const own = await this.resolve(source, importer, { skipSelf: true });
      return own ?? this.resolve(source, dependencyImporter, { skipSelf: true });
    },
  }],
  oxc: { jsx: { runtime: "automatic" } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    emptyOutDir: false,
    outDir: resolve(root, "output/linkedin-mockup"),
    lib: {
      entry: resolve(here, "linkedin-mockup-selector.tsx"),
      name: "LinkedInMockupSelector",
      formats: ["iife"],
      fileName: () => "selector.js",
    },
  },
});
