import { useEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramEntityId } from "../../../library/domain/document";
import { entityKey } from "../../application/entityKeys";

type HandleProps = Pick<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "onPointerDown" | "onPointerMove"
  | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture" | "onKeyDown"> & { "data-reorder-handle"?: string };
type SortableItem = { readonly id: DiagramEntityId; readonly name: string };
type PositionedRow = { node: HTMLElement; top: number; bottom: number };
type DragLayout = {
  list: HTMLUListElement;
  scroller: HTMLElement;
  rows: PositionedRow[];
  source: number;
  target: number;
  scrollTop: number;
  maxScroll: number;
};
type Drag = {
  item: SortableItem;
  pointer: number;
  handle: HTMLButtonElement;
  startY: number;
  x: number;
  y: number;
  layout?: DragLayout;
  frame?: number;
};
type PaintedRows = { tops: Map<HTMLElement, number>; scroller: HTMLElement; scrollTop: number };

const moveAnimationId = "nodia-db-row-move";
const rowShift = "--reorder-shift";

function sortableRows(list: HTMLUListElement) {
  return Array.from(list.children).filter((row): row is HTMLElement =>
    row instanceof HTMLElement && row.dataset.reorderKey !== undefined);
}

function scrollerFor(list: HTMLUListElement) {
  return list.closest<HTMLElement>("[data-reorder-scroll]") ?? list;
}

function measureDrag(list: HTMLUListElement, item: SortableItem): DragLayout | undefined {
  const nodes = sortableRows(list);
  const source = nodes.findIndex((row) => row.dataset.reorderKey === entityKey(item.id));
  if (source < 0 || nodes.length < 2) return;
  const rows = nodes.map((node) => {
    node.getAnimations?.().filter(({ id }) => id === moveAnimationId).forEach((animation) => animation.cancel());
    const { top, bottom } = node.getBoundingClientRect();
    return { node, top, bottom };
  });
  const scroller = scrollerFor(list);
  return { list, scroller, rows, source, target: source, scrollTop: scroller.scrollTop,
    maxScroll: scroller.scrollHeight - scroller.clientHeight };
}

function destination({ rows, source }: DragLayout, offset: number) {
  const direction = Math.sign(offset);
  if (!direction) return source;
  // The leading edge crosses each sibling's midpoint in the unshifted layout.
  // This works for both a short field and a fully expanded table.
  const edge = (direction > 0 ? rows[source].bottom : rows[source].top) + offset;
  let target = source;
  for (let index = source + direction; index >= 0 && index < rows.length; index += direction) {
    const { top, bottom } = rows[index];
    if (direction * (edge - (top + bottom) / 2) < 0) break;
    target = index;
  }
  return target;
}

function shiftRow(node: HTMLElement, pixels: number) {
  if (!pixels && !node.hasAttribute("data-reorder-shift")) return;
  const next = `${pixels}px`;
  if (node.style.getPropertyValue(rowShift) === next) return;
  node.setAttribute("data-reorder-shift", "");
  node.style.setProperty(rowShift, next);
}

function offsetFor(drag: Drag, layout: DragLayout) {
  return drag.y - drag.startY + layout.scroller.scrollTop - layout.scrollTop;
}

function containsPoint(rect: DOMRect, x: number, y: number) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function matchesOrder(layout: DragLayout, items: readonly SortableItem[]) {
  return items.length === layout.rows.length && layout.rows.every(({ node }, index) =>
    node.parentElement === layout.list && node.dataset.reorderKey === entityKey(items[index].id));
}

function drawDrag(active: Drag, layout: DragLayout, inside: boolean) {
  const { source, rows } = layout;
  const offset = offsetFor(active, layout);
  const target = inside ? destination(layout, offset) : source;
  shiftRow(rows[source].node, offset);
  if (layout.target === target) return;
  const shift = target > source ? rows[source].top - rows[source + 1].top
    : target < source ? rows[source].bottom - rows[source - 1].bottom : 0;
  const first = Math.min(source, target);
  const last = Math.max(source, target);
  for (let index = Math.min(first, layout.target); index <= Math.max(last, layout.target); index++) {
    if (index !== source) shiftRow(rows[index].node, index >= first && index <= last ? shift : 0);
  }
  layout.target = target;
}

function paintDrag(current: Drag, layout: DragLayout) {
  current.frame = undefined;
  const viewport = layout.scroller.getBoundingClientRect();
  const inViewport = containsPoint(viewport, current.x, current.y);
  const edge = Math.min(40, viewport.height / 4);
  const distance = current.y < viewport.top + edge ? current.y - viewport.top - edge
    : Math.max(0, current.y - viewport.bottom + edge);
  const before = layout.scroller.scrollTop;
  if (inViewport && distance) {
    const step = Math.max(-14, Math.min(14, distance / 3));
    layout.scroller.scrollTop = Math.max(0, Math.min(layout.maxScroll, before + step));
  }
  const inside = inViewport && containsPoint(layout.list.getBoundingClientRect(), current.x, current.y);
  drawDrag(current, layout, inside);
  if (before !== layout.scroller.scrollTop) schedulePaint(current, layout);
}

function schedulePaint(current: Drag, layout: DragLayout) {
  if (current.frame === undefined) current.frame = requestAnimationFrame(() => paintDrag(current, layout));
}

function clearDrag(active: Drag) {
  if (active.frame !== undefined) cancelAnimationFrame(active.frame);
  active.layout?.rows.forEach(({ node }) => {
    node.removeAttribute("data-reorder-source");
    node.removeAttribute("data-reorder-shift");
    node.style.removeProperty(rowShift);
  });
  if (active.handle.hasPointerCapture?.(active.pointer)) active.handle.releasePointerCapture(active.pointer);
}

