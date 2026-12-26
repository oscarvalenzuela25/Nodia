import { useLayoutEffect, useRef } from "react";

export function useProductCommandFocus(busy: boolean, enabled: boolean) {
  const previous = useRef<{ control: HTMLElement; dialog: HTMLElement } | null>(null);

  useLayoutEffect(() => {
    const origin = previous.current;
    if (busy || !origin) return;
    previous.current = null;
    const { control, dialog } = origin;
    if (!control.isConnected || control.matches(":disabled")) return;
    const { activeElement, body } = control.ownerDocument;
    if (activeElement === body || activeElement === dialog || activeElement === dialog.parentElement) {
      control.focus({ preventScroll: true });
    }
  }, [busy]);

  return () => {
    if (!enabled) return;
    const control = document.activeElement;
    const dialog = control?.closest<HTMLElement>('[role="dialog"]');
    if (control instanceof HTMLElement && dialog && control !== dialog) previous.current = { control, dialog };
  };
}
