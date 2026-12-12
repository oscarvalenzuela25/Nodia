import { isMysqlDialect, type SqlDialect } from "./types";

type TokenKind = "word" | "identifier" | "string" | "number" | "symbol";

export type Token = {
  readonly kind: TokenKind;
  readonly text: string;
  readonly value: string;
  readonly offset: number;
  readonly end: number;
};

export class SqlSyntaxError extends Error {
  readonly offset: number;

  constructor(message: string, offset: number) {
    super(message);
    this.name = "SqlSyntaxError";
    this.offset = offset;
  }
}

export function sourcePosition(source: string, offset: number) {
  const preceding = source.slice(0, offset).split(/\r\n|\r|\n/);
  return { line: preceding.length, column: [...(preceding.at(-1) ?? "")].length + 1 };
}

const grave = String.fromCharCode(96);
const wordStart = /[\p{L}_\uD800-\uDFFF]/u;
const wordPart = /[\p{L}\p{N}\p{M}_$#@\uD800-\uDFFF]/u;
const mysqlEscapes: Readonly<Record<string, string>> = {
  "0": "\0", b: "\b", n: "\n", r: "\r", t: "\t", Z: "\x1a", "%": "\\%", "_": "\\_",
};

function readQuoted(source: string, offset: number, start: number, endQuote: string, escapes: boolean) {
  let value = "";
  for (let next = start + 1; next < source.length; next++) {
    const character = source[next];
    if (escapes && character === "\\") {
      const escaped = source[++next];
      if (escaped === undefined) break;
      value += mysqlEscapes[escaped] ?? escaped;
      continue;
    }
    if (character === endQuote) {
      if (source[next + 1] !== endQuote) return { value, end: next + 1 };
      next++;
    }
    value += character;
  }
  throw new SqlSyntaxError("Unterminated quoted SQL value.", offset);
}

function blockCommentEnd(source: string, start: number, nested: boolean): number {
  let depth = 1;
  for (let next = start + 2; next < source.length - 1; next++) {
    const pair = source.slice(next, next + 2);
    if (nested && pair === "/*") {
      depth++;
      next++;
    } else if (pair === "*/") {
      if (--depth === 0) return next + 2;
      next++;
    }
  }
  throw new SqlSyntaxError("Unterminated SQL comment.", start);
}

export function lexSql(source: string, dialect: SqlDialect): Token[] {
  const tokens: Token[] = [];
  const mysql = isMysqlDialect(dialect);
  const dollarMarker = /\$(?:[A-Za-z_][\w]*)?\$/y;
  const numeric = /(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][-+]?\d+)?/y;
  let offset = 0;

  function push(kind: TokenKind, end: number, value = source.slice(offset, end)) {
    if (tokens.length >= 200_000) throw new SqlSyntaxError("SQL exceeds the token limit.", offset);
    tokens.push({ kind, text: source.slice(offset, end), value, offset, end });
    offset = end;
  }

  while (offset < source.length) {
    const character = source[offset];
    const next = source[offset + 1];
    if (/\s/u.test(character)) {
      offset++;
      continue;
    }
    if (character === "-" && next === "-" || mysql && character === "#") {
      while (offset < source.length && source[offset] !== "\r" && source[offset] !== "\n") offset++;
      continue;
    }
    if (character === "/" && next === "*") {
      offset = blockCommentEnd(source, offset, dialect === "postgresql" || dialect === "transactsql");
      continue;
    }
    const prefixed = next === "'" && (
      /[NXB]/i.test(character)
      || dialect === "postgresql" && /E/i.test(character)
    );
    if (character === "'" || prefixed) {
      const start = prefixed ? offset + 1 : offset;
      const quoted = readQuoted(source, offset, start, "'", mysql || prefixed && /E/i.test(character));
      push("string", quoted.end, quoted.value);
      continue;
    }
    if (dialect === "oraclesql" && /^Q$/i.test(character) && next === "'") {
      const open = source[offset + 2];
      const close = ({ "[": "]", "{": "}", "(": ")", "<": ">" } as Record<string, string>)[open] ?? open;
      const end = close && !/\s/u.test(close) ? source.indexOf(close + "'", offset + 3) : -1;
      if (end < 0) throw new SqlSyntaxError("Unterminated Oracle quoted literal.", offset);
      push("string", end + 2, source.slice(offset + 3, end));
      continue;
    }
    if (character === '"' || (mysql || dialect === "sqlite") && character === grave
      || (dialect === "transactsql" || dialect === "sqlite") && character === "[") {
      const quoted = readQuoted(source, offset, offset, character === "[" ? "]" : character, false);
      push("identifier", quoted.end, quoted.value);
      continue;
    }
    if (dialect === "postgresql" && character === "$") {
      dollarMarker.lastIndex = offset;
      const marker = dollarMarker.exec(source)?.[0];
      if (marker) {
        const start = offset + marker.length;
        const end = source.indexOf(marker, start);
        if (end < 0) throw new SqlSyntaxError("Unterminated dollar quoted SQL literal.", offset);
        push("string", end + marker.length, source.slice(start, end));
        continue;
      }
    }
    if (wordStart.test(character) || character === "@" || character === "#" && dialect === "transactsql") {
      let end = offset + 1;
      while (end < source.length && wordPart.test(source[end])) end++;
      push("word", end);
      continue;
    }
    numeric.lastIndex = offset;
    if (numeric.test(source)) {
      push("number", numeric.lastIndex);
      continue;
    }
    push("symbol", offset + 1);
  }

  return tokens;
}

