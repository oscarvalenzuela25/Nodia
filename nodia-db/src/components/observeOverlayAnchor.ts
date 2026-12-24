export function observeOverlayAnchor(trigger: HTMLElement, update: () => void) {
  const owner = trigger.ownerDocument;
  const view = owner.defaultView;
  if (!view) return;

  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = view.requestAnimationFrame(() => {
      frame = 0;
      if (trigger.isConnected) update();
    });
  };
  const onScroll = (event: Event) => {
    if (event.target instanceof Node && event.target.contains(trigger)) schedule();
  };
  const viewport = view.visualViewport;
  owner.addEventListener("scroll", onScroll, { capture: true, passive: true });
  viewport?.addEventListener("resize", schedule);
  viewport?.addEventListener("scroll", schedule);
  return () => {
    owner.removeEventListener("scroll", onScroll, true);
    viewport?.removeEventListener("resize", schedule);
    viewport?.removeEventListener("scroll", schedule);
    if (frame) view.cancelAnimationFrame(frame);
  };
}
