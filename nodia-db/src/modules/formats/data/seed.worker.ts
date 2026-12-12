import type { DiagramDocument } from "../../library/domain/document";
import { generateSeedData, type SeedOptions } from "./seedData";

self.onmessage = ({ data }: MessageEvent<{ document: DiagramDocument; options: SeedOptions }>) => {
  self.postMessage(generateSeedData(data.document, data.options));
};
