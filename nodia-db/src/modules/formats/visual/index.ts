import type { Size } from "../../editor/components/DiagramCanvas/geometry";
import type { DiagramDocument } from "../../library/domain/document";
import { createDiagramSvg } from "./diagramSvg";
import { pdfFromJpeg } from "./pdf";
import { visualPixelSize } from "./size";
import type { VisualFormat, VisualOptions } from "./types";

export type { VisualFormat, VisualOptions } from "./types";

async function rasterize(svg: Blob, size: Size, background: string, mime: "image/png" | "image/jpeg"): Promise<Blob> {
  const canvas = globalThis.document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas is unavailable");
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    context.fillStyle = background;
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(image, 0, 0, size.width, size.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob?.type === mime) resolve(blob);
        else reject(new Error(`Unable to encode ${mime}`));
      }, mime, 0.95);
    });
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function generateDiagramVisual(
  document: DiagramDocument, format: VisualFormat, options: VisualOptions,
): Promise<Blob> {
  const { xml, size, bounds, background } = createDiagramSvg(document, options, format === "svg" ? 1 : 2);
  const svg = new Blob([xml], { type: "image/svg+xml" });
  if (format === "svg") return svg;
  const image = await rasterize(svg, size, background, format === "png" ? "image/png" : "image/jpeg");
  return format === "pdf" ? pdfFromJpeg(image, size, visualPixelSize(bounds, 1)) : image;
}
