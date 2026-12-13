import { demoStorefrontLimits, hasFields, isDemoNonce, isDemoStorefront, isStorefrontPrice, isText } from "./demo-channel";
import type { DemoStorefront } from "./demo-channel";

export const referenceProtocol = 1 as const;
export const referenceScenarios = ["normal", "maintenance", "system_error", "payment_error", "payments_disabled"] as const;
export const referenceProductLimit = 24;
export type ReferenceScenarioKind = typeof referenceScenarios[number];
export type ReferenceMode = "private" | "scenario";

export type ReferenceStorefrontProduct = {
  id: string;
  title: string;
  description: string;
  price: number | null;
  image: Blob | null;
};

export type ReferenceStorefront = {
  revision: string;
  name: string;
  description: string;
  locale: string;
  theme: { background: string; accent: string };
  products: ReferenceStorefrontProduct[];
  hasMore: boolean;
};

export type ReferenceView =
  | { mode: "private"; storefront: ReferenceStorefront | null }
  | { mode: "scenario"; scenario: ReferenceScenarioKind; storefront: DemoStorefront | null };

export type ReferenceViewerMessage =
  | { type: "view"; revision: number; view: ReferenceView }
  | { type: "heartbeat" }
  | { type: "invalidate" };

type HandshakeType = "nodia:ecommerce-reference:ready" | "nodia:ecommerce-reference:connect";
type ReferenceHandshake<Type extends HandshakeType> = {
  type: Type;
  protocol: typeof referenceProtocol;
  nonce: string;
  mode: ReferenceMode;
};

const color = /^#[0-9a-f]{6}$/iu;
const revisionParts = /^(0|[1-9]\d{0,18}):(0|[1-9]\d{0,18}):(0|[1-9]\d{0,18})$/u;

export function isReferenceRevision(value: unknown): value is string {
  return typeof value === "string" && revisionParts.test(value);
}

export function isReferenceLocale(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 16 || !/^[a-z0-9-]+$/iu.test(value)) return false;
  try {
    return Intl.NumberFormat.supportedLocalesOf(value).length === 1;
  } catch {
    return false;
  }
}

export function isReferenceImage(value: unknown): value is Blob {
  return typeof Blob !== "undefined" && value instanceof Blob && value.type === "image/jpeg" &&
    value.size > 0 && value.size <= demoStorefrontLimits.imageBytes;
}

function readHandshake<Type extends HandshakeType>(value: unknown, type: Type): ReferenceHandshake<Type> | null {
  if (!hasFields(value, ["type", "protocol", "nonce", "mode"]) || value.type !== type ||
      value.protocol !== referenceProtocol || !isDemoNonce(value.nonce) ||
      (value.mode !== "private" && value.mode !== "scenario")) return null;
  return { type, protocol: referenceProtocol, nonce: value.nonce, mode: value.mode };
}

export function readReferenceViewerReady(value: unknown) {
  return readHandshake(value, "nodia:ecommerce-reference:ready");
}

export function readReferenceViewerConnect(value: unknown) {
  return readHandshake(value, "nodia:ecommerce-reference:connect");
}

function isProduct(value: unknown): value is ReferenceStorefrontProduct {
  return hasFields(value, ["id", "title", "description", "price", "image"]) && isDemoNonce(value.id) &&
    isText(value.title, demoStorefrontLimits.productTitle, true) &&
    isText(value.description, demoStorefrontLimits.productDescription) && isStorefrontPrice(value.price) &&
    (value.image === null || isReferenceImage(value.image));
}

function isTheme(value: unknown): value is ReferenceStorefront["theme"] {
  return hasFields(value, ["background", "accent"]) &&
    typeof value.background === "string" && color.test(value.background) &&
    typeof value.accent === "string" && color.test(value.accent);
}

export function isReferenceStorefront(value: unknown): value is ReferenceStorefront {
  if (!hasFields(value, ["revision", "name", "description", "locale", "theme", "products", "hasMore"]) ||
      !isReferenceRevision(value.revision) || !isReferenceLocale(value.locale) || !isTheme(value.theme) ||
      !isText(value.name, demoStorefrontLimits.name, true) || !isText(value.description, demoStorefrontLimits.description) ||
      typeof value.hasMore !== "boolean" || !Array.isArray(value.products) || value.products.length > referenceProductLimit) return false;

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

function isReferenceView(value: unknown): value is ReferenceView {
  if (hasFields(value, ["mode", "storefront"]) && value.mode === "private") {
    return value.storefront === null || isReferenceStorefront(value.storefront);
  }
  return hasFields(value, ["mode", "scenario", "storefront"]) && value.mode === "scenario" &&
    referenceScenarios.some(kind => kind === value.scenario) &&
    (value.storefront === null || isDemoStorefront(value.storefront));
}

export function readReferenceViewerMessage(value: unknown): ReferenceViewerMessage | null {
  if (hasFields(value, ["type"]) && (value.type === "heartbeat" || value.type === "invalidate")) {
    return { type: value.type };
  }
  if (!hasFields(value, ["type", "revision", "view"]) || value.type !== "view" ||
      typeof value.revision !== "number" || !Number.isSafeInteger(value.revision) || value.revision < 1 ||
      !isReferenceView(value.view)) return null;
  return { type: "view", revision: value.revision, view: value.view };
}
