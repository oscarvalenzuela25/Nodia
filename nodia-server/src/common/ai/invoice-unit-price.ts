/** Leave absent values and out-of-range values distinguishable in the review. */
export function truncateExtractedUnitPrice(value: number | null | undefined): number | null | undefined {
  return typeof value === 'number' && value >= 0 && value <= 2147483647
    ? Math.trunc(value) || 0
    : value;
}
