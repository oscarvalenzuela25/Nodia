export type CatalogFilter = readonly [key: string, value: string];

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const maxKeys = 12;
const maxValuesPerKey = 12;
const maxValues = 32;

export function normalizeCatalogFilters(selection: readonly CatalogFilter[]): CatalogFilter[] {
  const params = new Map<string, Set<string>>();
  for (const [key, value] of selection) {
    const values = params.get(key) ?? new Set<string>();
    values.add(value);
    params.set(key, values);
  }
  return [...params.keys()].sort().flatMap(key =>
    [...(params.get(key) ?? [])].sort().map(value => [key, value] as const),
  );
}

export function canAddCatalogFilter(selection: readonly CatalogFilter[], key: string): boolean {
  const sameKey = selection.filter(filter => filter[0] === key).length;
  return selection.length < maxValues && sameKey < maxValuesPerKey &&
    (sameKey > 0 || new Set(selection.map(filter => filter[0])).size < maxKeys);
}

export function readCatalogFilters(params: URLSearchParams) {
  const values: CatalogFilter[] = [];
  const counts = new Map<string, number>();
  let count = 0;
  let invalid = false;
  for (const [name, value] of params) {
    if (!name.startsWith("f.")) continue;
    const key = name.slice(2);
    const perKey = (counts.get(key) ?? 0) + 1;
    counts.set(key, perKey);
    count++;
    if (count > maxValues || perKey > maxValuesPerKey || counts.size > maxKeys ||
        key.length > 96 || value.length > 120 || !slug.test(key) || !slug.test(value)) {
      invalid = true;
      continue;
    }
    values.push([key, value]);
  }
  return count ? { values: normalizeCatalogFilters(values), invalid } : undefined;
}

export function writeCatalogFilters(params: URLSearchParams, filters: readonly CatalogFilter[]) {
  for (const [key, value] of normalizeCatalogFilters(filters)) params.append("f." + key, value);
  return params;
}
