import { defaultScheduler, notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListChecklist from "../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/ListChecklist";
import * as transport from "../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/infrastructure/services";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/infrastructure/services", async importOriginal => ({
  ...await importOriginal<typeof transport>(),
  readList: vi.fn(),
  updateListCheck: vi.fn(),
}));
vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

const initial: transport.ShoppingListDetail = {
  id: "1d0acdf0-ad2b-4e3d-a04b-c4896fbd9d50", version: 1, is_active: true, name: "Compras", item_count: 1,
  items: [{
    id: "d71bb278-b837-4419-beaf-6bfba8d06b6f", product_id: "20", available: true,
    name: "Arroz", position: 0, checked: false, check_version: 1, quantity: "1",
  }],
};

describe("shopping checklist focus recovery", () => {
  let queryClient: QueryClient;
  let unmount: (() => void) | undefined;

  beforeEach(() => {
    vi.resetAllMocks();
    queryClient = new QueryClient();
    useAuthStore.getState().login({ token: "synthetic-test-token", expiresAt: Date.now() + 60_000, user: { id: "actor", name: "Actor" } });
  });

  afterEach(async () => {
    unmount?.();
    await queryClient.cancelQueries();
    queryClient.clear();
  });

  const openChecklist = () => {
    const close = vi.fn();
    const scope = {
      businessId: "22e62222-2dfa-4403-8092-36d899571f1d",
      actorId: "actor",
      sessionVersion: useAuthStore.getState().sessionVersion,
    };
    ({ unmount } = render(<QueryClientProvider client={queryClient}>
      <ListChecklist scope={scope} selected={initial} onClose={close} />
    </QueryClientProvider>));
    return close;
  };

  it("reconciles a failed check and returns keyboard focus after explicit retry", async () => {
    vi.mocked(transport.readList).mockResolvedValue(initial);
    vi.mocked(transport.updateListCheck).mockRejectedValueOnce(new Error("Response lost")).mockResolvedValueOnce({
      id: initial.items[0].id, checked: true, check_version: 2,
    });
    const close = openChecklist();
    const user = userEvent.setup();
    const checkbox = await screen.findByRole("checkbox", { name: "Arroz" });
    expect(screen.getByRole("dialog", { name: "Compras" })).toContainElement(checkbox);
    expect(checkbox).toHaveAccessibleDescription("Cantidad 1");
    const progress = screen.getByRole("progressbar", { name: "Progreso de la lista de compra" });
    expect(progress).toHaveAttribute("aria-valuenow", "0");
    await user.click(screen.getByText("× 1"));
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(checkbox).not.toBeChecked();
    expect(transport.readList).toHaveBeenCalledTimes(2);
    expect(transport.updateListCheck).toHaveBeenCalledOnce();

    await user.click(retry);
    await waitFor(() => {
      expect(checkbox).toBeChecked();
      expect(checkbox).toHaveFocus();
      expect(progress).toHaveAttribute("aria-valuenow", "100");
    });
    await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledOnce();
  });

  it("uses a single read retry after a mark conflict and waits for another explicit write", async () => {
    const current = { ...initial, items: [{ ...initial.items[0], check_version: 2 }] };
    const conflict = Object.assign(new Error("Conflicting revision"), { isAxiosError: true, response: { status: 409 } });
    vi.mocked(transport.readList)
      .mockResolvedValueOnce(initial)
      .mockRejectedValueOnce(new Error("Read unavailable"))
      .mockResolvedValue(current);
    vi.mocked(transport.updateListCheck)
      .mockRejectedValueOnce(conflict)
      .mockResolvedValue({ id: initial.items[0].id, checked: true, check_version: 3 });
    openChecklist();
    const user = userEvent.setup();
    const checkbox = await screen.findByRole("checkbox", { name: "Arroz" });
    checkbox.focus();

    const notifications: Array<() => void> = [];
    notifyManager.setScheduler(callback => notifications.push(callback));
    try {
      await user.keyboard(" ");
      const rowRetry = await screen.findByRole("button", { name: "Reintentar" });
      expect(rowRetry.closest("[data-checklist-read-error]")).toBeNull();
      await act(async () => {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      });
    } finally {
      notifyManager.setScheduler(defaultScheduler);
      await act(async () => notifications.splice(0).forEach(callback => callback()));
    }

    const retryRead = await screen.findByRole("button", { name: "Reintentar" });
    expect(retryRead.closest("[data-checklist-read-error]")).not.toBeNull();
    await waitFor(() => expect(retryRead).toHaveFocus());
    expect(checkbox).toBeDisabled();
    expect(checkbox).not.toBeChecked();
    expect(transport.readList).toHaveBeenCalledTimes(2);
    expect(transport.updateListCheck).toHaveBeenCalledOnce();

    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(checkbox).toBeEnabled();
      expect(checkbox).toHaveFocus();
    });
    expect(transport.readList).toHaveBeenCalledTimes(3);
    expect(transport.updateListCheck).toHaveBeenCalledOnce();

    await user.keyboard(" ");
    await waitFor(() => expect(checkbox).toBeChecked());
    expect(transport.updateListCheck).toHaveBeenLastCalledWith(
      expect.any(String), initial.id, initial.items[0].id, { checked: true, check_version: 2 },
    );
    expect(transport.readList).toHaveBeenCalledTimes(3);
  });

  it("still requires a new read when a second row fails after the first row was reconciled", async () => {
    const second = {
      ...initial.items[0], id: "da1bb278-b837-4419-beaf-6bfba8d06b6f", product_id: "21", name: "Harina", position: 1,
    };
    const twoRows = { ...initial, item_count: 2, items: [...initial.items, second] };
    let rejectLateMark!: (error: Error) => void;
    const lateMark = new Promise<transport.ShoppingListMark>((_, reject) => { rejectLateMark = reject; });
    vi.mocked(transport.readList)
      .mockResolvedValueOnce(twoRows)
      .mockResolvedValueOnce({ ...twoRows, items: [{ ...initial.items[0], checked: true, check_version: 2 }, second] })
      .mockRejectedValueOnce(new Error("Second row could not be read"));
    vi.mocked(transport.updateListCheck)
      .mockReturnValueOnce(lateMark)
      .mockRejectedValueOnce(new Error("First response lost"));
    openChecklist();
    const user = userEvent.setup();
    const secondBox = await screen.findByRole("checkbox", { name: "Harina" });

    await user.click(secondBox);
    const firstBox = screen.getByRole("checkbox", { name: "Arroz" });
    await user.click(firstBox);
    await waitFor(() => expect(firstBox).toBeChecked());
    rejectLateMark(new Error("Second response lost"));
    await screen.findByRole("button", { name: "Reintentar" });

    expect(firstBox).toBeChecked();
    expect(secondBox).toBeDisabled();
    expect(secondBox).not.toBeChecked();
    expect(transport.updateListCheck).toHaveBeenCalledTimes(2);
    expect(transport.readList).toHaveBeenCalledTimes(3);
  });
});
