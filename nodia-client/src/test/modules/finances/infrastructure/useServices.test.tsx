import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { ZodError } from "zod";
import type { ReactNode } from "react";
import { useState } from "react";
import { FinanceOwnerContext } from "../../../../modules/finances/infrastructure/FinanceOwnerContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sileo } from "sileo";
import useAuthStore from "../../../../store/authStore";
import {
  financeKeys,
  isFinanceWriteUncertain,
  useFinanceList,
  useFinanceMutation,
  useFinanceOptions,
  useFinanceDelete,
  useFinanceOverview,
} from "../../../../modules/finances/infrastructure/useServices";
import * as services from "../../../../modules/finances/infrastructure/services";
import type {
  FinanceCategory,
  FinanceActive,
  FinanceOverviewData,
  FinancePage,
} from "../../../../modules/finances/types";

vi.mock("../../../../modules/finances/infrastructure/services", () => ({
  getFinanceList: vi.fn(),
  getFinanceRecord: vi.fn(),
  getFinanceOverview: vi.fn(),
  getFinanceSummary: vi.fn(),
  saveFinanceRecord: vi.fn(),
  deleteFinanceRecord: vi.fn(),
}));
vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));
const record: FinanceCategory = {
  id: "1",
  user_id: "42",
  name: "Food",
  key: "food",
  is_active: true,
  created_at: "2026-10-04T03:00:00.000Z",
  updated_at: "2026-10-04T03:00:00.000Z",
};
const page: FinancePage<FinanceCategory> = {
  data: [record],
  meta: { page: 1, limit: 10, total_items: 1, total_pages: 1 },
};
const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}
const signIn = (id = "42") =>
  useAuthStore.getState().login({
    token: "fixture",
    expiresAt: Date.now() + 900000,
    user: { id, name: "Fixture" },
  });
beforeEach(() => {
  vi.clearAllMocks();
  signIn();
  vi.mocked(services.getFinanceList).mockResolvedValue(page);
  vi.mocked(services.saveFinanceRecord).mockResolvedValue(record);
});
afterEach(async () => {
  cleanup();
  for (const client of clients.splice(0)) {
    await client.cancelQueries();
    client.clear();
  }
  useAuthStore.getState().logout();
});

