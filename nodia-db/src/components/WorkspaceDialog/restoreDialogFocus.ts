export function restoreDialogFocus(targets: () => readonly (HTMLElement | null | undefined)[]) {
  requestAnimationFrame(() => {
    const target = targets().find((element) =>
      element?.isConnected && !element.closest('[inert], [aria-hidden="true"]') &&
      !element.matches(":disabled") && element.getClientRects().length > 0);
    target?.focus({ preventScroll: true });
  });
}
