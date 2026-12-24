import { useCallback, useLayoutEffect, useRef, useState } from "react";

export function useOutputCopy() {
  const activeCopy = useRef<symbol>(null);
  const [pending, setPending] = useState(false);

  useLayoutEffect(() => () => { activeCopy.current = null; }, []);

  const reset = useCallback(() => {
    activeCopy.current = null;
    setPending(false);
  }, []);

  async function copy(write: () => Promise<void>, complete: () => void, fail: () => void) {
    if (activeCopy.current) return;
    const attempt = Symbol();
    activeCopy.current = attempt;
    setPending(true);
    try {
      await write();
      if (activeCopy.current === attempt) complete();
    } catch {
      if (activeCopy.current === attempt) fail();
    } finally {
      if (activeCopy.current === attempt) reset();
    }
  }

  return { copy, pending, reset };
}
