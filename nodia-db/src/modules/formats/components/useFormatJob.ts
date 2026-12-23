import { useCallback, useLayoutEffect, useRef, useState } from "react";

export function useFormatJob() {
  const job = useRef<AbortController>(null);
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => () => job.current?.abort(), []);

  async function run<T>(read: (signal: AbortSignal) => Promise<T>, complete: (value: T) => void, fail: (error: unknown) => void) {
    job.current?.abort();
    const current = new AbortController();
    job.current = current;
    setBusy(true);
    try {
      const result = await read(current.signal);
      if (!current.signal.aborted) complete(result);
    } catch (error) {
      if (!current.signal.aborted) fail(error);
    } finally {
      if (job.current === current && !current.signal.aborted) setBusy(false);
    }
  }

  const cancel = useCallback(() => {
    job.current?.abort();
    job.current = null;
    setBusy(false);
  }, []);

  return { run, cancel, busy };
}