export function keyword(token: Token | undefined, value: string): boolean {
  return Boolean(token && (token.kind === "word" || token.kind === "symbol") && token.value.toUpperCase() === value);
}

export function plainIdentifier(token: Token): boolean {
  return token.kind === "word" || token.kind === "identifier";
}

export function sqlText(tokens: readonly Token[]): string {
  return tokens.map((token, index) => (index && tokens[index - 1].end < token.offset ? " " : "") + token.text).join("");
}

function standaloneBatch(source: string, token: Token, dialect: SqlDialect): boolean {
  if (!(dialect === "transactsql" && keyword(token, "GO") || dialect === "oraclesql" && keyword(token, "/"))) return false;
  const start = Math.max(source.lastIndexOf("\n", token.offset - 1), source.lastIndexOf("\r", token.offset - 1)) + 1;
  const suffix = source.slice(token.end).split(/[\r\n]/, 1)[0];
  return !source.slice(start, token.offset).trim() && (!suffix.trim() || suffix.trimStart().startsWith("--"));
}

function adjustedDepth(token: Token, depth: number): number {
  if (keyword(token, "(")) {
    if (depth >= 128) throw new SqlSyntaxError("SQL exceeds the nesting limit.", token.offset);
    return depth + 1;
  }
  if (keyword(token, ")")) {
    if (!depth) throw new SqlSyntaxError("Unexpected closing parenthesis.", token.offset);
    return depth - 1;
  }
  return depth;
}

export function splitStatements(tokens: readonly Token[], source: string, dialect: SqlDialect): Token[][] {
  const statements: Token[][] = [];
  let start = 0;
  let depth = 0;
  for (const [index, token] of tokens.entries()) {
    if (keyword(token, ";") || depth === 0 && standaloneBatch(source, token, dialect)) {
      if (depth) throw new SqlSyntaxError("Unexpected statement terminator inside parentheses.", token.offset);
      if (index > start) statements.push(tokens.slice(start, index));
      start = index + 1;
    } else {
      depth = adjustedDepth(token, depth);
    }
  }
  if (depth) throw new SqlSyntaxError("Expected a closing parenthesis.", tokens.at(-1)?.end ?? 0);
  if (start < tokens.length) statements.push(tokens.slice(start));
  return statements;
}

export function splitComma(tokens: readonly Token[]): Token[][] {
  if (!tokens.length) return [];
  const parts: Token[][] = [];
  let depth = 0;
  let start = 0;
  for (const [index, token] of tokens.entries()) {
    if (depth === 0 && keyword(token, ",")) {
      if (index === start) throw new SqlSyntaxError("Expected a SQL item before the comma.", token.offset);
      parts.push(tokens.slice(start, index));
      start = index + 1;
    } else {
      depth = adjustedDepth(token, depth);
    }
  }
  if (depth || start === tokens.length) throw new SqlSyntaxError("Expected a SQL item.", tokens.at(-1)!.end);
  parts.push(tokens.slice(start));
  return parts;
}

export class Cursor {
  readonly tokens: readonly Token[];
  private position = 0;

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens;
  }

  peek() { return this.tokens[this.position]; }
  get offset() { return this.peek()?.offset ?? this.tokens.at(-1)?.end ?? 0; }
  get complete() { return this.position === this.tokens.length; }
  rest(): readonly Token[] { return this.tokens.slice(this.position); }
  is(value: string) { return keyword(this.peek(), value); }

  take(): Token {
    const token = this.peek();
    if (!token) throw new SqlSyntaxError("Unexpected end of SQL statement.", this.offset);
    this.position++;
    return token;
  }

  accept(word: string): boolean {
    if (!this.is(word)) return false;
    this.position++;
    return true;
  }

  expect(word: string): void {
    if (!this.accept(word)) throw new SqlSyntaxError("Expected " + word + ".", this.offset);
  }

  group(): readonly Token[] {
    this.expect("(");
    const start = this.position;
    let depth = 1;
    while (!this.complete) {
      const token = this.take();
      depth = adjustedDepth(token, depth);
      if (!depth) return this.tokens.slice(start, this.position - 1);
    }
    throw new SqlSyntaxError("Expected a closing parenthesis.", this.offset);
  }
}