describe("finance queries", () => {
  it("keeps the previous aggregate out of the view while a different filter loads", async () => {
    const { wrapper } = setup();
    const data: FinanceOverviewData = {
      scope: {
        active: "active",
        movement_filters: { q: {}, category_ids: [], category_group_ids: [], obligation_id: null },
        obligation_balances: { active: "active", repayments: "all_confirmed_history", includes_inactive_repayments: true, ignores_movement_filters: true },
      },
      totals: { income_amount: "10000", expense_amount: "3000", net_amount: "7000", movement_count: 2, pending_count: 0, cancelled_count: 0 },
      counts: { categories: 1, category_groups: 0, loans: 0, debts: 0 },
      obligations: { loan_remaining_amount: "0", debt_remaining_amount: "0" },
    };
    vi.mocked(services.getFinanceOverview).mockResolvedValueOnce(data).mockImplementationOnce(
      () => new Promise(() => undefined),
    );
    const hook = renderHook(({ active }: { active: FinanceActive }) => useFinanceOverview({ active }), {
      wrapper,
      initialProps: { active: "active" },
    });
    await waitFor(() => expect(hook.result.current.data?.totals.net_amount).toBe("7000"));
    hook.rerender({ active: "inactive" });
    expect(hook.result.current.data).toBeUndefined();
    expect(hook.result.current.isLoading).toBe(true);
  });

  it("never carries cached data across recipient changes and sends the new explicit scope", async () => {
    const { wrapper: Base } = setup();
    let changeOwner!: (id: string) => void;
    const Wrapper = ({ children }: { children: ReactNode }) => {
      const [ownerId, setOwnerId] = useState("20");
      changeOwner = setOwnerId;
      return (
        <Base>
          <FinanceOwnerContext value={{ ownerId }}>
            {children}
          </FinanceOwnerContext>
        </Base>
      );
    };
    vi.mocked(services.getFinanceList).mockResolvedValueOnce({
      ...page,
      data: [{ ...record, user_id: "20" }],
    });
    const hook = renderHook(() => useFinanceList("categories", { page: 1 }), {
      wrapper:Wrapper,
    });
    await waitFor(() =>
      expect(hook.result.current.data?.data[0].user_id).toBe("20"),
    );
    vi.mocked(services.getFinanceList).mockImplementation(
      () => new Promise(() => undefined),
    );
    act(() => changeOwner("30"));
    expect(hook.result.current.data).toBeUndefined();
    expect(hook.result.current.isPlaceholderData).toBe(false);
    expect(services.getFinanceList).toHaveBeenLastCalledWith(
      "categories",
      { page: 1, owner_id: "30" },
      expect.any(AbortSignal),
    );
  });
  it("binds mutations to the selected recipient without replacing the authenticated actor", async () => {
    const { wrapper: Base } = setup();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Base>
        <FinanceOwnerContext value={{ ownerId: "20" }}>
          {children}
        </FinanceOwnerContext>
      </Base>
    );
    vi.mocked(services.saveFinanceRecord).mockResolvedValue({
      ...record,
      user_id: "20",
    });
    const hook = renderHook(() => useFinanceMutation("categories"), {
      wrapper,
    });
    await act(async () => {
      await hook.result.current.mutateAsync({
        data: { name: "Category", key: "category", is_active: true },
      });
    });
    expect(services.saveFinanceRecord).toHaveBeenCalledWith(
      "categories",
      expect.objectContaining({
        data: { name: "Category", key: "category", is_active: true },
      }),
      "20",
    );
    expect(useAuthStore.getState().user?.id).toBe("42");
  });
  it("disables reads without an authenticated principal", () => {
    useAuthStore.getState().logout();
    const { wrapper } = setup();
    renderHook(() => useFinanceList("categories", {}), { wrapper });
    expect(services.getFinanceList).not.toHaveBeenCalled();
  });
  it("preserves same-user data while changing page but never carries it across users", async () => {
    const { wrapper } = setup();
    const hook = renderHook(
      ({ currentPage }) => useFinanceList("categories", { page: currentPage }),
      { wrapper, initialProps: { currentPage: 1 } },
    );
    await waitFor(() =>
      expect(hook.result.current.data?.data[0]?.name).toBe("Food"),
    );
    vi.mocked(services.getFinanceList).mockImplementation(
      () => new Promise(() => undefined),
    );
    hook.rerender({ currentPage: 2 });
    expect(hook.result.current.data?.data[0]?.name).toBe("Food");
    expect(hook.result.current.isPlaceholderData).toBe(true);
    act(() => signIn("84"));
    expect(hook.result.current.data).toBeUndefined();
    expect(hook.result.current.isPlaceholderData).toBe(false);
  });
  it("loads remote options with bounded pages, server search and the chosen visibility", async () => {
    vi.mocked(services.getFinanceList)
      .mockResolvedValueOnce({
        ...page,
        meta: { page: 1, limit: 20, total_items: 21, total_pages: 2 },
      })
      .mockResolvedValueOnce({
        ...page,
        meta: { page: 2, limit: 20, total_items: 21, total_pages: 2 },
      });
    const { wrapper } = setup();
    const hook = renderHook(
      () => useFinanceOptions("categories", "  Food  ", true, "all"),
      { wrapper },
    );
    await waitFor(() => expect(hook.result.current.hasNextPage).toBe(true));
    await act(() => hook.result.current.fetchNextPage());
    expect(services.getFinanceList).toHaveBeenNthCalledWith(
      2,
      "categories",
      { page: 2, limit: 20, active: "all", q: { name_cont: "Food" } },
      expect.any(AbortSignal),
    );
    await waitFor(() => expect(hook.result.current.hasNextPage).toBe(false));
  });
});

