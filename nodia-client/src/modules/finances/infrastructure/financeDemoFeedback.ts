import { demoStorageErrorKey } from "../../../demo/demoQuerySync";
import { DemoStorageError } from "../../../demo/demoStorage";

export function financeLocalErrorKey(error: unknown): string | undefined {
  if (!(error instanceof DemoStorageError)) return undefined;
  if ("key" in error && typeof error.key === "string") return error.key;
  return demoStorageErrorKey(error);
}
