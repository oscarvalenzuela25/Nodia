import type { VisualOptions } from "./types";

export const svgNamespace = "http://www.w3.org/2000/svg";

const paletteDefaults = {
  background: "#f8fafc", paper: "#ffffff", text: "#172033", muted: "#526076",
  primary: "#245cb7", divider: "#b8c3d3",
};

export type VisualColors = typeof paletteDefaults;

const paintValue = /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:rgb|rgba|hsl|hsla|oklch|oklab)\([\d ,.%+\-/]+\)|black|white|transparent)$/i;
const xmlSpecial = /[\p{Cc}\ud800-\udfff\ufffe\uffff]/gu;
const wide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}]/u;

export function visualColors(options: VisualOptions): VisualColors {
  const colors = { ...paletteDefaults };
  for (const key of Object.keys(colors) as Array<keyof VisualColors>) {
    const value = options[key].trim();
    if (paintValue.test(value)) colors[key] = value;
  }
  return colors;
}

function xmlText(value: string) {
  return value.replace(xmlSpecial, (character) => {
    const point = character.codePointAt(0) ?? 0;
    return point === 9 || point === 10 || point === 13 || (point >= 32 && point < 0xd800) ? character : "\ufffd";
  });
}

type Attributes = Record<string, string | number>;

export function svgElement<K extends keyof SVGElementTagNameMap>(
  parent: SVGElement, tag: K, attributes: Attributes = {}, text?: string,
): SVGElementTagNameMap[K] {
  const element = parent.ownerDocument.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  if (text !== undefined) element.textContent = xmlText(text);
  parent.append(element);
  return element;
}

function glyphWidth(character: string) {
  if (wide.test(character)) return 1;
  return /[\s.,:;()]/u.test(character) ? 0.38 : 0.67;
}

export function estimatedTextWidth(value: string, fontSize: number) {
  let width = 0;
  for (const character of value) width += glyphWidth(character);
  return width * fontSize;
}

function fitLine(value: string, units: number) {
  let prefix = "";
  let clipped = "";
  let occupied = 0;
  for (const character of value) {
    occupied += glyphWidth(character);
    if (occupied > units) return units >= 0.67 ? `${clipped.trimEnd()}…` : "";
    prefix += character;
    if (occupied + 0.67 <= units) clipped = prefix;
  }
  return prefix;
}

export function wrapText(value: string, width: number, fontSize: number, maximum: number): string[] {
  const lines: string[] = [];
  const limit = width / fontSize;
  if (limit < 1 || maximum <= 0) return lines;
  let line = "";
  let occupied = 0;
  for (const token of value.matchAll(/\r\n?|\n|[^\S\r\n]+|[^\s]+/gu)) {
    const word = token[0];
    if (word.includes("\n") || word.includes("\r")) {
      lines.push(line.trimEnd());
      line = "";
      occupied = 0;
    } else {
      const size = estimatedTextWidth(word, 1);
      if (line && occupied + size > limit) {
        lines.push(line.trimEnd());
        line = "";
        occupied = 0;
      }
      if (size > limit && word.trim()) {
        for (const character of word) {
          const advance = glyphWidth(character);
          if (occupied + advance > limit) {
            lines.push(line);
            if (lines.length === maximum) return lines;
            line = "";
            occupied = 0;
          }
          line += character;
          occupied += advance;
        }
      } else if (line || word.trim()) {
        line += word;
        occupied += size;
      }
    }
    if (lines.length === maximum) return lines;
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}

type TextPaint = {
  x: number;
  y: number;
  width: number;
  fill: string;
  size?: number;
  anchor?: "start" | "middle" | "end";
  bold?: boolean;
  halo?: string;
};

export function svgText(parent: SVGElement, value: string, style: TextPaint) {
  const { x, y, width, fill, size = 14, anchor = "start", bold, halo } = style;
  const attributes: Attributes = {
    x, y, fill, "font-size": size, "text-anchor": anchor, "dominant-baseline": "middle",
    "font-weight": bold ? 650 : 400,
  };
  if (halo) Object.assign(attributes, { stroke: halo, "stroke-width": 4, "stroke-linejoin": "round", "paint-order": "stroke" });
  return svgElement(parent, "text", attributes, fitLine(value, width / size));
}
