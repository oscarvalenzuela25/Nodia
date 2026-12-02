import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { DetailCover } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/services";
import { useProductCover } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/useProductCover";

it("retries an expired cover only after refreshing its authorized detail", async () => {
  const cover: DetailCover = {
    id: "1", url: "https://images.example/temporary", position: 1,
    mime_type: "image/webp", width: 640, height: 480, byte_size: 1234,
  };
  const refresh = vi.fn<() => Promise<boolean>>()
    .mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const { result } = renderHook(() => useProductCover(cover, refresh));
  const original = result.current.imageKey;

  act(() => result.current.onImageError());
  expect(result.current.failed).toBe(true);
  await act(async () => { await result.current.onRetry(); });
  expect(result.current.failed).toBe(true);
  expect(result.current.imageKey).toBe(original);

  await act(async () => { await result.current.onRetry(); });
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(result.current.failed).toBe(false);
  expect(result.current.imageKey).not.toBe(original);
});
