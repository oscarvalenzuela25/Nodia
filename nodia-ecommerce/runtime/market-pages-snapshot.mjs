import { createPagesSnapshot } from "./pages-snapshot.mjs";

export { pagesRevisionFile as marketRevisionFile } from "./pages-snapshot.mjs";

const previewHost = /^ec-f1-21-(?:naranjo|bruma)\.nodia-ecommerce-pilot\.pages\.dev$/;

export function createMarketPagesSnapshot(configuration) {
  if (!previewHost.test(configuration.host ?? "")) {
    throw new Error("El preview de Market requiere el host de ensayo.");
  }
  return createPagesSnapshot(configuration, async options => {
    const { exportPagesPreview } = await import("./export-pages.mjs");
    return exportPagesPreview(options);
  });
}
