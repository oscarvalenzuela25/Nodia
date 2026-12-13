export const BUSINESS_ROUTE = "/business";
export const DEMO_MARKET_ROUTE = "/demo/market";
export const PRODUCT_DETAIL_ROUTE = `${BUSINESS_ROUTE}/:businessId/products/:productId`;

const demoPrefix = "demo-";
const businessUuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const canonicalUuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/iu;

export function productDetailPath(businessId: string, productId: string): string {
  return `${BUSINESS_ROUTE}/${encodeURIComponent(businessId)}/products/${encodeURIComponent(productId)}`;
}

export function businessProductsPath(businessId?: string): string {
  return businessId && canonicalUuid.exec(businessId)?.[0] === businessId
    ? `${BUSINESS_ROUTE}/${businessId}?section=products`
    : BUSINESS_ROUTE;
}

export function isDemoBusinessSegment(segment: string | undefined): boolean {
  return segment?.toLowerCase().startsWith(demoPrefix) ?? false;
}

export function demoBusinessId(segment: string | undefined): string | undefined {
  const id = isDemoBusinessSegment(segment) ? segment?.slice(demoPrefix.length) : undefined;
  return id && businessUuid.test(id) ? id.toLowerCase() : undefined;
}

export function demoBusinessHref(id: string, explicitMarket = false): string {
  return `${explicitMarket ? DEMO_MARKET_ROUTE : BUSINESS_ROUTE}/${demoPrefix}${id}`;
}
