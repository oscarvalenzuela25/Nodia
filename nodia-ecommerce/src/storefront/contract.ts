import { z } from "zod";

const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const finalLabel = "[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?";
const dnsHost = new RegExp("^(?=.{1,253}$)(?:" + label + "\\.)+" + finalLabel + "$");

export function normalizeStorefrontHost(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return dnsHost.test(host) ? host : null;
}

const title = z.string().max(120).refine((value) => value.trim().length > 0);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const locale = z.string().min(2).max(16).regex(/^[a-z0-9-]+$/i).refine(value => {
  try {
    return Intl.NumberFormat.supportedLocalesOf(value).length === 1;
  } catch {
    return false;
  }
});
const section = z.strictObject({
  title,
  text: z.string().max(4000),
});

export const storefrontSchema = z.strictObject({
  host: z.string().regex(dnsHost),
  storeId: z.uuid(),
  revision: z.string().regex(/^[1-9][0-9]{0,18}$/),
  displayName: title,
  locale,
  currency: z.string().regex(/^[A-Z]{3}$/),
  timeZone: z.string().max(64).regex(/^[a-z][a-z0-9_+/-]*$/i),
  templateKey: z.literal("standard"),
  templateVersion: z.literal(1),
  theme: z.strictObject({
    background: color,
    accent: color,
  }),
  content: z.strictObject({
    home: section,
    products: section,
    about: section.nullable(),
  }),
  acceptsNewOrders: z.literal(false),
});

export type StorefrontSnapshot = z.infer<typeof storefrontSchema>;
