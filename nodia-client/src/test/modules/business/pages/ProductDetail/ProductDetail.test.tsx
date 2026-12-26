import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProductDetail from "../../../../../modules/business/pages/ProductDetail/ProductDetail";
import { getProductDetail, type ProductDetailData } from "../../../../../modules/business/pages/ProductDetail/infrastructure/services";

vi.mock("../../../../../hooks/useAuth", () => ({
  default: () => ({
    user: { id: "41" },
    sessionVersion: 1,
    isSessionActive: true,
    isSessionValid: true,
    isRefreshing: false,
  }),
}));

vi.mock("../../../../../config/httpFeedback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../config/httpFeedback")>()),
  notifyHttpError: vi.fn(),
}));

vi.mock("../../../../../modules/business/pages/ProductDetail/infrastructure/services", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../modules/business/pages/ProductDetail/infrastructure/services")>()),
  getProductDetail: vi.fn(),
}));

vi.mock("../../../../../modules/business/pages/ProductDetail/CategoryAssignmentEntry", () => ({
  default: function CategoryAssignmentProbe() {
    const theme = useTheme();
    return <div role="dialog" data-editorial={String(Boolean(theme.editorial))} />;
  },
}));

const id = "11111111-1111-4111-8111-111111111111";
const fixture: ProductDetailData = {
  business: { id, name: "Taller Mirador" },
  provider: null,
  images: [],
  product: {
    id: "401",
    business_id: id,
    provider_id: null,
    name: "Café Bosque Sur",
    code: "F-00042",
    barcode: "00042",
    alias: null,
    measurement_unit: "unit",
    cost_price: 0,
    cost_price_tax: 0,
    sale_price: 0,
    offer_price: null,
    is_offer_enabled: false,
    effective_price: "0",
    price_source: "regular",
    stock: 0,
    has_stock: null,
    track_stock: false,
    allow_zero_stock_sales: false,
    is_active: true,
    is_publish: false,
    price_update_rule: null,
    price_update_divisor: 1,
    ocr_price_division: null,
    version: 3,
    publication_version: 2,
    created_at: "2026-12-25T11:00:00.000Z",
    updated_at: "2026-12-25T11:00:00.000Z",
  },
};
let client: QueryClient;

beforeEach(() => {
  vi.mocked(getProductDetail).mockReset();
  client = new QueryClient();
});

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
});

function renderDetail() {
  const router = createMemoryRouter([{
    path: "/business/:businessId/products/:productId",
    element: <ProductDetail />,
  }], { initialEntries: [`/business/${id}/products/401`] });
  render(
    <ThemeProvider theme={createTheme()}>
      <QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("private product detail focus", () => {
  it("moves focus from retry to the loaded product heading after a read error", async () => {
    vi.mocked(getProductDetail)
      .mockRejectedValueOnce(new Error("Temporary fixture read failure"))
      .mockResolvedValueOnce(fixture);
    renderDetail();

    const retry = await screen.findByRole("button", { name: "Reintentar" });
    await userEvent.click(retry);
    const heading = await screen.findByRole("heading", { level: 1, name: fixture.product.name });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("restores product actions when Escape cancels the activity confirmation", async () => {
    vi.mocked(getProductDetail).mockResolvedValue(fixture);
    renderDetail();

    const actions = await screen.findByRole("button", { name: "Acciones del producto" });
    await userEvent.click(actions);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Desactivar" }));
    expect(await screen.findByRole("dialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(actions).toHaveFocus();
  });

  it("opens publication help on activation and dismisses it on Escape without moving focus", async () => {
    vi.mocked(getProductDetail).mockResolvedValue(fixture);
    renderDetail();
    const user = userEvent.setup();
    const help = await screen.findByRole("button", { name: "Ayuda sobre Publicación" });
    help.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("tooltip")).toHaveTextContent("no afecta las ventas en POS");
    expect(help).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    expect(help).toHaveFocus();
    expect(help).toHaveAttribute("aria-expanded", "false");
  });

  it("renders the category assignment layer with the legacy theme", async () => {
    vi.mocked(getProductDetail).mockResolvedValue(fixture);
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: "Acciones del producto" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Editar categorías de la tienda" }));
    expect(await screen.findByRole("dialog")).toHaveAttribute("data-editorial", "false");
  });
});
