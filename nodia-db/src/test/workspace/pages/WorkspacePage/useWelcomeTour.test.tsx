import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { markWelcomeTourSeen, useWelcomeTour } from "../../../../modules/workspace/pages/WorkspacePage/useWelcomeTour";

const { hasDocuments } = vi.hoisted(() => ({ hasDocuments: vi.fn<() => Promise<boolean>>() }));
vi.mock("../../../../modules/library/application/documents", () => ({ browserRepository: { hasDocuments } }));

beforeEach(() => {
  hasDocuments.mockReset().mockResolvedValue(false);
});

it("starts on eligible first entry and leaves the manual tour available on return", async () => {
  const first = renderHook(() => useWelcomeTour(true));
  await waitFor(() => expect(first.result.current.mode).toBe("automatic"));
  act(() => {
    markWelcomeTourSeen();
    first.result.current.close();
  });
  expect(first.result.current.mode).toBeNull();
  first.unmount();

  const returning = renderHook(() => useWelcomeTour(true));
  expect(returning.result.current.mode).toBe("pending");
  expect(hasDocuments).toHaveBeenCalledTimes(1);
  act(() => returning.result.current.open());
  expect(returning.result.current.mode).toBe("manual");
});

it("does not consume a first entry while a route is outside the welcome tour", async () => {
  const { result, rerender } = renderHook(({ eligible }) => useWelcomeTour(eligible), { initialProps: { eligible: false } });
  expect(hasDocuments).not.toHaveBeenCalled();
  rerender({ eligible: true });
  await waitFor(() => expect(result.current.mode).toBe("automatic"));
});

it.each(["existing", "unreadable"])("leaves an %s library on the manual entry", async (library) => {
  if (library === "existing") hasDocuments.mockResolvedValueOnce(true);
  else hasDocuments.mockRejectedValueOnce(new Error("library unavailable"));

  const { result } = renderHook(() => useWelcomeTour(true));
  expect(hasDocuments).toHaveBeenCalledTimes(1);
  await act(async () => { await hasDocuments.mock.results[0]?.value.catch(() => undefined); });
  expect(result.current.mode).toBe("pending");
  act(() => result.current.open());
  expect(result.current.mode).toBe("manual");
});

it("discards a delayed check after the visitor opens another workspace action", async () => {
  let finishCheck!: (value: boolean) => void;
  hasDocuments.mockImplementationOnce(() => new Promise((resolve) => { finishCheck = resolve; }));
  const { result } = renderHook(() => useWelcomeTour(true));
  act(() => result.current.close());
  await act(async () => finishCheck(false));
  expect(result.current.mode).toBeNull();
});
