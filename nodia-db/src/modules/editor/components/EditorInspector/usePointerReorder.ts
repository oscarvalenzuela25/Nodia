import { useEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramEntityId } from "../../../library/domain/document";
import { entityKey } from "../../application/entityKeys";

type HandleProps = Pick<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "onPointerDown" | "onPointerMove"
  | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture" | "onKeyDown"> & { "data-reorder-handle"?: string };
type SortableItem = { readonly id: DiagramEntityId; readonly name: string };
type Destination = { index: number; key: string; side: "before" | "after" };
type Drag = {
  item: SortableItem;
  pointer: number;
  handle: HTMLButtonElement;
  start: number;
  y: number;
  moving: boolean;
  frame?: number;
};

function dropDestination(list: HTMLUListElement, source: string, y: number): Destination | undefined {
  const rows = Array.from(list.children).filter((row): row is HTMLElement =>
    row instanceof HTMLElement && row.dataset.reorderKey !== undefined);
  const index = rows.findIndex((row) => row.dataset.reorderKey === source);
  if (index < 0) return;
  rows.splice(index, 1);
  const next = rows.findIndex((row) => {
    const bounds = row.getBoundingClientRect();
    return y < bounds.top + bounds.height / 2;
  });
  const target = next === -1 ? rows.length : next;
  const anchor = next === -1 ? rows.at(-1) : rows[next];
  if (target !== index && anchor?.dataset.reorderKey) {
    return { index: target, key: anchor.dataset.reorderKey, side: next === -1 ? "after" : "before" };
  }
}

export function usePointerReorder(items: readonly SortableItem[], enabled: boolean,
  commit: (id: DiagramEntityId, toIndex: number) => boolean) {
  const { t } = useTranslation("editor");
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  const blockedClick = useRef(false);
  const announceTimer = useRef<number>(undefined);
  const [indicator, setIndicator] = useState<{ source: string; target?: Destination }>();
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => () => {
    if (drag.current?.frame !== undefined) cancelAnimationFrame(drag.current.frame);
    window.clearTimeout(announceTimer.current);
  }, []);

  function announce(message: string) {
    window.clearTimeout(announceTimer.current);
    setAnnouncement("");
    announceTimer.current = window.setTimeout(() => setAnnouncement(message), 180);
  }

  function move(item: SortableItem, index: number, handle?: HTMLButtonElement) {
    const from = items.findIndex(({ id }) => id === item.id);
    if (from < 0 || from === index || index < 0 || index >= items.length || !commit(item.id, index)) return;
    if (handle) requestAnimationFrame(() => { if (handle.isConnected) handle.focus({ preventScroll: true }); });
    announce(t("structure.reordered", { name: item.name, position: index + 1 }));
  }

  function destination(active: Drag, root: HTMLUListElement) {
    const source = entityKey(active.item.id);
    const target = dropDestination(root, source, active.y);
    setIndicator((previous) => previous?.source === source && previous.target?.key === target?.key
      && previous.target?.side === target?.side ? previous : { source, target });
  }

  function scrollOnDrag(active: Drag) {
    if (drag.current !== active || !list.current) return;
    const scroller = list.current.closest<HTMLElement>("[data-reorder-scroll]");
    if (!scroller) return;
    const { top, bottom, height } = scroller.getBoundingClientRect();
    const edge = Math.min(36, height / 4);
    const delta = active.y < top + edge ? active.y - top - edge :
      active.y > bottom - edge ? active.y - bottom + edge : 0;
    if (delta) {
      const before = scroller.scrollTop;
      scroller.scrollTop += Math.max(-14, Math.min(14, delta / 3));
      if (before !== scroller.scrollTop) destination(active, list.current);
    }
    active.frame = requestAnimationFrame(() => scrollOnDrag(active));
  }

  function end(active: Drag, save: boolean) {
    drag.current = null;
    if (active.frame !== undefined) cancelAnimationFrame(active.frame);
    if (active.handle.hasPointerCapture?.(active.pointer)) active.handle.releasePointerCapture(active.pointer);
    setIndicator(undefined);
    if (!active.moving) return;
    blockedClick.current = true;
    const target = save && enabled && list.current && dropDestination(list.current, entityKey(active.item.id), active.y);
    if (target) move(active.item, target.index, active.handle);
    else if (!save) announce(t("structure.reorder_cancelled"));
  }

  function handle(item: SortableItem, onClick: NonNullable<ButtonHTMLAttributes<HTMLButtonElement>["onClick"]>):
  HandleProps {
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
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture?.(event.pointerId);
        drag.current = {
          item, pointer: event.pointerId, handle: event.currentTarget,
          start: event.clientY, y: event.clientY, moving: false,
        };
      },
      onPointerMove(event) {
        const active = drag.current;
        if (!active || active.pointer !== event.pointerId || !list.current) return;
        active.y = event.clientY;
        if (!active.moving && Math.abs(active.y - active.start) < 5) return;
        active.moving = true;
        destination(active, list.current);
        if (active.frame === undefined) active.frame = requestAnimationFrame(() => scrollOnDrag(active));
      },
      onPointerUp(event) {
        const active = drag.current;
        if (active?.pointer !== event.pointerId) return;
        active.y = event.clientY;
        end(active, true);
      },
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
      onKeyDown(event) {
        if (event.key === "Escape" && drag.current) {
          event.preventDefault();
          event.stopPropagation();
          end(drag.current, false);
        }
      },
    };
  }

  function cancelPointer(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer === event.pointerId) end(drag.current, false);
  }

  function row(id: DiagramEntityId) {
    const key = entityKey(id);
    return {
      "data-reorder-key": key,
      "data-reorder-source": indicator?.source === key ? "" : undefined,
      "data-reorder-drop": indicator?.target?.key === key ? indicator.target.side : undefined,
    };
  }

  return { list, handle, row, move, announcement };
}
