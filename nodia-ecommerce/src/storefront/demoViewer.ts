import { demoProtocol, readDemoOrigin, readDemoStorefrontMessage, readDemoViewerConnect } from "../../../shared/ecommerce/demo-channel";
import type { DemoStorefront } from "../../../shared/ecommerce/demo-channel";

const handshakeIntervalMs = 1000;
const connectionLeaseMs = 8000;

type ViewerPacket<Snapshot> =
  | { type: "view"; revision: number; view: Snapshot }
  | { type: "heartbeat" }
  | { type: "invalidate" };

interface ViewerProtocol<Snapshot> {
  ready(nonce: string): unknown;
  accepts(value: unknown, nonce: string): boolean;
  read(value: unknown): ViewerPacket<Snapshot> | null;
}

export function connectStorefrontViewer<Snapshot>(
  view: Window, clientOrigin: string, protocol: ViewerProtocol<Snapshot>, show: (snapshot: Snapshot | null) => void,
) {
  const market = view.parent;
  if (market === view || readDemoOrigin(clientOrigin) !== clientOrigin) return () => {};

  let nonce = crypto.randomUUID();
  let port: MessagePort | undefined;
  let lastRevision = -1;
  let updatedAt = 0;
  let suspended = false;

  const requestConnection = () => {
    market.postMessage(protocol.ready(nonce), clientOrigin);
  };

  function closePort() {
    const previous = port;
    port = undefined;
    previous?.close();
    lastRevision = -1;
  }

  function reconnect() {
    closePort();
    show(null);
    nonce = crypto.randomUUID();
    requestConnection();
  }

  function connect(event: MessageEvent<unknown>) {
    if (suspended || port || event.origin !== clientOrigin || event.source !== market || event.ports.length !== 1) return;
    if (!protocol.accepts(event.data, nonce)) return;

    const incoming = event.ports[0];
    port = incoming;
    updatedAt = performance.now();
    incoming.onmessage = (messageEvent: MessageEvent<unknown>) => {
      if (port !== incoming) return;
      const message = protocol.read(messageEvent.data);
      if (message?.type === "invalidate") {
        reconnect();
      } else if (message?.type === "view" && message.revision > lastRevision) {
        lastRevision = message.revision;
        updatedAt = performance.now();
        show(message.view);
      } else if (message?.type === "heartbeat" && lastRevision >= 0) {
        updatedAt = performance.now();
      }
    };
    const lost = () => { if (port === incoming) reconnect(); };
    incoming.addEventListener("messageerror", lost);
    incoming.addEventListener("close", lost);
  }

  const hide = () => {
    suspended = true;
    closePort();
    show(null);
  };
  const restore = () => {
    if (!suspended) return;
    suspended = false;
    reconnect();
  };

  view.addEventListener("message", connect);
  view.addEventListener("pagehide", hide);
  view.addEventListener("pageshow", restore);
  const timer = view.setInterval(() => {
    if (suspended) return;
    if (!port) requestConnection();
    else if (performance.now() - updatedAt >= connectionLeaseMs) reconnect();
  }, handshakeIntervalMs);
  requestConnection();

  return () => {
    view.removeEventListener("message", connect);
    view.removeEventListener("pagehide", hide);
    view.removeEventListener("pageshow", restore);
    view.clearInterval(timer);
    closePort();
  };
}

export function connectDemoStorefront(view: Window, clientOrigin: string, show: (storefront: DemoStorefront | null) => void) {
  return connectStorefrontViewer<DemoStorefront | null>(view, clientOrigin, {
    ready: nonce => ({ type: "nodia:ecommerce-demo:ready", protocol: demoProtocol, nonce }),
    accepts: (value, nonce) => readDemoViewerConnect(value)?.nonce === nonce,
    read: value => {
      const message = readDemoStorefrontMessage(value);
      return message?.type === "view" ? { type: "view", revision: message.revision, view: message.storefront } : message;
    },
  }, show);
}
