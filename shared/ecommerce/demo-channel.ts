export const demoProtocol = 1 as const;

export const demoStorefrontLimits = {
  products: 200,
  imageBytes: 2 * 1024 * 1024,
  totalImageBytes: 24_000_000,
  optionGroups: 3,
  optionValues: 20,
  name: 255,
  description: 4000,
  productTitle: 255,
  productDescription: 360,
  label: 120,
} as const;

export type DemoStorefrontProduct = {
  id: string;
  title: string;
  description: string;
  category: string | null;
  unit: string | null;
  price: number | null;
  options: { name: string; values: string[] }[];
  image: Blob | null;
};

export type DemoStorefront = {
  revision: string;
  name: string;
  description: string;
  locale: "es" | "en";
  products: DemoStorefrontProduct[];
};

export type DemoStorefrontMessage =
  | { type: "view"; revision: number; storefront: DemoStorefront | null }
  | { type: "heartbeat" }
  | { type: "invalidate" };

type DemoHandshakeType = "nodia:ecommerce-demo:ready" | "nodia:ecommerce-demo:connect";
type DemoHandshake<Type extends DemoHandshakeType> = { type: Type; protocol: typeof demoProtocol; nonce: string };

export function readDemoOrigin(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 280) return null;

  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname.endsWith(".localhost") ||
      url.hostname === "127.0.0.1" || url.hostname === "[::1]";
    const allowedScheme = url.protocol === "https:" || (url.protocol === "http:" && local);
    // Require a canonical tuple origin without credentials, paths, or an opaque origin.
    return allowedScheme && value === url.origin ? url.origin : null;
  } catch {
    return null;
  }
}

export function isDemoNonce(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(value);
}

export function hasFields(value: unknown, fields: readonly string[]): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return (prototype === Object.prototype || prototype === null) &&
    Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
}

function readHandshake<Type extends DemoHandshakeType>(value: unknown, type: Type): DemoHandshake<Type> | null {
  if (!hasFields(value, ["type", "protocol", "nonce"]) || value.type !== type ||
      value.protocol !== demoProtocol || !isDemoNonce(value.nonce)) return null;
  return { type, protocol: demoProtocol, nonce: value.nonce };
}

export function readDemoViewerReady(value: unknown) {
  return readHandshake(value, "nodia:ecommerce-demo:ready");
}

export function readDemoViewerConnect(value: unknown) {
  return readHandshake(value, "nodia:ecommerce-demo:connect");
}

export function isText(value: unknown, max: number, required = false): value is string {
  return typeof value === "string" && value.length <= max * 2 && [...value].length <= max &&
    (!required || value.trim().length > 0);
}

function isLabel(value: unknown): value is string {
  return isText(value, demoStorefrontLimits.label, true);
}

function isOption(value: unknown): value is DemoStorefrontProduct["options"][number] {
  return hasFields(value, ["name", "values"]) && isLabel(value.name) &&
    Array.isArray(value.values) && value.values.length > 0 && value.values.length <= demoStorefrontLimits.optionValues &&
    Array.from(value.values).every(isLabel);
}

function isImage(value: unknown): value is Blob {
  return typeof Blob !== "undefined" && value instanceof Blob && value.size > 0 &&
    value.size <= demoStorefrontLimits.imageBytes && ["image/jpeg", "image/png", "image/webp"].includes(value.type);
}

export function isStorefrontPrice(value: unknown): value is number | null {
  return value === null ||
    (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 2_147_483_647);
}

function isProduct(value: unknown): value is DemoStorefrontProduct {
  return hasFields(value, ["id", "title", "description", "category", "unit", "price", "options", "image"]) &&
    isDemoNonce(value.id) && isText(value.title, demoStorefrontLimits.productTitle, true) &&
    isText(value.description, demoStorefrontLimits.productDescription) &&
    (value.category === null || isLabel(value.category)) && (value.unit === null || isLabel(value.unit)) &&
    isStorefrontPrice(value.price) &&
    Array.isArray(value.options) && value.options.length <= demoStorefrontLimits.optionGroups &&
    Array.from(value.options).every(isOption) && (value.image === null || isImage(value.image));
}

export function isDemoStorefront(value: unknown): value is DemoStorefront {
  if (!hasFields(value, ["revision", "name", "description", "locale", "products"]) ||
      !isDemoNonce(value.revision) || !isText(value.name, demoStorefrontLimits.name, true) ||
      !isText(value.description, demoStorefrontLimits.description) || (value.locale !== "es" && value.locale !== "en") ||
      !Array.isArray(value.products) || value.products.length > demoStorefrontLimits.products) return false;

  const ids = new Set<string>();
  let imageBytes = 0;
  for (const product of value.products) {
    if (!isProduct(product) || ids.has(product.id)) return false;
    ids.add(product.id);
    imageBytes += product.image?.size ?? 0;
    if (imageBytes > demoStorefrontLimits.totalImageBytes) return false;
  }
  return true;
}

export function readDemoStorefrontMessage(value: unknown): DemoStorefrontMessage | null {
  if (hasFields(value, ["type"]) && (value.type === "heartbeat" || value.type === "invalidate")) {
    return { type: value.type };
  }
  if (!hasFields(value, ["type", "revision", "storefront"]) || value.type !== "view" ||
      typeof value.revision !== "number" || !Number.isSafeInteger(value.revision) || value.revision < 1 ||
      (value.storefront !== null && !isDemoStorefront(value.storefront))) return null;
  return { type: "view", revision: value.revision, storefront: value.storefront };
}
