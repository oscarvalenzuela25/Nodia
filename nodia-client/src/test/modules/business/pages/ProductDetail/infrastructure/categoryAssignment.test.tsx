import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import type { PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../config/api";
import useAuthStore from "../../../../../../store/authStore";
import i18n from "../../../../../../translate";
import CategoryAssignmentEditor from "../../../../../../modules/business/pages/ProductDetail/CategoryAssignmentEditor/CategoryAssignmentEditor";
import { useCategoryAssignment } from "../../../../../../modules/business/pages/ProductDetail/CategoryAssignmentEditor/infrastructure/useServices";

vi.mock("../../../../../../config/api", () => ({ mainInstance: { get: vi.fn(), put: vi.fn() } }));
vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

const scope = {
  actorId: "1",
  sessionVersion: 9,
  businessId: "9601aa95-dd70-4af3-a5cf-50dd553a4ae9",
  productId: "123",
};
const storeId = "e8bcbe17-0379-4ea2-beb1-6b4d0d62ca09";
const option = { id: "a7bcbe17-0379-4ea2-beb1-6b4d0d62ca09", name: "Despensa", slug: "despensa", isActive: true };
const input = { storeId, expectedVersion: "0", categoryIds: [option.id] };
const productPage = {
  businessId: scope.businessId,
  productId: scope.productId,
  storeId,
  version: "0",
  selected: [],
  items: [option],
  nextCursor: null,
};
const saveResponse = {
  ...productPage,
  version: "1",
  selected: [option],
};
const before = useAuthStore.getState();
const httpError = (status: number) => Object.assign(new AxiosError("Synthetic failure"), { response: { status } });
const put = vi.mocked(mainInstance.put);
const get = vi.mocked(mainInstance.get);

function renderAssignment() {
  const client = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useCategoryAssignment(scope, ""), { wrapper });
}

beforeEach(() => {
  vi.resetAllMocks();
  useAuthStore.setState({
    user: { id: scope.actorId, name: "Fixture" },
    token: "synthetic",
    expiresAt: Date.now() + 60_000,
    sessionStatus: "authenticated",
    sessionVersion: scope.sessionVersion,
  });
  get.mockResolvedValueOnce({ data: productPage });
});
afterEach(() => useAuthStore.setState(before));

describe("category assignment recovery", () => {
  it("keeps an unconfirmed intent through a failed lookup and recovers it with the receipt", async () => {
    put.mockRejectedValueOnce(new AxiosError("Lost response"));
    const { result } = renderAssignment();
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));

    await act(async () => { await expect(result.current.submit(input)).resolves.toBe(false); });
    expect(result.current.issue).toBe("unconfirmed");
    const requestKey = put.mock.calls[0][2]?.headers?.["Idempotency-Key"];
    expect(requestKey).toEqual(expect.any(String));

    get.mockRejectedValueOnce(httpError(429));
    await act(async () => { await expect(result.current.submit()).resolves.toBe(false); });
    expect(result.current.issue).toBe("unconfirmed");
    get.mockResolvedValueOnce({
      data: { receipt: { requestKey, operation: "assign_product_categories", result: { ...saveResponse, requestKey } } },
    });

    await act(async () => { await expect(result.current.submit()).resolves.toBe(true); });
    expect(put).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("/receipts/" + requestKey),
      expect.objectContaining({ params: { businessId: scope.businessId, operation: "assign_product_categories" } }),
    );
    expect(result.current.issue).toBeNull();
  });

  it("replays the identical payload and key when scoped receipt lookup returns absent", async () => {
    put.mockRejectedValueOnce(new AxiosError("Lost response"));
    const { result } = renderAssignment();
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));

    await act(async () => { await expect(result.current.submit(input)).resolves.toBe(false); });
    const requestKey = put.mock.calls[0][2]?.headers?.["Idempotency-Key"];
    get.mockResolvedValueOnce({ data: { receipt: null } });
    put.mockResolvedValueOnce({ data: { ...saveResponse, requestKey } });

    await act(async () => {
      await expect(result.current.submit({ ...input, categoryIds: [] })).resolves.toBe(true);
    });
    expect(put).toHaveBeenCalledTimes(2);
    expect(put.mock.calls[1]).toEqual(put.mock.calls[0]);
  });
});

it("keeps typing during a category request and saves immediately after Escape", async () => {
  const user = userEvent.setup();
  const close = vi.fn();
  const client = new QueryClient();
  let resolveInFlight!: (response: { data: typeof productPage }) => void;
  const inFlight = new Promise<{ data: typeof productPage }>(resolve => { resolveInFlight = resolve; });
  get.mockReturnValueOnce(inFlight).mockResolvedValue({ data: productPage });
  put.mockImplementationOnce(async (_url, _body, config) => ({
    data: { ...saveResponse, requestKey: config?.headers?.["Idempotency-Key"] },
  }));
  const view = render(
    <QueryClientProvider client={client}>
      <CategoryAssignmentEditor scope={scope} onClose={close} />
    </QueryClientProvider>,
  );

  try {
    const trigger = await screen.findByRole("button", { name: i18n.t("product:category_assignment.categories") });
    const save = screen.getByRole("button", { name: i18n.t("core:save") });
    await user.click(trigger);
    const search = screen.getByRole("textbox");
    await user.type(search, "de");
    expect(search).toHaveValue("de");
    await waitFor(() => expect(get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ params: expect.objectContaining({ search: "de" }) }),
    ));
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-busy", "true");
    expect(search).toHaveFocus();
    expect(save).toBeDisabled();
    await user.type(search, "s", { skipClick: true });
    expect(search).toHaveValue("des");
    expect(search).toHaveFocus();
    await waitFor(() => expect(get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ params: expect.objectContaining({ search: "des" }) }),
    ));
    await user.click(await screen.findByRole("option", { name: option.name }));
    expect(save).toBeEnabled();

    fireEvent.keyDown(search, { key: "Escape" });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(put).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    await client.cancelQueries();
    resolveInFlight({ data: productPage });
    client.clear();
  }
});