describe("finance mutations", () => {
  it("invalidates only the current user after one confirmed write and emits a success toast", async () => {
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const hook = renderHook(() => useFinanceMutation("categories"), {
      wrapper,
    });
    await act(() =>
      hook.result.current.mutateAsync({ data: { name: "Food", key: "food" } }),
    );
    expect(services.saveFinanceRecord).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: financeKeys.scope("42"),
    });
    expect(sileo.success).toHaveBeenCalledOnce();
  });
  it("does not retry an uncertain write and requires a successful read before resetting uncertainty", async () => {
    vi.mocked(services.saveFinanceRecord).mockRejectedValue(
      new AxiosError("Disconnected", "ERR_NETWORK"),
    );
    const { client, wrapper } = setup();
    const invalidate = vi
      .spyOn(client, "invalidateQueries")
      .mockRejectedValueOnce(new Error("Read failed"))
      .mockResolvedValueOnce();
    const hook = renderHook(() => useFinanceMutation("categories"), {
      wrapper,
    });
    await act(async () => {
      await expect(
        hook.result.current.mutateAsync({
          data: { name: "Food", key: "food" },
        }),
      ).rejects.toThrow();
    });
    await waitFor(() => expect(hook.result.current.isUncertain).toBe(true));
    expect(services.saveFinanceRecord).toHaveBeenCalledOnce();
    await act(async () => {
      await expect(hook.result.current.reviewResult()).rejects.toThrow(
        "Read failed",
      );
    });
    expect(hook.result.current.isUncertain).toBe(true);
    await act(() => hook.result.current.reviewResult());
    await waitFor(() => expect(hook.result.current.isUncertain).toBe(false));
    expect(invalidate).toHaveBeenLastCalledWith(
      { queryKey: financeKeys.scope("42") },
      { throwOnError: true },
    );
    expect(services.saveFinanceRecord).toHaveBeenCalledOnce();
  });
  it("does not notify or invalidate the new user when an earlier session write completes", async () => {
    let finish!: (record: FinanceCategory) => void;
    vi.mocked(services.saveFinanceRecord).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const hook = renderHook(() => useFinanceMutation("categories"), {
      wrapper,
    });
    let pending!: Promise<FinanceCategory>;
    act(() => {
      pending = hook.result.current.mutateAsync({
        data: { name: "Food", key: "food" },
      });
    });
    await waitFor(() => expect(finish).toBeDefined());
    act(() => signIn("84"));
    await act(async () => {
      finish(record);
      await pending;
    });
    expect(invalidate).not.toHaveBeenCalled();
    expect(sileo.success).not.toHaveBeenCalled();
  });
  it("classifies transport and response validation failures separately from server rejections", () => {
    expect(
      isFinanceWriteUncertain(new AxiosError("Network", "ERR_NETWORK")),
    ).toBe(true);
    expect(isFinanceWriteUncertain(new ZodError([]))).toBe(true);
    expect(
      isFinanceWriteUncertain(new AxiosError("Cancelled", "ERR_CANCELED")),
    ).toBe(false);
    const rejected = new AxiosError("Conflict", "ERR_BAD_RESPONSE");
    rejected.response = {
      data: { message: "finance:overpayment" },
      status: 409,
      statusText: "Conflict",
      headers: {},
      config: { headers: {} as never },
    };
    expect(isFinanceWriteUncertain(rejected)).toBe(false);
  });
});

