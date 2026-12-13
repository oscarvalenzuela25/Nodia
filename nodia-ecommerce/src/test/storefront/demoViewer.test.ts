import { afterEach, expect, it, vi } from "vitest";
import type { DemoStorefront } from "../../../../shared/ecommerce/demo-channel";
import { connectDemoStorefront } from "../../storefront/demoViewer";

const marketOrigin = "https://nodia-tools.cv";
const publication: DemoStorefront = {
  revision: "7bc5163d-2c02-4a48-b6d4-8db04b50e37d",
  name: "Almacén Naranjo",
  description: "",
  locale: "es",
  products: [],
};

function browser() {
  const market = { postMessage: vi.fn<(request: { nonce: string }, origin: string) => void>() };
  const view = Object.assign(new EventTarget(), {
    parent: market,
    setInterval,
    clearInterval,
  });
  const show = vi.fn();
  const disconnect = connectDemoStorefront(view as unknown as Window, marketOrigin, show);
  const nonce = () => market.postMessage.mock.lastCall?.[0].nonce;
  const bind = (origin = marketOrigin, source: object = market, challenge = nonce()) => {
    const port = Object.assign(new EventTarget(), {
      close: vi.fn(),
      onmessage: undefined as ((event: MessageEvent<unknown>) => void) | undefined,
    });
    view.dispatchEvent(Object.assign(new Event("message"), {
      origin, source, ports: [port], data: { type: "nodia:ecommerce-demo:connect", protocol: 1, nonce: challenge },
    }));
    const send = (data: unknown) => port.onmessage?.(new MessageEvent("message", { data }));
    return { port, send };
  };
  return { market, view, show, disconnect, nonce, bind };
}

afterEach(() => vi.useRealTimers());

it("pins the handshake and accepts only complete, newer views from the bound port", () => {
  vi.useFakeTimers({ toFake: ["performance", "setInterval", "clearInterval"] });
  const { market, show, disconnect, bind } = browser();
  try {
    expect(market.postMessage).toHaveBeenCalledWith({
      type: "nodia:ecommerce-demo:ready", protocol: 1, nonce: expect.any(String),
    }, marketOrigin);

    const update = { type: "view", revision: 1, storefront: publication };
    bind("https://ecommerce.nodia-tools.cv").send(update);
    bind(marketOrigin, {}).send(update);
    bind(marketOrigin, market, crypto.randomUUID()).send(update);
    expect(show).not.toHaveBeenCalled();

    const { send } = bind();
    send(update);
    send({ ...update, storefront: { ...publication, token: "unexpected" } });
    send({ ...update, revision: 2, storefront: { ...publication, token: "unexpected" } });
    send({ ...update, revision: 2, storefront: null });
    send(update);
    bind().send({ ...update, revision: 3 });
    expect(show.mock.calls).toEqual([[publication], [null]]);
  } finally {
    disconnect();
  }
});

it("replaces an expired channel and clears the previous publication across page restoration", () => {
  vi.useFakeTimers({ toFake: ["performance", "setInterval", "clearInterval"] });
  const { market, view, show, disconnect, nonce, bind } = browser();
  try {
    const firstNonce = nonce();
    const first = bind();
    const update = { type: "view", revision: 1, storefront: publication };
    first.send(update);
    vi.advanceTimersByTime(6_000);
    first.send({ type: "heartbeat" });
    vi.advanceTimersByTime(7_000);
    expect(show.mock.calls).toEqual([[publication]]);
    vi.advanceTimersByTime(1_000);
    expect(first.port.close).toHaveBeenCalledOnce();
    expect(show).toHaveBeenLastCalledWith(null);
    expect(nonce()).not.toBe(firstNonce);
    first.send({ ...update, revision: 2 });
    bind(marketOrigin, market, firstNonce).send(update);
    expect(show.mock.calls).toEqual([[publication], [null]]);

    const second = bind();
    second.send(update);
    view.dispatchEvent(new Event("pagehide"));
    expect(second.port.close).toHaveBeenCalledOnce();
    expect(show).toHaveBeenLastCalledWith(null);
    const suspendedNonce = nonce();
    view.dispatchEvent(new Event("pageshow"));
    expect(nonce()).not.toBe(suspendedNonce);
    bind().send(update);
    expect(show).toHaveBeenLastCalledWith(publication);
  } finally {
    disconnect();
  }
});

it("clears an invalidated view before accepting the replacement connection", () => {
  vi.useFakeTimers({ toFake: ["performance", "setInterval", "clearInterval"] });
  const { show, disconnect, nonce, bind } = browser();
  try {
    const firstNonce = nonce();
    const first = bind();
    first.send({ type: "view", revision: 1, storefront: publication });
    first.send({ type: "invalidate" });
    expect(first.port.close).toHaveBeenCalledOnce();
    expect(nonce()).not.toBe(firstNonce);

    first.send({ type: "view", revision: 2, storefront: publication });
    expect(show.mock.calls).toEqual([[publication], [null]]);
    const replacement = { ...publication, revision: crypto.randomUUID(), name: "Casa Bruma" };
    bind().send({ type: "view", revision: 1, storefront: replacement });
    expect(show.mock.calls).toEqual([[publication], [null], [replacement]]);
  } finally {
    disconnect();
  }
});
