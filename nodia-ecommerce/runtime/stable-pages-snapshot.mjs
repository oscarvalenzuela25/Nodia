import { createPagesSnapshot, stablePagesHost } from "./pages-snapshot.mjs";

export { pagesRevisionFile as stablePagesRevisionFile, stablePagesHost } from "./pages-snapshot.mjs";

export function createStablePagesSnapshot(configuration) {
  if (configuration.host !== stablePagesHost) {
    throw new Error("El candidato de Pages requiere el dominio estable del piloto.");
  }
  return createPagesSnapshot(
    configuration,
    async options => {
      const { exportStablePagesFiles } = await import("./export-pages.mjs");
      return exportStablePagesFiles(options);
    },
    async options => {
      const { buildStablePagesWorker } = await import("./build-stable-pages-worker.mjs");
      return buildStablePagesWorker(options);
    },
  );
}