describe("finance deletion and recovery", () => {
  it("shows the rejected deletion at the dialog's requested notification position", async () => {
    const { wrapper } = setup();
    const error = new AxiosError("Conflict", "ERR_BAD_RESPONSE");
    error.response = {
      data: { message: "finance:obligation_has_payments" },
      status: 409,
      statusText: "Conflict",
      headers: {},
      config: { headers: {} as never },
    };
    vi.mocked(services.deleteFinanceRecord).mockRejectedValueOnce(error);
    const hook = renderHook(() => useFinanceDelete("obligations", undefined, "top-center"), { wrapper });

    await act(async () => {
      await expect(hook.result.current.mutateAsync("1")).rejects.toBe(error);
    });

    expect(sileo.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      position: "top-center",
      description: expect.stringContaining("pagos"),
    }));
  });

  it("deletes once with exact identity and invalidates only the actor’s finance scope", async () => {
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const hook = renderHook(() => useFinanceDelete("movements"), { wrapper });
    await act(() => hook.result.current.mutateAsync("9007199254740993"));
    expect(services.deleteFinanceRecord).toHaveBeenCalledWith(
      "movements",
      "9007199254740993",
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: financeKeys.scope("42"),
    });
    expect(sileo.success).toHaveBeenCalledOnce();
  });
  it.each([true, false])(
    "reviews an uncertain deletion without replaying it; absent=%s",
    async (absent) => {
      vi.mocked(services.deleteFinanceRecord).mockRejectedValueOnce(
        new AxiosError("lost", "ERR_NETWORK"),
      );
      const { wrapper } = setup();
      const hook = renderHook(() => useFinanceDelete("categories"), {
        wrapper,
      });
      await act(async () => {
        await expect(hook.result.current.mutateAsync("1")).rejects.toThrow();
      });
      await waitFor(() => expect(hook.result.current.isUncertain).toBe(true));
      vi.mocked(services.getFinanceRecord).mockRejectedValueOnce(
        new AxiosError("read unavailable", "ERR_NETWORK"),
      );
      await act(async () => {
        await expect(hook.result.current.reviewResult("1")).rejects.toThrow();
      });
      expect(hook.result.current.isUncertain).toBe(true);
      if (absent) {
        const gone = new AxiosError("missing", "ERR_BAD_RESPONSE");
        gone.response = {
          status: 404,
          data: {},
          statusText: "Not found",
          headers: {},
          config: { headers: {} as never },
        };
        vi.mocked(services.getFinanceRecord).mockRejectedValueOnce(gone);
      } else vi.mocked(services.getFinanceRecord).mockResolvedValueOnce(record);
      await act(async () => {
        expect(await hook.result.current.reviewResult("1")).toBe(absent);
      });
      await waitFor(() => expect(hook.result.current.isUncertain).toBe(false));
      expect(services.deleteFinanceRecord).toHaveBeenCalledOnce();
      expect(sileo.success).toHaveBeenCalledTimes(absent ? 1 : 0);
    },
  );
  it("does not delete without an authenticated principal", async () => {
    useAuthStore.getState().logout();
    const { wrapper } = setup();
    const hook = renderHook(() => useFinanceDelete("categories"), { wrapper });
    await act(async () => {
      await expect(hook.result.current.mutateAsync("1")).rejects.toThrow(
        "finance:session_changed",
      );
    });
    expect(services.deleteFinanceRecord).not.toHaveBeenCalled();
    expect(sileo.success).not.toHaveBeenCalled();
  });
  it("does not notify or invalidate a later principal after an earlier deletion completes", async () => {
    let finish!: () => void;
    vi.mocked(services.deleteFinanceRecord).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const hook = renderHook(() => useFinanceDelete("categories"), { wrapper });
    let pending!: Promise<void>;
    act(() => {
      pending = hook.result.current.mutateAsync("1");
    });
    await waitFor(() => expect(finish).toBeDefined());
    act(() => signIn("84"));
    await act(async () => {
      finish();
      await expect(pending).rejects.toThrow("finance:session_changed");
    });
    expect(invalidate).not.toHaveBeenCalled();
    expect(sileo.success).not.toHaveBeenCalled();
  });
});
