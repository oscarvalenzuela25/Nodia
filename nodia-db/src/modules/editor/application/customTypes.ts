export type CustomType = { type: string; color: string };
export type TypeCatalog = Record<string, CustomType[]>;

const key = "nodia-db-types";

function decodeType(value: unknown): CustomType | null {
  if (!value || typeof value !== "object" || !("type" in value) || typeof value.type !== "string") return null;
  const type = value.type.trim();
  if (!type || type.length > 120) return null;
  const color = "color" in value && typeof value.color === "string" ? value.color.slice(0, 64) : "";
  return { type, color };
}

export function readCustomTypes(): TypeCatalog {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const stored: unknown = JSON.parse(raw);
      if (stored && typeof stored === "object" && !Array.isArray(stored)) {
        return Object.fromEntries(Object.entries(stored).filter(([, entries]) => Array.isArray(entries)).map(([engine, entries]) =>
          [engine, (entries as unknown[]).map(decodeType).filter((entry): entry is CustomType => entry !== null)]));
      }
    }
    const legacy: unknown = JSON.parse(localStorage.getItem("custom_types") ?? "null");
    const entries = new Map<string, CustomType[]>();
    function add(engine: string, value: unknown) {
      const type = decodeType(value);
      if (!type) return;
      const existing = entries.get(engine) ?? [];
      if (!existing.some((item) => item.type.toUpperCase() === type.type.toUpperCase())) {
        entries.set(engine, [...existing, type]);
      }
    }
    if (Array.isArray(legacy)) {
      for (const item of legacy as unknown[]) {
        if (item && typeof item === "object" && "database" in item && typeof item.database === "string") add(item.database, item);
      }
    } else if (legacy && typeof legacy === "object") {
      for (const [engine, values] of Object.entries(legacy)) {
        if (values && typeof values === "object") Object.values(values).forEach((value) => add(engine, value));
      }
    }
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
}

export function typesFor(catalog: TypeCatalog, engine: string): CustomType[] {
  return Object.hasOwn(catalog, engine) ? catalog[engine] : [];
}

export function writeCustomTypes(catalog: TypeCatalog) {
  localStorage.setItem(key, JSON.stringify(catalog));
}