function capturePaintedRows(list: HTMLUListElement | null): PaintedRows | undefined {
  if (!list || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  const scroller = scrollerFor(list);
  const tops = new Map(sortableRows(list).map((node) => [node, node.getBoundingClientRect().top]));
  return { tops, scroller, scrollTop: scroller.scrollTop };
}

export function usePointerReorder(items: readonly SortableItem[], enabled: boolean,
  commit: (id: DiagramEntityId, toIndex: number) => boolean) {
  const { t } = useTranslation("editor");
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  const blockedClick = useRef(false);
  const announceTimer = useRef<number>(undefined);
  const focusFrame = useRef<number>(undefined);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => () => {
    const active = drag.current;
    drag.current = null;
    if (active) clearDrag(active);
    if (focusFrame.current !== undefined) cancelAnimationFrame(focusFrame.current);
    window.clearTimeout(announceTimer.current);
  }, []);

  useEffect(() => {
    const active = drag.current;
    if (!active || (enabled && active.handle.isConnected && (!active.layout || matchesOrder(active.layout, items)))) return;
    drag.current = null;
    blockedClick.current = Boolean(active.layout);
    clearDrag(active);
  }, [enabled, items]);

  function announce(message: string) {
    window.clearTimeout(announceTimer.current);
    setAnnouncement("");
    announceTimer.current = window.setTimeout(() => setAnnouncement(message), 500);
  }

  function restoreFocus(handle: HTMLButtonElement, painted?: PaintedRows) {
    if (focusFrame.current !== undefined) cancelAnimationFrame(focusFrame.current);
    focusFrame.current = requestAnimationFrame(() => {
      if (!handle.isConnected) return;
      const item = handle.closest<HTMLElement>("[data-reorder-key]");
      const scroller = list.current && scrollerFor(list.current);
      const reveal = item && scroller && item.offsetHeight <= scroller.clientHeight ? item : handle;
      reveal.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      handle.focus({ preventScroll: true });
      if (!painted) return;
      const scrollChange = painted.scroller.scrollTop - painted.scrollTop;
      painted.tops.forEach((previousTop, node) => {
        if (!node.isConnected) return;
        const offset = previousTop - node.getBoundingClientRect().top - scrollChange;
        if (Math.abs(offset) < 1) return;
        node.animate?.([{ transform: `translateY(${offset}px)` }, { transform: "none" }],
          { id: moveAnimationId, duration: 140, easing: "ease-out" });
      });
    });
  }

  function move(item: SortableItem, index: number, handle?: HTMLButtonElement, before?: PaintedRows) {
    const from = items.findIndex(({ id }) => id === item.id);
    if (from < 0 || from === index || index < 0 || index >= items.length) return false;
    const painted = before ?? capturePaintedRows(list.current);
    if (!commit(item.id, index)) return false;
    if (handle) restoreFocus(handle, painted);
    announce(t("structure.reordered", { name: item.name, position: index + 1 }));
    return true;
  }

  function end(active: Drag, save: boolean) {
    const layout = active.layout;
    const target = layout && save && enabled && list.current === layout.list && matchesOrder(layout, items)
      && containsPoint(layout.scroller.getBoundingClientRect(), active.x, active.y)
      && containsPoint(layout.list.getBoundingClientRect(), active.x, active.y) ? destination(layout, offsetFor(active, layout)) : undefined;
    const painted = layout && capturePaintedRows(layout.list);
    drag.current = null;
    clearDrag(active);
    if (!layout) return;
    blockedClick.current = true;
    if (target !== undefined && move(active.item, target, active.handle, painted)) return;
    restoreFocus(active.handle, painted);
    if (target === undefined) announce(t("structure.reorder_cancelled"));
  }

  function cancelPointer(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (active?.pointer === event.pointerId) end(active, false);
  }

  function handle(item: SortableItem, onClick: NonNullable<ButtonHTMLAttributes<HTMLButtonElement>["onClick"]>): HandleProps {
    return {
      "data-reorder-handle": enabled ? "" : undefined,
      onClick(event) {
        if (blockedClick.current && event.detail > 0) {
          blockedClick.current = false;
          event.preventDefault();
          return;
        }
        onClick(event);
      },
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0 || drag.current) return;
        blockedClick.current = false;
        if (!enabled) return;
        const handle = event.currentTarget;
        handle.focus({ preventScroll: true });
        handle.setPointerCapture?.(event.pointerId);
        drag.current = { item, pointer: event.pointerId, handle, startY: event.clientY, x: event.clientX, y: event.clientY };
      },
      onPointerMove(event) {
        const active = drag.current;
        if (!active || active.pointer !== event.pointerId || !list.current) return;
        active.x = event.clientX;
        active.y = event.clientY;
        if (!active.layout && Math.abs(active.y - active.startY) >= 5) {
          active.layout = measureDrag(list.current, active.item);
          active.layout?.rows[active.layout.source].node.setAttribute("data-reorder-source", "");
        }
        if (active.layout) schedulePaint(active, active.layout);
      },
      onPointerUp(event) {
        const active = drag.current;
        if (active?.pointer !== event.pointerId) return;
        active.x = event.clientX;
        active.y = event.clientY;
        end(active, true);
      },
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
      onKeyDown(event) {
        if (event.key !== "Escape" || !drag.current) return;
        event.preventDefault();
        event.stopPropagation();
        end(drag.current, false);
      },
    };
  }

  function row(id: DiagramEntityId) {
    return { "data-reorder-key": entityKey(id) };
  }

  return { list, handle, row, move, announcement };
}
