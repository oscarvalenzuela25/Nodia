import type { DiagramDocument } from "../../library/domain/document";
import { generateTextExport, type TextExportFormat } from "../text";

self.onmessage = ({ data }: MessageEvent<{ document: DiagramDocument; format: TextExportFormat }>) => {
  self.postMessage(generateTextExport(data.document, data.format));
};
