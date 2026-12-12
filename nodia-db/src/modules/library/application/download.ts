import type { DiagramDocument } from "../domain/document";
import { isControlCharacter } from "../domain/text";
import { encodeLegacyDocument } from "../legacy/documentCodec";

export function portableName(value: string): string {
  return [...value.normalize("NFC")].slice(0, 96)
    .map((character) => isControlCharacter(character) || /[<>:"/\\|?*]/.test(character) ? "_" : character)
    .join("").replace(/^[. ]+|[. ]+$/g, "") || "nodia";
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser time to start the download before releasing the Blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function downloadDiagram(document: DiagramDocument) {
  const payload = JSON.stringify(encodeLegacyDocument(document, "exchange"), null, 2);
  download(new Blob([payload], { type: "application/json;charset=utf-8" }), `${portableName(document.name)}.json`);
}
