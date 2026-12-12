import { printDbml } from "../../editor/dbml/projectDbml";
import type { DiagramDocument } from "../../library/domain/document";
import { encodeLegacyDocument } from "../../library/legacy/documentCodec";

self.onmessage = ({ data }: MessageEvent<{ document: DiagramDocument; format: "json" | "dbml" }>) => {
  const { document, format } = data;
  const text = format === "json"
    ? JSON.stringify(encodeLegacyDocument(document, "exchange"), null, 2) + "\n"
    : printDbml(document.content);
  self.postMessage({ text, warnings: [] });
};
