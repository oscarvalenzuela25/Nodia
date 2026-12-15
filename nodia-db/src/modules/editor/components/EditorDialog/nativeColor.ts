export function nativeColor(value: string): string | undefined {
  if (/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value)) return value.slice(0, 7).toLowerCase();
  if (/^#[\da-f]{3,4}$/i.test(value)) {
    return "#" + [...value.slice(1, 4)].map((digit) => digit.repeat(2)).join("").toLowerCase();
  }
}
