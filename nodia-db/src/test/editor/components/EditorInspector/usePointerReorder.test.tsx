import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePointerReorder } from "../../../../modules/editor/components/EditorInspector/usePointerReorder";
import en from "../../../../translate/en/editor.json";

const i18n = createInstance();
await i18n.init({ lng: "en", resources: { en: { editor: en } }, defaultNS: "editor" });

const items = [{ id: 1, name: "First" }, { id: 2, name: "Second" }, { id: 3, name: "Third" }] as const;

function setup(heights = [120, 28, 70], viewportHeight = 290) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"] });
  const commit = vi.fn(() => true);
  const openMenu = vi.fn();
  function Panel() {
    const reorder = usePointerReorder(items, true, commit);
    return (
      <section aria-label="Scrollable panel" data-reorder-scroll>
        <ul ref={reorder.list}>
          {items.map((item) => (
            <li key={item.id} {...reorder.row(item.id)}>
              <button {...reorder.handle(item, openMenu)}>{item.name}</button>
            </li>
          ))}
        </ul>
        <span role="status">{reorder.announcement}</span>
      </section>
    );
  }
  render(<I18nextProvider i18n={i18n}><Panel /></I18nextProvider>);

  const scroller = screen.getByRole("region", { name: "Scrollable panel" });
  const list = screen.getByRole("list");
  const rows = within(list).getAllByRole("listitem");
  const height = heights.reduce((sum, rowHeight) => sum + rowHeight, 0) + 4 * (rows.length - 1);
  Object.defineProperty(scroller, "scrollHeight", { value: height });
  Object.defineProperty(scroller, "clientHeight", { value: viewportHeight });
  vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(new DOMRect(40, 80, 280, viewportHeight));
  vi.spyOn(list, "getBoundingClientRect").mockImplementation(() => new DOMRect(40, 80 - scroller.scrollTop, 280, height));
  rows.forEach((row, index) => {
    const top = 80 + heights.slice(0, index).reduce((sum, rowHeight) => sum + rowHeight + 4, 0);
    vi.spyOn(row, "getBoundingClientRect").mockImplementation(() => new DOMRect(40, top - scroller.scrollTop, 280, heights[index]));
  });

  return { grip: screen.getByRole("button", { name: "First" }), scroller, rows, commit, openMenu };
}

function pointer(y: number, x = 60) {
  return { pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y };
}

function nextFrames(milliseconds = 17) {
  act(() => { vi.advanceTimersByTime(milliseconds); });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("pointer reorder", () => {
  it("raises the real item and displaces the shorter neighbor before committing once", () => {
    const { grip, rows, commit, openMenu } = setup();
    fireEvent.pointerDown(grip, pointer(100));
    fireEvent.pointerMove(grip, pointer(132));
    nextFrames();

    expect(rows[0]).toHaveAttribute("data-reorder-source");
    expect(rows[0].style.getPropertyValue("--reorder-shift")).toBe("32px");
    expect(rows[1].style.getPropertyValue("--reorder-shift")).toBe("-124px");
    expect(rows[2]).not.toHaveAttribute("data-reorder-shift");
    expect(commit).not.toHaveBeenCalled();

    fireEvent.pointerUp(grip, pointer(132));
    fireEvent.click(grip, { detail: 1 });
    expect(commit).toHaveBeenCalledExactlyOnceWith(1, 1);
    expect(openMenu).not.toHaveBeenCalled();
    expect(rows[0]).not.toHaveAttribute("data-reorder-source");
    expect(rows[1]).not.toHaveAttribute("data-reorder-shift");
  });

  it("keeps a click below the movement threshold available for the action menu", () => {
    const { grip, rows, commit, openMenu } = setup();
    fireEvent.pointerDown(grip, pointer(100));
    fireEvent.pointerMove(grip, pointer(103));
    nextFrames();
    fireEvent.pointerUp(grip, pointer(103));
    fireEvent.click(grip, { detail: 1 });

    expect(openMenu).toHaveBeenCalledTimes(1);
    expect(rows[0]).not.toHaveAttribute("data-reorder-source");
    expect(commit).not.toHaveBeenCalled();
  });

  it("returns a displaced neighbor to its original position when crossing to the other side", () => {
    const { rows, commit } = setup([34, 34, 34]);
    const handle = screen.getByRole("button", { name: "Second" });
    fireEvent.pointerDown(handle, pointer(135));
    fireEvent.pointerMove(handle, pointer(163));
    nextFrames();
    expect(rows[2].style.getPropertyValue("--reorder-shift")).toBe("-38px");

    fireEvent.pointerMove(handle, pointer(101));
    nextFrames();
    expect(rows[0].style.getPropertyValue("--reorder-shift")).toBe("38px");
    expect(Number.parseFloat(rows[2].style.getPropertyValue("--reorder-shift")) || 0).toBe(0);
    fireEvent.pointerUp(handle, pointer(101));
    expect(commit).toHaveBeenCalledExactlyOnceWith(2, 0);
  });

  it.each(["outside", "Escape", "lost capture"])("cancels on %s and clears the preview", (reason) => {
    const { grip, rows, commit } = setup();
    fireEvent.pointerDown(grip, pointer(100));
    fireEvent.pointerMove(grip, pointer(145));
    nextFrames();

    expect(rows[1]).toHaveAttribute("data-reorder-shift");
    if (reason === "outside") fireEvent.pointerUp(grip, pointer(145, 400));
    if (reason === "Escape") {
      fireEvent.keyDown(grip, { key: "Escape" });
      fireEvent.pointerUp(grip, pointer(145));
    }
    if (reason === "lost capture") fireEvent.lostPointerCapture(grip, pointer(145));
    nextFrames(520);

    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]).not.toHaveAttribute("data-reorder-source");
    expect(rows[1].style.getPropertyValue("--reorder-shift")).toBe("");
    expect(grip).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent(en.structure.reorder_cancelled);
  });

  it("holds the grabbed row against the pointer while scrolling farther down", () => {
    const { grip, scroller, rows, commit } = setup([34, 180, 34], 110);
    fireEvent.pointerDown(grip, pointer(100));
    fireEvent.pointerMove(grip, pointer(186));
    nextFrames(390);

    expect(scroller.scrollTop).toBe(scroller.scrollHeight - scroller.clientHeight);
    expect(rows[0].style.getPropertyValue("--reorder-shift")).toBe(`${86 + scroller.scrollTop}px`);
    expect(rows[2].style.getPropertyValue("--reorder-shift")).toBe("-38px");
    fireEvent.pointerUp(grip, pointer(186));
    expect(commit).toHaveBeenCalledExactlyOnceWith(1, 2);
  });
});
