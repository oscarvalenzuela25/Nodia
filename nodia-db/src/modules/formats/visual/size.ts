import type { Bounds, Size } from "../../editor/components/DiagramCanvas/geometry";

const padding = 32;
const maxRasterSide = 4096;
const maxRasterPixels = 8 * 1024 * 1024;

export function exportBounds(boxes: Iterable<Bounds>): Bounds {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const { x, y, width, height } of boxes) {
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      throw new RangeError("Invalid diagram export bounds");
    }
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  if (left === Infinity) return { x: 0, y: 0, width: 320, height: 180 };

  const x = Math.floor(left - padding);
  const y = Math.floor(top - padding);
  const width = Math.ceil(right + padding) - x;
  const height = Math.ceil(bottom + padding) - y;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError("Invalid diagram export bounds");
  }
  return { x, y, width, height };
}

export function visualPixelSize({ width, height }: Size, preferredScale: 1 | 2): Size {
  const scale = Math.min(
    preferredScale,
    maxRasterSide / Math.max(width, height),
    Math.sqrt(maxRasterPixels) / Math.sqrt(width) / Math.sqrt(height),
  );
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}
