export const BUSINESS_ROUTE = "/business";

const demoPrefix = "demo-";
const businessUuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;

export function isDemoBusinessSegment(segment: string | undefined): boolean {
  return segment?.toLowerCase().startsWith(demoPrefix) ?? false;
}

export function demoBusinessId(segment: string | undefined): string | undefined {
  const id = isDemoBusinessSegment(segment) ? segment?.slice(demoPrefix.length) : undefined;
  return id && businessUuid.test(id) ? id.toLowerCase() : undefined;
}

export function demoBusinessHref(id: string): string {
  return `${BUSINESS_ROUTE}/${demoPrefix}${id}`;
}
