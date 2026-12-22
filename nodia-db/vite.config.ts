import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);
const thirdPartyLicenses = {
  "barlow-semi-condensed.txt": "@fontsource/barlow-semi-condensed/LICENSE",
  "ibm-plex-sans.txt": "@fontsource-variable/ibm-plex-sans/LICENSE",
  "driver-js.txt": "driver.js/license",
  "dbml-parse.txt": "@dbml/parse/LICENSE",
  "lodash-es.txt": "lodash-es/LICENSE",
  "luxon.txt": "luxon/LICENSE.md",
  "pathe.txt": "pathe/LICENSE",
};

export default defineConfig({
  plugins: [
    react(),
    {
      name: "nodia-offline-tools",
      apply: "build",
      enforce: "post",
      generateBundle: { order: "post", handler(_, bundle) {
        // Only deferred tools. The workspace and its static dependencies are already running.
        const initial = new Set<string>();
        function visit(file: string) {
          const chunk = bundle[file];
          if (initial.has(file) || chunk?.type !== "chunk") return;
          initial.add(file);
          chunk.imports.forEach(visit);
        }
        for (const item of Object.values(bundle)) {
          if (item.type === "chunk" && (item.isEntry || item.name === "WorkspacePage")) visit(item.fileName);
        }
        const assets = Object.values(bundle)
          .filter(({ fileName }) => fileName.endsWith(".js") && !initial.has(fileName))
          .map((item) => ({
            path: "/" + item.fileName,
            integrity: "sha256-" + createHash("sha256").update(item.type === "chunk" ? item.code : item.source).digest("base64"),
          }));
        const html = bundle["index.html"];
        if (html?.type !== "asset" || typeof html.source !== "string") this.error("Missing workspace HTML");
        const manifest = JSON.stringify(assets).replaceAll("'", "\\u0027");
        const version = createHash("sha256").update(manifest).digest("hex").slice(0, 16);
        const icon = readFileSync(new URL("./public/favicon-32x32.png", import.meta.url)).toString("base64");
        html.source = html.source.replace("/favicon-32x32.png", "data:image/png;base64," + icon).replace("</head>",
          `<meta name="nodia-tools" content="${version}" data-assets='${manifest}'>\n  </head>`);
      } },
    },
    {
      name: "nodia-asset-attribution",
      apply: "build",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "licenses/tweakcn.txt",
          source: readFileSync(require.resolve("@nodia/ui-preferences/licenses/tweakcn.txt")),
        });
        for (const [name, path] of Object.entries(thirdPartyLicenses)) {
          this.emitFile({ type: "asset", fileName: "licenses/" + name, source: readFileSync(new URL("./node_modules/" + path, import.meta.url)) });
        }
      },
    },
  ],
  resolve: {
    dedupe: ["react", "react-dom", "@mui/material", "@emotion/react", "@emotion/styled"],
  },
  server: { host: "127.0.0.1", port: 5175, strictPort: true },
  preview: { host: "127.0.0.1", port: 5175, strictPort: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/test/**/*.test.{ts,tsx}"],
  },
});
