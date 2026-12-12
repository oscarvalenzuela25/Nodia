import type { DiagramDocument } from "../../library/domain/document";
import { exportSql } from "../sql";
import type { SqlDialect } from "./formatTypes";

self.onmessage = ({ data }: MessageEvent<{ document: DiagramDocument; dialect: SqlDialect }>) => {
  self.postMessage(exportSql(data.document, data.dialect));
};
