import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);
const parserLicenses = {
  "dbml-parse.txt": "@dbml/parse/LICENSE",
  "lodash-es.txt": "lodash-es/LICENSE",
  "luxon.txt": "luxon/LICENSE.md",
  "pathe.txt": "pathe/LICENSE",
};

export default defineConfig({
  plugins: [
    react(),
    {
      name: "nodia-asset-attribution",
      apply: "build",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "licenses/tweakcn.txt",
          source: readFileSync(require.resolve("@nodia/ui-preferences/licenses/tweakcn.txt")),
        });
        for (const [name, path] of Object.entries(parserLicenses)) {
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
