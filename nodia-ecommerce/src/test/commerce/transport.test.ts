import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { launchPath, prefix, readCart, setQuantity, type Attempt } from "../../commerce/api";
import { purchaseLab, purchasePage, purchaseProxy } from "../../commerce/transport.server";

const origin = "https://shop.example.test";
const id = crypto.randomUUID();
const key = "f".repeat(64);
const api = origin + prefix;
const attempt: Attempt = {
  attemptId: id, orderId: crypto.randomUUID(), status: "payment_ready",
  reservationExpiresAt: new Date().toISOString(),
  continueUrl: prefix + "/checkout/attempts/" + id + "/launch",
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isolated lab transport", () => {
  beforeEach(() => {
    vi.stubEnv("NODIA_ECOMMERCE_CHECKOUT_LAB_ORIGINS", origin);
    vi.stubEnv("NODIA_STOREFRONT_SERVER_ORIGIN", "http://127.0.0.1:4321");
    vi.stubEnv("NODIA_STOREFRONT_INTERNAL_TOKEN", key);
  });

  it("requires an explicit TLS test host and a local backend even with a configured secret", () => {
    expect(purchaseLab(new URL(origin))).toBeTruthy();
    expect(purchaseLab(new URL(origin + ":444"))).toBeNull();
    expect(purchaseLab(new URL("http://shop.example.test"))).toBeNull();
    vi.stubEnv("NODIA_ECOMMERCE_CHECKOUT_LAB_ORIGINS", "https://shop.invalid");
    expect(purchaseLab(new URL("https://shop.invalid"))).toBeNull();
    expect(purchaseLab(new URL(origin))).toBeNull();
    vi.stubEnv("NODIA_ECOMMERCE_CHECKOUT_LAB_ORIGINS", origin);
    vi.stubEnv("NODIA_STOREFRONT_SERVER_ORIGIN", "https://api.example.test");
    expect(purchaseLab(new URL(origin))).toBeNull();
    expect(purchasePage("/pedido/" + id)?.screen).toBe("order");
    expect(purchasePage("/pedido/" + id + "/other")).toBeUndefined();
  });

  it("blocks unlisted resources, cross-site commands, queries and oversized bodies before dispatch", async () => {
    const upstream = vi.spyOn(axios, "request").mockRejectedValue(new Error());
    const post = (host: string, body = "{}") => new Request(api + "/cart", {
      method: "POST", headers: { Origin: host, "Content-Type": "application/json" }, body,
    });
    for (const request of [
      new Request(api + "/orders"), new Request(api + "/cart?token=a"), post("https://other.example.test"),
      new Request(api + "/cart", { headers: { "Sec-Fetch-Site": "same-site" } }), post(origin, "x".repeat(16385)),
    ]) {
      const response = await purchaseProxy(request);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    }
    expect(upstream).not.toHaveBeenCalled();
    expect((await purchaseProxy(post(origin))).status).toBe(503);
  });

  it("isolates host, authorization, request cookies and Set-Cookie", async () => {
    const cart = "__Host-nodia-cart=" + "a".repeat(64);
    const flags = "; Path=/; Secure; HttpOnly; SameSite=Lax";
    const upstream = vi.spyOn(axios, "request").mockResolvedValue({
      data: '{"cart":null}', status: 200,
      headers: { "content-type": "application/json", "set-cookie": ["account=x" + flags, cart, cart + flags] },
    });
    const response = await purchaseProxy(new Request(api + "/cart", { headers: {
      Cookie: "account=private; " + cart, Authorization: "Bearer private", "X-Nodia-Storefront-Host": "other.example.test",
    } }));
    expect(upstream.mock.calls[0][0].headers).toEqual({
      cookie: cart, "x-nodia-storefront-host": "shop.example.test", "x-nodia-storefront-key": key,
    });
    expect(response.headers.getSetCookie()).toEqual([cart + flags]);
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("forwards only a clean Fintoc redirect from the isolated Market", async () => {
    const pilot = "https://market-piloto.example.test";
    vi.stubEnv("NODIA_ECOMMERCE_CHECKOUT_LAB_ORIGINS", origin + "," + pilot);
    const hosted = "https://test.pay.fintoc.com/cs_session_1";
    const upstream = vi.spyOn(axios, "request");
    const path = launchPath(attempt);
    for (const [shop, location, expected] of [
      [pilot, hosted, hosted],
      [origin, hosted, "/checkout/estado/" + id],
      [pilot, "https://pay.fintoc.com/cs_session_1", "/checkout/estado/" + id],
      [pilot, hosted + "?token=injected", "/checkout/estado/" + id],
      [pilot, "https://pay.fintoc.com.other.invalid/cs_session_1", "/checkout/estado/" + id],
    ]) {
      upstream.mockResolvedValueOnce({ status: 303, data: "", headers: { location } });
      const response = await purchaseProxy(new Request(shop + path, {
        method: "POST", headers: { Origin: shop }, body: new URLSearchParams({ csrfToken: key }),
      }));
      expect(response.status).toBe(303);
      expect(response.headers.get("Location")).toBe(expected);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    }
    expect(upstream.mock.calls.every(([request]) => request.maxRedirects === 0)).toBe(true);
  });

  it("requires a matching local launch and returns to observation on a foreign form or lost response", async () => {
    const path = launchPath(attempt);
    expect(path).toBe(attempt.continueUrl);
    expect(launchPath({ ...attempt, status: "confirmed" })).toBeNull();
    expect(launchPath({ ...attempt, attemptId: crypto.randomUUID() })).toBeNull();
    expect(launchPath({ ...attempt, continueUrl: origin + path })).toBeNull();
    vi.spyOn(axios, "request").mockResolvedValueOnce({
      data: "blocked", status: 200, headers: { "content-type": "text/html", "content-security-policy": "form-action https://other.invalid" },
    }).mockRejectedValueOnce(new Error());
    for (let count = 0; count < 2; count++) {
      const response = await purchaseProxy(new Request(origin + path, {
        method: "POST", headers: { Origin: origin }, body: new URLSearchParams({ csrfToken: key }),
      }));
      expect(response.status).toBe(303);
      expect(response.headers.get("Location")).toBe("/checkout/estado/" + id);
    }
  });
});

it("preserves the exact version and never retries a conflict implicitly", async () => {
  const cart = {
    cartId: id, version: "9007199254740993", currency: "CLP", status: "open", lines: [],
    subtotalMinor: "0", discountMinor: "0", expiresAt: new Date().toISOString(), activeAttemptId: null, lastAttemptId: null,
  };
  const send = vi.fn().mockResolvedValueOnce(Response.json({ cart }, { headers: { "X-CSRF-Token": key } }))
    .mockResolvedValueOnce(Response.json({ code: "VERSION_CONFLICT" }, { status: 412 }))
    .mockResolvedValueOnce(Response.json({ cart: { ...cart, version: 2 } }));
  vi.stubGlobal("fetch", send);
  const session = await readCart();
  if (!session.cart) throw new Error();
  await expect(setQuantity(session.cart, session.csrf, id, 2)).rejects.toMatchObject({ status: 412, code: "VERSION_CONFLICT" });
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1][1].headers["If-Match"]).toBe('"9007199254740993"');
  await expect(readCart()).rejects.toThrow();
});
