import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramViewport } from "../../../library/domain/document";
import type { Bounds, Point } from "./geometry";
import { CanvasDebug } from "./styles";

type CanvasDiagnosticsProps = {
  frame: RefObject<HTMLElement | null>;
  viewport: DiagramViewport;
  clip: Bounds;
  linking: boolean;
};

export function CanvasDiagnostics({ frame, viewport, clip, linking }: CanvasDiagnosticsProps) {
  const { t } = useTranslation("canvas");
  const [pointer, setPointer] = useState<{ screen: Point; canvas: Point } | null>(null);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const track = (event: PointerEvent) => {
      const bounds = element.getBoundingClientRect();
      setPointer({
        screen: { x: event.clientX, y: event.clientY },
        canvas: { x: event.clientX - bounds.left - element.clientLeft, y: event.clientY - bounds.top - element.clientTop },
      });
    };
    const leave = () => setPointer(null);
    element.addEventListener("pointermove", track, { passive: true });
    element.addEventListener("pointerleave", leave);
    return () => {
      element.removeEventListener("pointermove", track);
      element.removeEventListener("pointerleave", leave);
    };
  }, [frame]);

  const coordinates = ({ x, y }: Point) => t("coordinates", { x: x.toFixed(2), y: y.toFixed(2) });
  const diagramPointer = pointer && { x: clip.x + pointer.canvas.x / viewport.zoom, y: clip.y + pointer.canvas.y / viewport.zoom };
  return (
    <CanvasDebug role="group" aria-label={t("debug_label")} data-linking={linking}>
      <span>{t("debug_viewport", { position: coordinates(viewport.pan), zoom: viewport.zoom.toFixed(2) })}</span>
      <span>{t("debug_bounds", { position: coordinates(clip), width: clip.width.toFixed(2), height: clip.height.toFixed(2) })}</span>
      {pointer && diagramPointer && (
        <span>{t("debug_pointer", { screen: coordinates(pointer.screen), diagram: coordinates(diagramPointer) })}</span>
      )}
    </CanvasDebug>
  );
}
