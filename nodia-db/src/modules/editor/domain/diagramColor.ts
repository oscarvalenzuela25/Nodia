export function safeCanvasColor(value: unknown): string | undefined {
  return typeof value === "string" && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)
    ? value
    : undefined;
}

export function nativeColor(value: string): string | undefined {
  const color = safeCanvasColor(value)?.toLowerCase();
  if (!color) return undefined;
  if (color.length >= 7) return color.slice(0, 7);
  return "#" + [...color.slice(1, 4)].map((digit) => digit.repeat(2)).join("");
}
