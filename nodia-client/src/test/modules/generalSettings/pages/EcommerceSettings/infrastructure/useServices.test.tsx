import type { PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { sileo } from "sileo";
import { afterEach, expect, it, vi } from "vitest";
import { saveReferenceScenario } from "../../../../../../modules/generalSettings/pages/EcommerceSettings/infrastructure/services";
import { useSaveReferenceScenario } from "../../../../../../modules/generalSettings/pages/EcommerceSettings/infrastructure/useServices";
import useAuthStore from "../../../../../../store/authStore";

vi.mock("../../../../../../modules/generalSettings/pages/EcommerceSettings/infrastructure/services", () => ({
  saveReferenceScenario: vi.fn(),
}));
vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => { useAuthStore.getState().logout(); });

it("keeps the same scenario intention for a retry after an uncertain response", async () => {
  const actor = "reference-owner";
  useAuthStore.getState().login({
    user: { id: actor, name: "Owner fixture" }, token: "session-fixture", expiresAt: Date.now() + 60_000,
  });
  const scope = { actorId: actor, sessionVersion: useAuthStore.getState().sessionVersion };
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  const persist = vi.mocked(saveReferenceScenario);
  persist.mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValueOnce({ kind: "payment_error", version: "2" });
  const { result } = renderHook(() => useSaveReferenceScenario(scope), { wrapper: Wrapper });
  const completed = vi.fn();

  act(() => result.current.save("payment_error", "1", completed));
  await waitFor(() => expect(sileo.error).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(result.current.saving).toBe(false));
  expect(completed).not.toHaveBeenCalled();
  act(() => result.current.save("payment_error", "1", completed));

  await waitFor(() => expect(completed).toHaveBeenCalledOnce());
  expect(persist.mock.calls[0][0]).toEqual(persist.mock.calls[1][0]);
  expect(persist.mock.calls[1][0]).toMatchObject({ kind: "payment_error", expectedVersion: "1" });
});
