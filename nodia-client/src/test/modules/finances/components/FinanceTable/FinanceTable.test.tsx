import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import FinanceTable from "../../../../../modules/finances/components/FinanceTable";
import type { FinanceTableProps } from "../../../../../modules/finances/components/FinanceTable";

const media = vi.hoisted(() => ({ mobile: false }));
vi.mock("@mui/material", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mui/material")>()),
  useMediaQuery: () => media.mobile,
}));
beforeEach(() => {
  media.mobile = false;
});

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) =>
      values?.name ? `${key}:${values.name}` : key,
  }),
}));
vi.mock("boneyard-js/react", () => ({
  Skeleton: ({
    loading,
    children,
    fallback,
  }: {
    loading: boolean;
    children: ReactNode;
    fallback?: ReactNode;
  }) => (
    <div data-testid="skeleton" data-loading={String(loading)}>
      {loading ? fallback : children}
    </div>
  ),
}));

type Row = { id: string; name: string; is_active: boolean };
const row: Row = {
  id: "9007199254740993",
  name: "Movimiento personal",
  is_active: true,
};
function props(
  overrides: Partial<FinanceTableProps<Row>> = {},
): FinanceTableProps<Row> {
  return {
    rows: [row],
    columns: [
      {
        key: "name",
        labelKey: "finance:name",
        render: (record) => record.name,
      },
    ],
    search: "",
    onSearchChange: vi.fn(),
    onCreate: vi.fn(),
    onEdit: vi.fn(),
    onToggle: vi.fn(),
    meta: { page: 1, limit: 10, total_items: 26, total_pages: 3 },
    page: 1,
    limit: 10,
    onPageChange: vi.fn(),
    onLimitChange: vi.fn(),
    onRetry: vi.fn(),
    ...overrides,
  };
}

describe("FinanceTable", () => {
  it("dispatches update and toggle with the exact record from its three-dot menu", async () => {
    const user = userEvent.setup();
    const callbacks = props();
    render(<FinanceTable {...callbacks} />);
    expect(screen.getAllByRole("columnheader").at(-1)).toHaveTextContent(
      "finance:actions",
    );
    await user.click(
      screen.getByRole("button", {
        name: "finance:row_actions:Movimiento personal",
      }),
    );
    await user.click(screen.getByRole("menuitem", { name: "finance:update" }));
    expect(callbacks.onEdit).toHaveBeenCalledWith(row);
    await user.click(
      screen.getByRole("button", {
        name: "finance:row_actions:Movimiento personal",
      }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "finance:deactivate" }),
    );
    expect(callbacks.onToggle).toHaveBeenCalledWith(row);
  });

  it("reaches an obligation's history before its activity action with the keyboard", async () => {
    const user = userEvent.setup();
    const callbacks = props({ onViewHistory: vi.fn() });
    render(<FinanceTable {...callbacks} />);

    await user.click(screen.getByRole("button", { name: "finance:row_actions:Movimiento personal" }));
    const edit = screen.getByRole("menuitem", { name: "finance:update" });
    const history = screen.getByRole("menuitem", { name: "finance:movement_history" });
    edit.focus();
    await user.keyboard("{ArrowDown}");
    expect(history).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(callbacks.onViewHistory).toHaveBeenCalledWith(row);
    expect(callbacks.onToggle).not.toHaveBeenCalled();
  });

  it("retains existing data on a failed refetch and uses soft loading", () => {
    const callbacks = props();
    const view = render(<FinanceTable {...callbacks} />);
    view.rerender(<FinanceTable {...callbacks} isFetching />);
    expect(screen.getByText(row.name)).toBeVisible();
    expect(screen.getByTestId("skeleton")).toHaveAttribute(
      "data-loading",
      "false",
    );
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "finance:create" }),
    ).toBeDisabled();
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "finance:pagination_next" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: "finance:row_actions:Movimiento personal",
      }),
    ).toBeDisabled();
    view.rerender(<FinanceTable {...callbacks} isError />);
    expect(screen.getByText(row.name)).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("finance:load_error");
    expect(screen.getByRole("button", { name: "finance:retry" })).toBeEnabled();
    expect(screen.queryByText("finance:empty_records")).not.toBeInTheDocument();
  });

  it("distinguishes empty from initial error and initial loading", () => {
    const callbacks = props({ rows: [] });
    const view = render(<FinanceTable {...callbacks} />);
    expect(screen.getByText("finance:empty_records")).toBeVisible();
    view.rerender(<FinanceTable {...callbacks} isLoading />);
    expect(screen.getByTestId("skeleton")).toHaveAttribute(
      "data-loading",
      "true",
    );
    const results = screen.getByRole("group", { name: "finance:records" });
    expect(within(results).getByTestId("table-skeleton")).toBeInTheDocument();
    expect(within(results).getByRole("button", { name: "finance:pagination_next" })).toBeDisabled();
    expect(within(results).queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText("finance:empty_records")).not.toBeInTheDocument();
    view.rerender(<FinanceTable {...callbacks} isError />);
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByText("finance:empty_records")).not.toBeInTheDocument();
  });

  it("replaces the initial mobile placeholders with results while retaining pagination", () => {
    media.mobile = true;
    const callbacks = props({ renderMobileRow: (record) => record.name });
    const view = render(<FinanceTable {...callbacks} rows={[]} isLoading />);
    const results = screen.getByRole("group", { name: "finance:records" });
    const cards = within(results).getByTestId("record-card-skeleton");
    expect(cards).toHaveAttribute("aria-hidden", "true");
    const pageSize = within(results).getByRole("combobox");
    expect(cards).not.toContainElement(pageSize);
    expect(pageSize).toHaveAttribute("aria-disabled", "true");
    expect(within(results).queryByTestId("table-skeleton")).not.toBeInTheDocument();

    view.rerender(<FinanceTable {...callbacks} />);
    expect(cards).not.toBeInTheDocument();
    expect(within(results).getByText(row.name)).toBeVisible();
    expect(within(results).getByRole("combobox")).toBe(pageSize);
    expect(pageSize).not.toHaveAttribute("aria-disabled", "true");
  });

  it("uses one-based server pagination and disables payment for closed obligations", async () => {
    const user = userEvent.setup();
    const callbacks = props({ onPayment: vi.fn(), canPay: () => false });
    render(<FinanceTable {...callbacks} />);
    await user.click(
      screen.getByRole("button", { name: "finance:pagination_next" }),
    );
    expect(callbacks.onPageChange).toHaveBeenCalledWith(2);
    await user.click(
      screen.getByRole("button", {
        name: "finance:row_actions:Movimiento personal",
      }),
    );
    expect(
      screen.getByRole("menuitem", { name: "finance:register_payment" }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("changes the server page size through the footer selector", async () => {
    const user = userEvent.setup();
    const callbacks = props();
    render(<FinanceTable {...callbacks} />);
    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "25" }));
    expect(callbacks.onLimitChange).toHaveBeenCalledWith(25);
  });
});

