import { z } from "zod";
import { DemoStorageError } from "../../../demo/demoStorage";

// Match the product-image source and output admission limits from Nodia Server.
const sourceBytes = 8 * 1024 * 1024;
const maxPixels = 16_000_000;
const maxEdge = 8192;
const outputEdge = 1024;
const outputBytes = 2 * 1024 * 1024;
const types = new Set(["image/jpeg", "image/png", "image/webp"]);
const jpegFrames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

export const demoProductImageSchema = z.object({
  blob: z.instanceof(Blob).refine(blob => blob.type === "image/jpeg" && blob.size > 0 && blob.size <= outputBytes),
  width: z.int().min(1).max(outputEdge),
  height: z.int().min(1).max(outputEdge),
});

export type DemoProductImage = z.infer<typeof demoProductImageSchema>;
export type DemoProductImageChange = { kind: "remove" } | { kind: "replace"; image: DemoProductImage };

function invalidImage(): never {
  throw new DemoStorageError("invalid");
}

type Dimensions = { width: number; height: number };

function jpegDimensions(bytes: DataView): Dimensions | undefined {
  if (bytes.byteLength < 4 || bytes.getUint16(0) !== 0xffd8) return;
  for (let offset = 2; offset + 4 < bytes.byteLength;) {
    if (bytes.getUint8(offset++) !== 0xff) return;
    while (offset < bytes.byteLength && bytes.getUint8(offset) === 0xff) offset++;
    if (offset + 2 >= bytes.byteLength) return;
    const marker = bytes.getUint8(offset++);
    const length = bytes.getUint16(offset);
    if (marker === 0xda || marker === 0xd9 || length < 2 || offset + length > bytes.byteLength) return;
    if (jpegFrames.has(marker) && length >= 8) {
      return { width: bytes.getUint16(offset + 5), height: bytes.getUint16(offset + 3) };
    }
    offset += length;
  }
}

function pngDimensions(bytes: DataView): Dimensions | undefined {
  if (bytes.byteLength >= 33 && bytes.getUint32(0) === 0x89504e47 && bytes.getUint32(4) === 0x0d0a1a0a &&
    bytes.getUint32(8) === 13 && bytes.getUint32(12) === 0x49484452) {
    return { width: bytes.getUint32(16), height: bytes.getUint32(20) };
  }
}

function webpDimensions(bytes: DataView): Dimensions | undefined {
  if (bytes.byteLength < 25 || bytes.getUint32(0) !== 0x52494646 || bytes.getUint32(8) !== 0x57454250 ||
    bytes.getUint32(4, true) + 8 !== bytes.byteLength) return;
  const chunk = bytes.getUint32(12);
  const chunkSize = bytes.getUint32(16, true);
  if (20 + chunkSize + (chunkSize % 2) > bytes.byteLength) return;
  if (chunk === 0x56503858 && chunkSize === 10) {
    const read24 = (offset: number) => bytes.getUint16(offset, true) + (bytes.getUint8(offset + 2) << 16);
    return { width: read24(24) + 1, height: read24(27) + 1 };
  }
  if (chunk === 0x5650384c && chunkSize >= 5 && bytes.getUint8(20) === 0x2f) {
    const packed = bytes.getUint32(21, true);
    return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === 0x56503820 && chunkSize >= 10 && bytes.getUint8(23) === 0x9d && bytes.getUint16(24) === 0x012a) {
    return { width: bytes.getUint16(26, true) & 0x3fff, height: bytes.getUint16(28, true) & 0x3fff };
  }
}

function validDimensions(value?: Dimensions): value is Dimensions {
  return Boolean(value && value.width > 0 && value.height > 0 && value.width <= maxEdge && value.height <= maxEdge &&
    value.width * value.height <= maxPixels);
}

export async function readProductImageDimensions(blob: Blob): Promise<Dimensions> {
  if (!types.has(blob.type) || blob.size < 1 || blob.size > sourceBytes) return invalidImage();
  const bytes = new DataView(await blob.arrayBuffer());
  const value = blob.type === "image/jpeg" ? jpegDimensions(bytes) : blob.type === "image/png" ? pngDimensions(bytes) : webpDimensions(bytes);
  if (!validDimensions(value)) return invalidImage();
  return value;
}

export async function validateDemoProductImage(image: DemoProductImage): Promise<void> {
  if (!demoProductImageSchema.safeParse(image).success) return invalidImage();
  const dimensions = await readProductImageDimensions(image.blob);
  const end = new DataView(await image.blob.slice(-2).arrayBuffer());
  if (dimensions.width !== image.width || dimensions.height !== image.height || end.getUint16(0) !== 0xffd9) return invalidImage();
}

export async function prepareDemoProductImage(file: File): Promise<DemoProductImage> {
  await readProductImageDimensions(file);
  const bitmap = await createImageBitmap(file).catch(invalidImage);
  try {
    if (!validDimensions(bitmap)) return invalidImage();
    const scale = Math.min(1, outputEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    const width = canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    const height = canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return invalidImage();
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
    const image = demoProductImageSchema.safeParse({ blob, width, height });
    if (!image.success) return invalidImage();
    return image.data;
  } finally {
    bitmap.close();
  }
}
