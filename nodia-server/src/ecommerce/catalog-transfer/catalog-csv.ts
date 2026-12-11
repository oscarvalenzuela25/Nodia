import { ecommerceError } from '../ecommerce-errors.js';

export const catalogTransferLimits = {
  maxBytes: 10 * 1024 * 1024,
  maxRows: 10_000,
  maxGroupVariants: 100,
} as const;

const maxColumns = 256;
const maxCellLength = 64 * 1024;

export function invalidCatalogCsv(): never {
  throw ecommerceError(400, 'INVALID_IMPORT_FILE', 'invalid_import_file');
}

function catalogCsvTooLarge(): never {
  throw ecommerceError(413, 'IMPORT_FILE_TOO_LARGE', 'import_file_too_large');
}

interface CsvRecord {
  line: number;
  cells: string[];
}

class CsvReader {
  private line = 1;
  private startLine = 1;
  private cells: string[] = [];
  private value = '';
  private state: 'field' | 'quoted' | 'afterQuote' = 'field';
  private touched = false;
  private skipLf = false;
  private records = 0;

  private append(character: string): void {
    if (this.value.length >= maxCellLength) catalogCsvTooLarge();
    this.value += character;
  }

  private endCell(): void {
    if (this.cells.length >= maxColumns) catalogCsvTooLarge();
    this.cells.push(this.value);
    this.value = '';
    this.state = 'field';
  }

  private endRecord(): CsvRecord | undefined {
    if (!this.touched) return undefined;
    this.endCell();
    // The first record is the header and does not consume the data row limit.
    if (++this.records > catalogTransferLimits.maxRows + 1) catalogCsvTooLarge();
    const record = { line: this.startLine, cells: this.cells };
    this.cells = [];
    this.touched = false;
    return record;
  }

  *read(text: string): Generator<CsvRecord> {
    for (let index = 0; index < text.length; index++) {
      const character = text[index];
      if (this.skipLf) {
        this.skipLf = false;
        if (character === '\n') continue;
      }

      if (character === '\n' || character === '\r') {
        this.skipLf = character === '\r';
        this.line++;
        if (this.state === 'quoted') {
          this.append('\n');
        } else {
          const record = this.endRecord();
          this.startLine = this.line;
          if (record) yield record;
        }
        continue;
      }

      this.touched = true;
      if (this.state === 'quoted') {
        if (character === '"') this.state = 'afterQuote';
        else this.append(character);
      } else if (this.state === 'afterQuote' && character === '"') {
        this.append(character);
        this.state = 'quoted';
      } else if (character === ',') {
        this.endCell();
      } else if (this.state === 'afterQuote') {
        invalidCatalogCsv();
      } else if (character === '"') {
        if (this.value.length) invalidCatalogCsv();
        this.state = 'quoted';
      } else {
        this.append(character);
      }
    }
  }

  finish(): CsvRecord | undefined {
    if (this.state === 'quoted') invalidCatalogCsv();
    return this.endRecord();
  }
}

function decode(decoder: TextDecoder, chunk?: Uint8Array): string {
  try {
    return decoder.decode(chunk, { stream: chunk !== undefined });
  } catch (error) {
    if (error instanceof TypeError) invalidCatalogCsv();
    throw error;
  }
}

export async function* readCatalogCsv(source: AsyncIterable<Uint8Array>): AsyncGenerator<CsvRecord> {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const reader = new CsvReader();
  let bytes = 0;
  for await (const chunk of source) {
    bytes += chunk.byteLength;
    if (bytes > catalogTransferLimits.maxBytes) catalogCsvTooLarge();
    yield* reader.read(decode(decoder, chunk));
  }
  yield* reader.read(decode(decoder));
  const last = reader.finish();
  if (last) yield last;
}

export const catalogCellEncoding = 'apostrophe-v1';

function needsApostrophe(value: string): boolean {
  return /^[=+\-@\t\r\n']/.test(value) || /^\s+[=+\-@]/.test(value);
}

export function decodeCatalogCell(raw: string): string {
  return raw.startsWith("'") && needsApostrophe(raw.slice(1)) ? raw.slice(1) : raw;
}

export function serializeCatalogCell(value: string | boolean | number | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const text = needsApostrophe(raw) ? "'" + raw : raw;
  return /[,"\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}