it("renders only mobile records below the breakpoint and keeps controlled search/page when resizing", async () => {
  const user = userEvent.setup();
  media.mobile = true;
  const callbacks = props({
    search: "Guardado",
    page: 2,
    onDelete: vi.fn(),
    renderMobileRow: (record, actions) => (
      <article aria-label={record.name}>
        <span>{record.id}</span>
        <button disabled={actions.disabled} onClick={actions.onDelete}>
          Delete mobile record
        </button>
      </article>
    ),
  });
  const view = render(<FinanceTable {...callbacks} />);
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByRole("article")).toHaveTextContent(row.id);
  await user.click(
    screen.getByRole("button", { name: "Delete mobile record" }),
  );
  expect(callbacks.onDelete).toHaveBeenCalledWith(row);
  media.mobile = false;
  view.rerender(<FinanceTable {...callbacks} />);
  expect(screen.getByRole("table")).toHaveTextContent(row.name);
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox")).toHaveValue("Guardado");
  expect(callbacks.onSearchChange).not.toHaveBeenCalled();
  expect(callbacks.onPageChange).not.toHaveBeenCalled();
  media.mobile = true;
  view.rerender(<FinanceTable {...callbacks} isFetching />);
  expect(screen.getByRole("article")).toHaveTextContent(row.id);
  expect(
    screen.getByRole("button", { name: "Delete mobile record" }),
  ).toBeDisabled();
  expect(screen.getByTestId("skeleton")).toHaveAttribute(
    "data-loading",
    "false",
  );
});

it("closes an open row menu at the breakpoint and focuses the same row in its new representation", async () => {
  const user = userEvent.setup();
  const callbacks = props({
    renderMobileRow: (record, actions) => <article aria-label={record.name}>{actions.trigger}</article>,
  });
  const view = render(<FinanceTable {...callbacks} />);
  const trigger = () => screen.getByRole("button", { name: "finance:row_actions:Movimiento personal" });
  const identity = trigger().id;
  await user.click(trigger());
  expect(screen.getByRole("menu")).toBeVisible();

  media.mobile = true;
  view.rerender(<FinanceTable {...callbacks} />);
  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  expect(trigger().id).toBe(identity);
  await waitFor(() => expect(trigger()).toHaveFocus());
  expect(callbacks.onEdit).not.toHaveBeenCalled();
});

it("restores keyboard focus to the results after retry removes the error action", async () => {
  const user = userEvent.setup();
  const callbacks = props();
  const view = render(<FinanceTable {...callbacks} isError />);
  await user.click(screen.getByRole("button", { name: "finance:retry" }));
  view.rerender(<FinanceTable {...callbacks} isError isFetching />);
  view.rerender(<FinanceTable {...callbacks} />);

  await waitFor(() => expect(screen.getByRole("group", { name: "finance:records" })).toHaveFocus());
  expect(callbacks.onRetry).toHaveBeenCalledOnce();
});
