export function observeOverlayViewport(container: HTMLElement, scrollBody: () => HTMLElement | null) {
  const document = container.ownerDocument;
  const view = document.defaultView;
  const viewport = view?.visualViewport;
  if (!view || !viewport) return;

  let frame = 0;
  let insets = "0:0";
  const update = () => {
    frame = 0;
    // At normal zoom the keyboard can resize the visual viewport alone.
    const layoutHeight = document.documentElement.clientHeight;
    const top = viewport.scale === 1 ? Math.max(0, Math.round(viewport.offsetTop)) : 0;
    const bottom = viewport.scale === 1 ? Math.max(0, layoutHeight - top - Math.round(viewport.height)) : 0;
    const nextInsets = `${top}:${bottom}`;
    if (nextInsets === insets) return;
    container.style.setProperty("--overlay-viewport-top", `${top}px`);
    container.style.setProperty("--overlay-viewport-bottom", `${bottom}px`);
    insets = nextInsets;

    const focused = document.activeElement;
    const body = (top || bottom) && focused && scrollBody();
    if (body && focused && body.contains(focused)) {
      const scrollport = body.getBoundingClientRect();
      const control = (focused.closest(".MuiInputBase-root") ?? focused).getBoundingClientRect();
      const field = control.height + 8 <= scrollport.height ? control : focused.getBoundingClientRect();
      if (field.bottom > scrollport.bottom - 4) body.scrollTop += field.bottom - scrollport.bottom + 4;
      else if (field.top < scrollport.top + 4) body.scrollTop -= scrollport.top - field.top + 4;
    }
  };

  const schedule = () => {
    if (!frame) frame = view.requestAnimationFrame(update);
  };
  viewport.addEventListener("resize", schedule);
  viewport.addEventListener("scroll", schedule);
  schedule();
  return () => {
    viewport.removeEventListener("resize", schedule);
    viewport.removeEventListener("scroll", schedule);
    view.cancelAnimationFrame(frame);
    container.style.removeProperty("--overlay-viewport-top");
    container.style.removeProperty("--overlay-viewport-bottom");
  };
}

export function followDrawerViewport(paper: unknown) {
  if (paper instanceof HTMLElement) return observeOverlayViewport(paper, () => paper.querySelector("[data-overlay-scroll]"));
}
