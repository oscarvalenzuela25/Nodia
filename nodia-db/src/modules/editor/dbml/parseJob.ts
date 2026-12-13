import { dbmlStart, maxDbmlBytes, type DbmlParseResult } from "./types";

const workerError: DbmlParseResult = { ok: false, problems: [{ ...dbmlStart, code: "worker" }] };

export function startDbmlParse(source: string) {
  let worker: Worker | undefined;
  let timeout: number | undefined;
  let settle: (value: DbmlParseResult | undefined) => void = () => undefined;

  function finish(result: DbmlParseResult | undefined) {
    if (timeout !== undefined) window.clearTimeout(timeout);
    worker?.terminate();
    settle(result);
  }

  const result = new Promise<DbmlParseResult | undefined>((resolve) => {
    settle = resolve;
    if (source.length > maxDbmlBytes) {
      resolve({ ok: false, problems: [{ ...dbmlStart, code: "limit" }] });
      return;
    }
    try {
      worker = new Worker(new URL("./parse.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<DbmlParseResult>) => finish(event.data);
      worker.onerror = () => finish(workerError);
      worker.onmessageerror = () => finish(workerError);
      timeout = window.setTimeout(() => finish(workerError), 12_000);
      worker.postMessage(source);
    } catch {
      finish(workerError);
    }
  });

  return { result, cancel: () => finish(undefined) };
}
