import { useLayoutEffect, useRef } from "react";

export function useCashCommandFocus(busy: boolean) {
  const previous = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const element = previous.current;
    if (busy || !element) return;
    previous.current = null;
    if (!element.isConnected || element.matches(":disabled")) return;

    const { activeElement, body } = element.ownerDocument;
    if (activeElement === body || activeElement === element.closest('[role="dialog"]')) {
      element.focus({ preventScroll: true });
    }
  }, [busy]);

  return () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest('[role="dialog"]')) {
      previous.current = active;
    }
  };
}
