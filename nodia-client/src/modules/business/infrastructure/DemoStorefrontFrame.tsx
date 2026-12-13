import { useLayoutEffect, useRef } from "react";
import { Alert, Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  demoProtocol, readDemoOrigin, readDemoViewerReady,
  type DemoStorefront, type DemoStorefrontMessage,
} from "../../../../../shared/ecommerce/demo-channel";
import {
  readReferenceViewerReady, referenceProtocol, type ReferenceMode, type ReferenceView, type ReferenceViewerMessage,
} from "../../../../../shared/ecommerce/reference-channel";
import { canUseDemoMarketData } from "../../../demo/demoMarketAccess";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";

type ViewConnection = { port: MessagePort; nonce: string; revision: number; invalidated: boolean };
type FrameView = { mode: "demo"; storefront: DemoStorefront | null } | ReferenceView;
const framePaths: Record<FrameView["mode"], string> = {
  demo: "/demo",
  private: "/preview",
  scenario: "/demo/scenario",
};

function sendView(connection: ViewConnection, view: FrameView) {
  const revision = ++connection.revision;
  const message = view.mode === "demo"
    ? { type: "view", revision, storefront: view.storefront } satisfies DemoStorefrontMessage
    : { type: "view", revision, view } satisfies ReferenceViewerMessage;
  connection.port.postMessage(message);
}

function viewKey(view: FrameView): string | null {
  const revision = view.storefront?.revision ?? null;
  return view.mode === "scenario" ? view.scenario + ":" + (revision ?? "") : revision;
}

function StorefrontFrame({ title, view, authorityUntil }: { title: string; view: FrameView; authorityUntil: number }) {
  const { t } = useTranslation("core");
  const frame = useRef<HTMLIFrameElement>(null);
  const connection = useRef<ViewConnection | null>(null);
  const projection = useRef(view);
  const lease = useRef(authorityUntil);
  const mode = view.mode;
  const configured = readDemoOrigin(import.meta.env.VITE_ECOMMERCE_DEMO_ORIGIN);
  const origin = configured === window.location.origin ? null : configured;

  function maySend(currentMode: "demo" | ReferenceMode) {
    return currentMode === "demo" ? canUseDemoMarketData()
      : hasActiveSession(useAuthStore.getState()) && lease.current > Date.now();
  }

  useLayoutEffect(() => {
    if (!origin) return;
    const targetOrigin = origin;

    function disconnect() {
      connection.current?.port.close();
      connection.current = null;
    }

    function connect(event: MessageEvent<unknown>) {
      const target = frame.current?.contentWindow;
      if (!target || event.source !== target || readDemoOrigin(event.origin) !== origin ||
          event.ports.length !== 0 || !maySend(mode)) return;
      const referenceReady = mode === "demo" ? null : readReferenceViewerReady(event.data);
      const ready = mode === "demo" ? readDemoViewerReady(event.data) : referenceReady?.mode === mode ? referenceReady : null;
      if (!ready || ready.nonce === connection.current?.nonce) return;

      disconnect();
      const { port1, port2 } = new MessageChannel();
      const active = { port: port1, nonce: ready.nonce, revision: 0, invalidated: false };
      connection.current = active;
      port1.onmessageerror = () => { if (connection.current === active) disconnect(); };
      try {
        const reply = mode === "demo"
          ? { type: "nodia:ecommerce-demo:connect", protocol: demoProtocol, nonce: ready.nonce }
          : { type: "nodia:ecommerce-reference:connect", protocol: referenceProtocol, nonce: ready.nonce, mode };
        target.postMessage(reply, { targetOrigin, transfer: [port2] });
        sendView(active, projection.current);
      } catch {
        port2.close();
        disconnect();
      }
    }

    window.addEventListener("message", connect);
    window.addEventListener("pagehide", disconnect);
    const unsubscribe = useAuthStore.subscribe((next, previous) => {
      if (next.sessionStatus !== previous.sessionStatus || next.sessionVersion !== previous.sessionVersion ||
          !maySend(mode)) disconnect();
    });
    const heartbeat = window.setInterval(() => {
      if (!maySend(mode)) {
        disconnect();
        return;
      }
      const active = connection.current;
      if (active && !active.invalidated) active.port.postMessage({ type: "heartbeat" } satisfies DemoStorefrontMessage);
    }, 2000);

    return () => {
      window.removeEventListener("message", connect);
      window.removeEventListener("pagehide", disconnect);
      window.clearInterval(heartbeat);
      unsubscribe();
      disconnect();
    };
  }, [origin, mode]);

  useLayoutEffect(() => {
    const previous = viewKey(projection.current);
    projection.current = view;
    lease.current = authorityUntil;
    const active = connection.current;
    if (!active) return;
    if (!maySend(mode)) {
      active.port.close();
      connection.current = null;
      return;
    }
    if (active.invalidated || previous === viewKey(view)) return;
    if (previous !== null) {
      // The old port can no longer deliver catalog data. The viewer negotiates another nonce.
      active.invalidated = true;
      active.port.postMessage({ type: "invalidate" } satisfies DemoStorefrontMessage);
    } else {
      sendView(active, view);
    }
  }, [view, authorityUntil, mode]);

  if (!origin) return <Alert severity="info">{t("demo_ecommerce_viewer_unavailable")}</Alert>;

  return (
    <Box component="iframe" ref={frame} title={title} src={origin + framePaths[mode]}
      sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
      sx={{ display: "block", border: 0, width: "100%", height: "100%", minHeight: { xs: 280, sm: 360 } }} />
  );
}

export default function DemoStorefrontFrame({ title, storefront }: { title: string; storefront: DemoStorefront | null }) {
  return <StorefrontFrame title={title} view={{ mode: "demo", storefront }} authorityUntil={0} />;
}

export function ReferenceStorefrontFrame({ title, view, authorityUntil }: { title: string; view: ReferenceView; authorityUntil: number }) {
  return <StorefrontFrame key={view.mode} title={title} view={view} authorityUntil={authorityUntil} />;
}
