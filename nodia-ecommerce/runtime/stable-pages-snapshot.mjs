import { stablePagesHost } from "./pages-hosts.mjs";
import { createPagesSnapshot } from "./pages-snapshot.mjs";

export { stablePagesHost };
export { pagesRevisionFile as stablePagesRevisionFile } from "./pages-snapshot.mjs";

export function createStablePagesSnapshot(configuration, { preview = false } = {}) {
  if (configuration.host !== stablePagesHost) {
    throw new Error("El candidato de Pages requiere el dominio estable del piloto.");
  }
  return createPagesSnapshot(
    configuration,
    async options => {
      const { exportStablePagesFiles } = await import("./export-pages.mjs");
      return exportStablePagesFiles(options, { preview });
    },
    async options => {
      const { buildStablePagesWorker } = await import("./build-stable-pages-worker.mjs");
      return buildStablePagesWorker({ ...options, preview });
    },
  );
}
