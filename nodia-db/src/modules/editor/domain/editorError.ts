export type EditorErrorCode =
  | "invalid-name" | "duplicate-name" | "duplicate-id" | "missing-entity"
  | "invalid-position" | "invalid-size" | "invalid-type" | "invalid-reference"
  | "duplicate-relationship" | "incompatible-fields" | "unsupported-action"
  | "unsupported-feature" | "in-use" | "invalid-value";

export class EditorCommandError extends Error {
  readonly code: EditorErrorCode;

  constructor(code: EditorErrorCode, detail?: string) {
    super(detail ?? code);
    this.name = "EditorCommandError";
    this.code = code;
  }
}

export function editorError(code: EditorErrorCode, detail?: string): never {
  throw new EditorCommandError(code, detail);
}
