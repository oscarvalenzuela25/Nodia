import { afterEach, expect, it, vi } from "vitest";
import type { ReferenceMode, ReferenceView } from "../../../../shared/ecommerce/reference-channel";
import { connectReferenceStorefront } from "../../storefront/referenceViewer";

const settingsOrigin = "https://nodia-tools.cv";
const privateView: ReferenceView = {
  mode: "private",
  storefront: {
    revision: "11:4:8",
    name: "Almacén de prueba",
    description: "",
    locale: "es-CL",
    theme: { background: "#f9f9f9", accent: "#0011aa" },
    products: [],
    hasMore: false,
  },
};
const scenarioView: ReferenceView = { mode: "scenario", scenario: "payment_error", storefront: null };

function preview(mode: ReferenceMode, origin = settingsOrigin) {
  const parent = { postMessage: vi.fn<(request: { nonce: string }, origin: string) => void>() };
  const view = Object.assign(new EventTarget(), { parent, setInterval, clearInterval });
  const show = vi.fn();
  const disconnect = connectReferenceStorefront(view as unknown as Window, origin, mode, show);
  const nonce = () => parent.postMessage.mock.lastCall?.[0].nonce;
  const bind = (overrides: Record<string, unknown> = {}, eventOverrides: Record<string, unknown> = {}) => {
    const port = Object.assign(new EventTarget(), {
      close: vi.fn(),
      onmessage: undefined as ((event: MessageEvent<unknown>) => void) | undefined,
    });
    view.dispatchEvent(Object.assign(new Event("message"), {
      origin, source: parent, ports: [port],
      data: { type: "nodia:ecommerce-reference:connect", protocol: 1, nonce: nonce(), mode, ...overrides },
      ...eventOverrides,
    }));
    return { port, send: (data: unknown) => port.onmessage?.(new MessageEvent("message", { data })) };
  };
  return { parent, show, disconnect, bind, nonce };
}

afterEach(() => vi.useRealTimers());

it("isolates the private handshake and catalog from demo messages on the same origin", () => {
  const { parent, show, disconnect, bind } = preview("private");
  const message = { type: "view", revision: 1, view: privateView };
  try {
    expect(parent.postMessage).toHaveBeenCalledWith({
      type: "nodia:ecommerce-reference:ready", protocol: 1, nonce: expect.any(String), mode: "private",
    }, settingsOrigin);
    bind({ mode: "scenario" }).send(message);
    bind({ type: "nodia:ecommerce-demo:connect" }).send(message);
    bind({}, { origin: "https://other.nodia-tools.cv" }).send(message);
    bind({}, { source: {} }).send(message);
    expect(show).not.toHaveBeenCalled();

    const { send } = bind();
    send({ ...message, view: scenarioView });
    send({ ...message, view: { ...privateView, credentials: "unexpected" } });
    expect(show).not.toHaveBeenCalled();
    send(message);
    expect(show.mock.calls).toEqual([[privateView]]);
  } finally {
    disconnect();
  }
});

it("drops previous private packets on loss of the lease and leaves scenario updates confined to their frame", () => {
  vi.useFakeTimers({ toFake: ["performance", "setInterval", "clearInterval"] });
  const privateFrame = preview("private");
  const scenarioFrame = preview("scenario");
  const privateMessage = { type: "view", revision: 1, view: privateView };
  try {
    const initialNonce = privateFrame.nonce();
    const first = privateFrame.bind();
    first.send(privateMessage);
    const scenario = scenarioFrame.bind();
    scenario.send({ type: "view", revision: 1, view: scenarioView });
    scenario.send({ ...privateMessage, revision: 2 });
    expect(scenarioFrame.show.mock.calls).toEqual([[scenarioView]]);

    vi.advanceTimersByTime(7_000);
    scenario.send({ type: "heartbeat" });
    vi.advanceTimersByTime(1_000);
    expect(first.port.close).toHaveBeenCalledOnce();
    expect(privateFrame.show.mock.calls).toEqual([[privateView], [null]]);
    expect(scenarioFrame.show.mock.calls).toEqual([[scenarioView]]);
    expect(privateFrame.nonce()).not.toBe(initialNonce);
    first.send({ ...privateMessage, revision: 2 });
    privateFrame.bind({ nonce: initialNonce }).send(privateMessage);
    expect(privateFrame.show.mock.calls).toEqual([[privateView], [null]]);
    privateFrame.bind().send(privateMessage);
    expect(privateFrame.show).toHaveBeenLastCalledWith(privateView);
  } finally {
    privateFrame.disconnect();
    scenarioFrame.disconnect();
  }
});

it("does not send a handshake to an opaque or non-exact configured origin", () => {
  for (const origin of ["null", "*", settingsOrigin + "/settings"]) {
    const { parent, disconnect } = preview("private", origin);
    try {
      expect(parent.postMessage).not.toHaveBeenCalled();
    } finally {
      disconnect();
    }
  }
});
