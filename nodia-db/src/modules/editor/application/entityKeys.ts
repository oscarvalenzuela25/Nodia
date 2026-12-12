import type { DiagramEntityId } from "../../library/domain/document";

export function entityKey(id: DiagramEntityId): string {
  return typeof id === "number" ? `number:${id}` : `string:${id}`;
}

export function byKey<T extends { readonly id: DiagramEntityId }>(items: readonly T[], key: string): T | undefined {
  return items.find(({ id }) => entityKey(id) === key);
}

export function unusedName(prefix: string, entries: readonly { readonly name: string }[]): string {
  const names = new Set(entries.map(({ name }) => name.toLowerCase()));
  if (!names.has(prefix.toLowerCase())) return prefix;
  for (let count = 2; ; count++) {
    const name = `${prefix}_${count}`;
    if (!names.has(name.toLowerCase())) return name;
  }
}
