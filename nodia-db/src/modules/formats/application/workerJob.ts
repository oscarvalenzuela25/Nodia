export function workerJob<Request, Result>(
  createWorker: () => Worker,
  request: Request,
  signal: AbortSignal,
  timeoutMs = 12_000,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }

    let worker: Worker | undefined;
    let timeout: number | undefined;
    function close() {
      signal.removeEventListener("abort", abort);
      if (timeout !== undefined) window.clearTimeout(timeout);
      worker?.terminate();
    }
    function fail(reason: unknown) {
      close();
      reject(reason);
    }
    function abort() {
      fail(signal.reason);
    }

    try {
      worker = createWorker();
      signal.addEventListener("abort", abort, { once: true });
      worker.onmessage = (event: MessageEvent<Result>) => {
        close();
        resolve(event.data);
      };
      worker.onerror = worker.onmessageerror = () => fail(new Error("Format worker failed"));
      timeout = window.setTimeout(() => fail(new Error("Format worker timed out")), timeoutMs);
      worker.postMessage(request);
    } catch (error) {
      fail(error);
    }
  });
}
