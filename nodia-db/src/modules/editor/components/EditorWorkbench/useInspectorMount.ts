import { useCallback, useRef, useState } from "react";
import { restoreDialogFocus } from "../../../../components/WorkspaceDialog";

interface PanelPosition {
  element: HTMLElement | null;
  list: HTMLElement | null;
  scroll: number;
}

export function useInspectorMount() {
  // Keep one portal container so the inspector's inputs survive a move between surfaces.
  const [host] = useState(() => {
    const element = document.createElement("div");
    element.style.display = "contents";
    return element;
  });
  const position = useRef<PanelPosition | null>(null);
  const attach = useCallback((slot: HTMLElement | null) => {
    if (!slot) return;
    if (host.parentElement !== slot) slot.append(host);

    const previous = position.current;
    position.current = null;
    let frame = 0;
    if (previous) {
      const { element, list, scroll } = previous;
      frame = requestAnimationFrame(() => {
        if (list?.isConnected) list.scrollTop = scroll;
      });
      if (element) restoreDialogFocus(() => [element]);
    }

    return () => {
      cancelAnimationFrame(frame);
      const active = host.ownerDocument.activeElement;
      const list = host.querySelector<HTMLElement>("[data-overlay-scroll]");
      position.current = {
        element: active instanceof HTMLElement && host.contains(active) ? active : null,
        list,
        scroll: list?.scrollTop ?? 0,
      };
    };
  }, [host]);
  return { host, attach };
}
