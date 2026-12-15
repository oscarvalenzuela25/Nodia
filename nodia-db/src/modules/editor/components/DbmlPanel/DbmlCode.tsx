import { useCallback, useMemo, useState, type CSSProperties, type ComponentPropsWithRef, type ReactNode } from "react";
import { CodeArea, CodeGutter, CodeMirror, CodeViewport } from "./styles";

type CodeProps = ComponentPropsWithRef<typeof CodeArea> & { value: string };
type Metrics = { top: number; left: number; height: number; lineHeight: number };

const comment = /\/\/.*$|--.*$/;
const identifier = /"(?:\\.|[^"\\])*"/;
const literal = /'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|#[\da-f]{6}\b/;
const keyword = /\b(?:table|ref|enum|indexes|note|headercolor|pk|unique|not|null|increment|default|check|name|delete|update|true|false)\b/i;
const dataType = /\b(?:bigint|smallint|int|integer|serial|bigserial|tinyint|nvarchar|varchar|char|text|decimal|numeric|money|float|double|real|bool|boolean|date|datetime|timestamp|timestamptz|time|uuid|json|jsonb|blob|bytea|binary|varbinary)\b/i;
const numeric = /\b\d+(?:\.\d+)?\b/;
const punctuation = /[{}[\]():.,<>]/;
const patterns = { comment, identifier, literal, keyword, type: dataType, number: numeric, punctuation };
const tokenNames = Object.keys(patterns);
const syntax = new RegExp(Object.entries(patterns)
  .map(([name, pattern]) => "(?<" + name + ">" + pattern.source + ")").join("|"), "gi");

function highlight(line: string) {
  if (line.length > 8_192) return line;
  const content: ReactNode[] = [];
  let cursor = 0;
  for (const match of line.matchAll(syntax)) {
    const [text] = match;
    const token = tokenNames.find((name) => match.groups?.[name] !== undefined);
    content.push(line.slice(cursor, match.index), <span key={match.index} data-token={token}>{text}</span>);
    cursor = match.index + text.length;
  }
  return [...content, line.slice(cursor)];
}

export default function DbmlCode({ value, ref, ...props }: CodeProps) {
  const [metrics, setMetrics] = useState<Metrics>({ top: 0, left: 0, height: 500, lineHeight: 20 });
  const [composing, setComposing] = useState(false);
  const lines = useMemo(() => value.split(/\r\n?|\n/), [value]);

  function measure(area: HTMLTextAreaElement) {
    const lineHeight = Number.parseFloat(getComputedStyle(area).lineHeight) || 20;
    const next = { top: area.scrollTop, left: area.scrollLeft, height: area.clientHeight || 500, lineHeight };
    setMetrics((last) => last.top === next.top && last.left === next.left
      && last.height === next.height && last.lineHeight === next.lineHeight ? last : next);
  }

  // Read geometry on mount or resize. Scrolling only moves the two visual layers.
  const connect = useCallback((area: HTMLTextAreaElement | null) => {
    if (!area) return;
    let detach: void | (() => void);
    if (typeof ref === "function") detach = ref(area);
    else if (ref) ref.current = area;
    measure(area);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => measure(area)) : undefined;
    observer?.observe(area);
    return () => {
      observer?.disconnect();
      if (typeof detach === "function") detach();
      else if (typeof ref === "function") ref(null);
      else if (ref) ref.current = null;
    };
  }, [ref]);

  const first = Math.min(lines.length - 1, Math.max(0, Math.floor(metrics.top / metrics.lineHeight) - 1));
  const end = Math.min(lines.length, first + Math.ceil(metrics.height / metrics.lineHeight) + 3);
  const visible = useMemo(() => lines.slice(first, end).map((line) => line ? highlight(line) : "\u00a0"), [lines, first, end]);
  const top = first * metrics.lineHeight - metrics.top;

  return (
    <CodeViewport dir="ltr" style={{ "--dbml-gutter": String(Math.max(3, String(lines.length).length) + 2) + "ch" } as CSSProperties}>
      <CodeMirror aria-hidden="true" hidden={composing} style={{ transform: "translate(" + -metrics.left + "px," + top + "px)" }}>
        {visible.map((line, index) => (
          <div key={first + index}>{line}</div>
        ))}
      </CodeMirror>
      <CodeGutter aria-hidden="true">
        <div style={{ transform: "translateY(" + top + "px)" }}>
          {visible.map((_, index) => <div key={first + index}>{first + index + 1}</div>)}
        </div>
      </CodeGutter>
      <CodeArea {...props} ref={connect} value={value} data-composing={composing}
        onScroll={(event) => {
          const { scrollTop: top, scrollLeft: left } = event.currentTarget;
          setMetrics((last) => top === last.top && left === last.left ? last : { ...last, top, left });
        }}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)} />
    </CodeViewport>
  );
}
