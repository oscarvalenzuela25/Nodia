import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import useAuthStore from "../../../../../../../store/authStore";
import { useEcommerceWrite } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/hooks/useEcommerceWrite";
import * as transport from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/services";
import type { EcommerceCommand } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/types";

vi.mock(import("../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/services"), async original => ({
  ...await original(),
  sendEcommerceCommand: vi.fn(),
  readEcommerceReceipt: vi.fn(),
}));
vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

const command: EcommerceCommand<{ version: string }> = {
  method: "PUT",
  operation: "save_draft",
  path: "/ecommerce/stores/test/content/draft",
  storeId: "test-store",
  body: { expectedVersion: "1", sections: {} },
  parse: () => ({ version: "2" }),
};

function renderWrite() {
  const client = new QueryClient();
  const scope = {
    actorId: "test-actor",
    businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
    sessionVersion: useAuthStore.getState().sessionVersion,
  };
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return {
    ...renderHook(() => useEcommerceWrite<{ version: string }>(scope, "business:ecommerce.draft_saved"), { wrapper: Wrapper }),
    scope,
  };
}

describe("Ecommerce write reconciliation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuthStore.getState().login({
      token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: "test-actor", name: "QA" },
    });
  });

  it("reads a committed command's receipt without sending it again", async () => {
    vi.mocked(transport.sendEcommerceCommand).mockRejectedValueOnce(new Error("Connection interrupted"));
    vi.mocked(transport.readEcommerceReceipt).mockResolvedValueOnce({ version: "2" });
    const { result, scope } = renderWrite();

    await act(async () => { await result.current.save(command); });
    await waitFor(() => expect(result.current.uncertain).toBe(true));
    await act(async () => { expect(await result.current.retry()).toEqual({ version: "2" }); });

    const requestKey = vi.mocked(transport.sendEcommerceCommand).mock.calls[0][2];
    expect(transport.readEcommerceReceipt).toHaveBeenCalledExactlyOnceWith(scope, command, requestKey);
    expect(transport.sendEcommerceCommand).toHaveBeenCalledOnce();
  });

  it("reuses the original key and body after a missing receipt", async () => {
    vi.mocked(transport.sendEcommerceCommand)
      .mockRejectedValueOnce(new Error("Response lost"))
      .mockResolvedValueOnce({ version: "2" });
    vi.mocked(transport.readEcommerceReceipt).mockResolvedValueOnce(null);
    const { result, scope } = renderWrite();

    await act(async () => { await result.current.save(command); });
    await waitFor(() => expect(result.current.uncertain).toBe(true));
    await act(async () => {
      expect(await result.current.save({ ...command, body: { expectedVersion: "2" } })).toBeUndefined();
      expect(await result.current.retry()).toEqual({ version: "2" });
    });

    const requestKey = vi.mocked(transport.sendEcommerceCommand).mock.calls[0][2];
    expect(transport.readEcommerceReceipt).toHaveBeenCalledExactlyOnceWith(scope, command, requestKey);
    expect(transport.sendEcommerceCommand).toHaveBeenCalledTimes(2);
    expect(transport.sendEcommerceCommand).toHaveBeenLastCalledWith(scope, command, requestKey);
  });

  it("does not resend an unresolved command after navigating away during receipt lookup", async () => {
    vi.mocked(transport.sendEcommerceCommand).mockRejectedValueOnce(new Error("Response lost"));
    let deliverReceipt!: (value: null) => void;
    vi.mocked(transport.readEcommerceReceipt).mockImplementationOnce(() => new Promise(resolve => { deliverReceipt = resolve; }));
    const { result, unmount } = renderWrite();

    await act(async () => { await result.current.save(command); });
    await waitFor(() => expect(result.current.uncertain).toBe(true));
    let recovering: Promise<{ version: string } | undefined> | undefined;
    act(() => { recovering = result.current.retry(); });
    await waitFor(() => expect(transport.readEcommerceReceipt).toHaveBeenCalledOnce());

    unmount();
    deliverReceipt(null);
    expect(await recovering).toBeUndefined();
    expect(transport.sendEcommerceCommand).toHaveBeenCalledOnce();
  });

});
