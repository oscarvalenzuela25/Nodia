import { createServer } from "node:http";
import type { IncomingHttpHeaders, RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadStorefront } from "../../storefront/bootstrap.server";
import type { StorefrontSnapshot } from "../../storefront/contract";

const token = "c".repeat(64);
const a = "a.ecommerce.test";
const b = "b.ecommerce.test";

const naranjo: StorefrontSnapshot = {
  host: a,
  storeId: "77b3456f-6b5c-4294-bc20-ea14417b0c70",
  revision: "1",
  displayName: "Almacén Naranjo",
  locale: "es-CL",
  currency: "CLP",
  timeZone: "America/Santiago",
  templateKey: "standard",
  templateVersion: 1,
  theme: { background: "#fffaf3", accent: "#933e27" },
  content: {
    home: { title: "Tu almacén de todos los días", text: "Abarrotes y limpieza." },
    products: { title: "Productos", text: "" },
    about: null,
  },
  acceptsNewOrders: false,
};

const bruma: StorefrontSnapshot = {
  ...naranjo,
  host: b,
  storeId: "36f28194-35e5-4dcf-bd30-78007aa8852c",
  revision: "2",
  displayName: "Casa Bruma",
  theme: { background: "#faf8f2", accent: "#404830" },
  content: {
    home: { title: "Objetos para tu casa", text: "Textiles y madera." },
    products: { title: "Productos", text: "" },
    about: { title: "Nosotros", text: "Casa Bruma." },
  },
};

const calls: { url?: string; headers: IncomingHttpHeaders }[] = [];
let respond: RequestListener;
const server = createServer((request, response) => {
  calls.push({ url: request.url, headers: request.headers });
  respond(request, response);
});

function request(host: string, headers?: HeadersInit) {
  return new Request("https://" + host + ":3100/", { headers });
}

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});

beforeEach(() => {
  calls.length = 0;
  vi.stubEnv("NODIA_STOREFRONT_SERVER_ORIGIN", "http://127.0.0.1:" + (server.address() as AddressInfo).port);
  vi.stubEnv("NODIA_STOREFRONT_INTERNAL_TOKEN", token);
  respond = (incoming, outgoing) => {
    const snapshot = incoming.headers["x-nodia-storefront-host"] === a ? naranjo : bruma;
    outgoing.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(snapshot));
  };
});

afterEach(() => vi.unstubAllEnvs());

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

describe("the internal storefront bootstrap", () => {
  it("resolves simultaneous requests only by their host and does not forward browser credentials", async () => {
    const [storeA, storeB] = await Promise.all([
      loadStorefront(request("A.Ecommerce.Test.", {
        Authorization: "Bearer browser-test",
        Cookie: "session=browser-test",
        Host: b,
        "X-Forwarded-Host": b,
        "X-Nodia-Storefront-Host": b,
        "X-Nodia-Storefront-Key": "browser-test",
      })),
      loadStorefront(request(b)),
    ]);

    expect(storeA).toEqual({ status: 200, snapshot: naranjo });
    expect(storeB).toEqual({ status: 200, snapshot: bruma });
    expect(calls.map(({ headers }) => headers["x-nodia-storefront-host"]).sort()).toEqual([a, b]);
    for (const call of calls) {
      expect(call.url).toBe("/api/v1/ecommerce/storefront/bootstrap");
      expect(call.headers["x-nodia-storefront-key"]).toBe(token);
      expect(call.headers).not.toHaveProperty("x-forwarded-host");
      expect(call.headers).not.toHaveProperty("authorization");
      expect(call.headers).not.toHaveProperty("cookie");
    }
  });

  it("returns 404 for the explicit unavailable host and never uses another store as fallback", async () => {
    respond = (_incoming, outgoing) => {
      outgoing.writeHead(404, { "Content-Type": "application/json" }).end('{"code":"STORE_NOT_FOUND"}');
    };

    expect(await loadStorefront(request("unmapped.ecommerce.test"))).toEqual({ status: 404 });
  });

  it.each([
    [200, bruma],
    [200, { canonicalHost: a }],
    [200, { canonicalHost: "https://" + b }],
    [200, { canonicalHost: b + ":3100" }],
    [200, { canonicalHost: b + "/", token }],
    [200, { ...naranjo, content: { ...naranjo.content, draft: "private" } }],
    [200, { ...naranjo, theme: { ...naranjo.theme, accent: "red" } }],
    [200, { ...naranjo, acceptsNewOrders: true }],
    [404, { code: "ROUTE_NOT_FOUND" }],
    [403, { code: "STOREFRONT_ACCESS_DENIED" }],
    [503, { code: "STOREFRONT_UNAVAILABLE" }],
  ])("returns 503 for an unexpected or unusable upstream response (%s)", async (status, body) => {
    respond = (_incoming, outgoing) => {
      outgoing.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    };

    expect(await loadStorefront(request(a))).toEqual({ status: 503 });
  });

  it("resolves an active alias as data without forwarding the credential to its canonical host", async () => {
    respond = (_incoming, outgoing) => {
      outgoing.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ canonicalHost: b }));
    };
    expect(await loadStorefront(request(a))).toEqual({ status: 308, canonicalHost: b });
    expect(calls).toHaveLength(1);
  });

  it("does not follow a redirect with the service credential", async () => {
    respond = (_incoming, outgoing) => outgoing.writeHead(302, { Location: "/unexpected" }).end();

    expect(await loadStorefront(request(a))).toEqual({ status: 503 });
    expect(calls).toHaveLength(1);
  });

  it("returns 503 on loss of transport", async () => {
    respond = (incoming) => incoming.destroy();

    expect(await loadStorefront(request(a))).toEqual({ status: 503 });
  });

  it("does not reach Server for an invalid host or an origin with path", async () => {
    expect(await loadStorefront(request("localhost"))).toEqual({ status: 404 });
    vi.stubEnv("NODIA_STOREFRONT_SERVER_ORIGIN", process.env.NODIA_STOREFRONT_SERVER_ORIGIN + "/not-an-origin");

    expect(await loadStorefront(request(a))).toEqual({ status: 503 });
    expect(calls).toHaveLength(0);
  });
});
