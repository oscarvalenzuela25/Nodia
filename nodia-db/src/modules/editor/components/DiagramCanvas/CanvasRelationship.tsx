import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import type { DiagramRelationship } from "../../../library/domain/document";
import { cardinalityLabels, nodeKey, safeCanvasColor } from "./geometry";
import type { Point, RelationshipSegment } from "./geometry";
import type { CanvasEntity, CanvasOptions, SelectionModifiers } from "./types";
import { WireMarker, WireName } from "./styles";
import { relationshipLabelHeight } from "./wireRouting";

type Props = {
  relationship: DiagramRelationship;
  segments: readonly RelationshipSegment[];
  label: RelationshipSegment["label"];
  state: "selected" | "related" | "muted" | "normal";
  options?: CanvasOptions;
  onSelect(entity: CanvasEntity, event: SelectionModifiers): void;
  onOpen(entity: CanvasEntity): void;
};

function shorten(text: string, limit: number) {
  const characters = Array.from(text);
  return characters.length > limit ? characters.slice(0, limit - 1).join("") + "…" : text;
}

function Cardinality({ at, label }: { at: Point; label: string }) {
  const width = Math.max(19, Array.from(label).length * 7 + 10);
  return (
    <WireMarker transform={`translate(${at.x} ${at.y})`} data-wire-cardinality aria-hidden>
      <rect x={-width / 2} y={-9.5} width={width} height={19} rx={9.5} />
      <text>{label}</text>
    </WireMarker>
  );
}

export function CanvasRelationship({ relationship, segments, label, state, options, onSelect, onOpen }: Props) {
  const { t } = useTranslation("canvas");
  const theme = useTheme();
  const entity: CanvasEntity = { kind: "relationship", id: relationship.id };
  const emphasized = state === "selected" || state === "related";
  const color = emphasized ? theme.palette.primary.main : safeCanvasColor(relationship.color) ?? theme.palette.text.secondary;
  const name = relationship.name || t("unnamed_relationship", { id: relationship.id });
  const cardinality = cardinalityLabels(relationship);
  const paths = segments.map(({ path }) => path).join(" ");
  return (
    <g data-wire-state={state} color={color} fill="none" strokeLinecap="round" strokeLinejoin="round"
      onClick={(event) => onSelect(entity, event)} onDoubleClick={() => onOpen(entity)}>
      <title>{name}</title>
      <path d={paths} stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth={emphasized ? 2.3 : 1.4} aria-hidden />
      {options?.showCardinality !== false && segments.map(({ markers }, index) => markers && (
        <g key={index}>
          <Cardinality at={markers.start} label={shorten(cardinality.start, 6)} />
          <Cardinality at={markers.end} label={shorten(cardinality.end, 6)} />
        </g>
      ))}
      {options?.showRelationshipLabels !== false && label.text && (
        <>
          {label.leader && <path d={label.leader} stroke="currentColor" vectorEffect="non-scaling-stroke" aria-hidden />}
          <WireName data-wire-label transform={`translate(${label.x} ${label.y})`} aria-hidden>
            <rect x={-label.width / 2} y={-relationshipLabelHeight / 2} width={label.width} height={relationshipLabelHeight} rx={5} />
            <text>{label.text}</text>
          </WireName>
        </>
      )}
      <path
        d={paths} data-wire-hit data-diagram-entity={nodeKey(entity)} role="button" tabIndex={0}
        vectorEffect="non-scaling-stroke" aria-pressed={state === "selected"}
        aria-label={t("select_relationship", { name })}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          if (event.key === "Enter") onOpen(entity);
          else onSelect(entity, event);
        }}
      />
    </g>
  );
}
