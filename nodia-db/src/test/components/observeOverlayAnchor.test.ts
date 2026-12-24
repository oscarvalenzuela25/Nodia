import { afterEach, describe, expect, it, vi } from "vitest";
import { observeOverlayAnchor } from "../../components/observeOverlayAnchor";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("observeOverlayAnchor", () => {
  it("batches ancestor scroll events and ignores scroll inside another layer", () => {
    const scrollport = document.createElement("div");
    const trigger = document.createElement("button");
    const popup = document.createElement("div");
    scrollport.append(trigger);
    document.body.append(scrollport, popup);
    let frame: FrameRequestCallback | undefined;
    const request = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frame = callback;
      return 1;
    });
    const update = vi.fn();
    const stop = observeOverlayAnchor(trigger, update);

    popup.dispatchEvent(new Event("scroll"));
    expect(request).not.toHaveBeenCalled();
    scrollport.dispatchEvent(new Event("scroll"));
    scrollport.dispatchEvent(new Event("scroll"));
    expect(request).toHaveBeenCalledTimes(1);

    frame?.(performance.now());
    expect(update).toHaveBeenCalledTimes(1);
    stop?.();
    scrollport.dispatchEvent(new Event("scroll"));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("cancels a scheduled update when the overlay closes", () => {
    const trigger = document.createElement("button");
    document.body.append(trigger);
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(7);
    const cancel = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const update = vi.fn();
    const stop = observeOverlayAnchor(trigger, update);

    document.dispatchEvent(new Event("scroll"));
    stop?.();

    expect(cancel).toHaveBeenCalledWith(7);
    expect(update).not.toHaveBeenCalled();
  });
});
