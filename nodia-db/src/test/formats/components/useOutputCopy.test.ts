import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useOutputCopy } from "../../../modules/formats/components/useOutputCopy";

function deferredWrite() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("format output copy", () => {
  it("allows one clipboard write at a time and reports a failed write for the current output", async () => {
    const { result } = renderHook(useOutputCopy);
    const write = deferredWrite();
    const start = vi.fn(() => write.promise);
    const complete = vi.fn();
    const fail = vi.fn();
    act(() => {
      void result.current.copy(start, complete, fail);
      void result.current.copy(start, complete, fail);
    });
    expect(result.current.pending).toBe(true);
    expect(start).toHaveBeenCalledTimes(1);
    await act(async () => { write.reject(new Error("Clipboard denied")); });
    expect(fail).toHaveBeenCalledTimes(1);
    expect(complete).not.toHaveBeenCalled();
    expect(result.current.pending).toBe(false);
  });

  it("ignores a delayed PNG fallback after changing the output without interrupting its replacement", async () => {
    const { result } = renderHook(useOutputCopy);
    const previous = deferredWrite();
    const next = deferredWrite();
    const complete = vi.fn();
    const fail = vi.fn();
    act(() => {
      void result.current.copy(() => previous.promise, complete, fail);
      result.current.reset();
      void result.current.copy(() => next.promise, complete, fail);
    });
    await act(async () => { previous.reject(new Error("Clipboard denied")); });
    expect(fail).not.toHaveBeenCalled();
    expect(result.current.pending).toBe(true);
    await act(async () => { next.resolve(); });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result.current.pending).toBe(false);
  });

  it("ignores clipboard feedback after the dialog unmounts", async () => {
    const { result, unmount } = renderHook(useOutputCopy);
    const write = deferredWrite();
    const complete = vi.fn();
    const fail = vi.fn();
    act(() => { void result.current.copy(() => write.promise, complete, fail); });
    unmount();
    await act(async () => { write.resolve(); });
    expect(complete).not.toHaveBeenCalled();
    expect(fail).not.toHaveBeenCalled();
  });
});
