import { readDemoOrigin } from "../../../shared/ecommerce/demo-channel";
import type { ReferenceMode } from "../../../shared/ecommerce/reference-channel";

export const demoViewerPath = "/demo";

export function referenceViewerMode(pathname: string): "demo" | ReferenceMode | null {
  switch (pathname.replace(/\/$/, "")) {
    case demoViewerPath: return "demo";
    case "/preview": return "private";
    case "/demo/scenario": return "scenario";
    default: return null;
  }
}

export const demoReferenceHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

export function isReferenceOrigin(url: URL): boolean {
  return url.origin === readDemoOrigin(process.env.NODIA_ECOMMERCE_REFERENCE_ORIGIN);
}

export function referenceClientOrigin(url: URL): string | null {
  if (!isReferenceOrigin(url)) return null;
  const clientOrigin = readDemoOrigin(process.env.NODIA_ECOMMERCE_DEMO_CLIENT_ORIGIN);
  return clientOrigin !== url.origin ? clientOrigin : null;
}

export function demoDocumentPolicy(clientOrigin: string, nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors ${clientOrigin}`,
  ].join("; ");
}
