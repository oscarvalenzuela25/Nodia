import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError } from "axios";
import type { ReactElement } from "react";
import { createMemoryRouter, Link, RouterProvider, useParams } from "react-router";
import ProductsTab from "../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab";
import * as businessServices from "../../../../../../../modules/business/infrastructure/services";
import type { ProductEntity, ProviderEntity, ProductLogEntity } from "../../../../../../../modules/business/infrastructure/types";
import { sileo } from "sileo";
import useAuthStore from "../../../../../../../store/authStore";
import { useProductCatalogueNavigation, useProductDetailReturn } from "../../../../../../../modules/business/infrastructure/productDetailNavigation";
import { businessProductsPath, PRODUCT_DETAIL_ROUTE, productDetailPath } from "../../../../../../../modules/business/constants/routes";
import { product_menu_help as menuHelp } from "../../../../../../../translate/es/business.json";

vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductImageModal", () => ({
  default: ({ product, businessId, onClose }: { product: ProductEntity; businessId: string; onClose: () => void }) => <div role="dialog" aria-label="Image viewer boundary"><span>{businessId}:{product.id}</span><button onClick={onClose}>Close image viewer</button></div>,
}));

vi.mock("sileo", () => ({
  sileo: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("../../../../../../../hooks/useAuth", () => ({
  default: () => ({
    token: "test-jwt",
    user: { id: "42", name: "Oscar Valenzuela" },
    isAuthenticated: true,
    isSessionActive: true,
    isSessionValid: true,
    isDemo: false,
    sessionStatus: "authenticated",
  }),
}));

vi.mock("../../../../../../../modules/business/infrastructure/services", () => ({
  getProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  getProviders: vi.fn(),
  exportProductsCsv: vi.fn(),
  getProductLogs: vi.fn(),
}));

const mockProductLogs: ProductLogEntity[] = [
  {
    id: "log-1",
    product_id: "prod-1",
    code: "PROD-001",
    name: "Café de Especialidad 250g",
    cost_price: 5000,
    cost_price_tax: 5950,
    sale_price: 8330,
    stock: 25,
    created_at: "2026-09-20T14:30:00Z",
    updated_at: "2026-09-20T14:30:00Z",
  },
  {
    id: "log-2",
    product_id: "prod-1",
    code: "PROD-001-OLD",
    name: "Café de Especialidad 250g Antiguo",
    cost_price: 4000,
    cost_price_tax: 4760,
    sale_price: 6188,
    stock: 15,
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
  },
  {
    id: "log-3",
    product_id: "prod-2",
    code: "PROD-002",
    name: "Té Matcha Premium",
    cost_price: 12000,
    cost_price_tax: 14280,
    sale_price: 19278,
    stock: 5,
    created_at: "2026-09-21T10:15:00Z",
    updated_at: "2026-09-21T10:15:00Z",
  },
  {
    id: "log-4",
    product_id: "prod-2",
    code: "PROD-002",
    name: "Té Matcha Premium Anterior",
    cost_price: 15000,
    cost_price_tax: 17850,
    sale_price: 24990,
    stock: 10,
    created_at: "2026-07-15T09:00:00Z",
    updated_at: "2026-07-15T09:00:00Z",
  },
];

const mockProviders: ProviderEntity[] = [
  {
    id: "prov-1",
    business_id: "biz-123",
    name: "Distribuidora Central",
    tax: 19, use_ocr: false,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
];

const mockProducts: ProductEntity[] = [
  {
    id: "prod-1",
    business_id: "biz-123",
    provider_id: "prov-1",
    code: "PROD-001",
    name: "Café de Especialidad 250g",
    cost_price: 5000,
    cost_price_tax: 5950,
    sale_price: 8330,
    stock: 25,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-09-20T14:30:00Z",
    provider: mockProviders[0],
  },
  {
    id: "prod-2",
    business_id: "biz-123",
    provider_id: null,
    code: "PROD-002",
    name: "Té Matcha Premium",
    cost_price: 12000,
    cost_price_tax: 14280,
    sale_price: 19278,
    stock: 5,
    is_active: false,
    created_at: "2026-01-02T00:00:00Z",
    updated_at: "2026-09-21T10:15:00Z",
  },
];

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });

const renderWithClient = (ui: ReactElement) => {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};

const catalogueBusinessId = "9601aa95-dd70-4af3-a5cf-50dd553a4ae9";
const catalogueProductId = "9381";

function CatalogueFixture() {
  const navigation = useProductCatalogueNavigation(catalogueBusinessId, true);
  return <ProductsTab businessId={catalogueBusinessId} productNavigation={navigation} />;
}

function DetailReturnFixture() {
  const { businessId, productId } = useParams();
  const returnLink = useProductDetailReturn(businessId, productId);
  return <Link {...returnLink}>Volver a Productos</Link>;
}

function renderCatalogue(initialPath = businessProductsPath(catalogueBusinessId)) {
  const router = createMemoryRouter([
    { path: "/business/:id", element: <CatalogueFixture /> },
    { path: PRODUCT_DETAIL_ROUTE, element: <DetailReturnFixture /> },
  ], { initialEntries: [initialPath] });
  renderWithClient(<RouterProvider router={router} />);
  return router;
}

const mockMobile = () => vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
  matches: query.includes("599.95"), media: query, onchange: null,
  addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
}));
afterEach(() => vi.restoreAllMocks());

describe("ProductsTab Component", () => {
  it("applies independent code-presence filters, restores their applied choices and clears them without changing activity defaults", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);
    await screen.findByText("Café de Especialidad 250g");
    await user.click(screen.getByRole("button", { name: "Abrir filtros" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.queryByRole("textbox", { name: "Nombre del producto" })).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Código del producto" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Código de factura" }));
    expect(screen.queryByPlaceholderText("Buscar...")).not.toBeInTheDocument();
    await user.keyboard("{End}{Enter}");
    await user.click(screen.getByRole("button", { name: "Código de barras" }));
    expect(screen.queryByPlaceholderText("Buscar...")).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Con código" }));
    await user.click(screen.getByRole("button", { name: /^Filtrar$/i }));
    await waitFor(() => expect(businessServices.getProducts).toHaveBeenCalledWith(expect.objectContaining({
      page: 1, limit: 25, q: expect.objectContaining({ code_presence: "missing", barcode_presence: "present", is_active_eq: true }),
    })));
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    expect(screen.getByRole("button", { name: "Código de factura" })).toHaveTextContent("Sin código");
    expect(screen.getByRole("button", { name: "Código de barras" })).toHaveTextContent("Con código");
    await user.click(screen.getByRole("button", { name: "Código de barras" }));
    await user.click(screen.getByRole("option", { name: "Sin código" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    expect(screen.getByRole("button", { name: "Código de barras" })).toHaveTextContent("Con código");
    await user.click(screen.getByRole("button", { name: /Limpiar filtros/i }));
    await waitFor(() => expect(businessServices.getProducts).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, limit: 25, q: expect.objectContaining({ code_presence: undefined, barcode_presence: undefined, is_active_eq: true }),
    })));
    expect(screen.queryByText("Código de barras: Con código")).not.toBeInTheDocument();
  });

  it("opens the image column viewer for the selected product and keeps the name cell free of thumbnails", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);
    expect(await screen.findByRole("columnheader", { name: "Imagen" })).toBeInTheDocument();
    const row = await screen.findByRole("row", { name: /Café de Especialidad 250g/ });
    const nameCell = within(row).getByRole("cell", { name: "Café de Especialidad 250g" });
    expect(within(nameCell).queryByRole("img")).not.toBeInTheDocument();
    await user.click(within(row).getByRole("button", { name: "Ver imagen de Café de Especialidad 250g" }));
    expect(screen.getByRole("dialog", { name: "Image viewer boundary" })).toHaveTextContent(`biz-123:${mockProducts[0].id}`);
    await user.click(screen.getByRole("button", { name: "Close image viewer" }));
    expect(screen.queryByRole("dialog", { name: "Image viewer boundary" })).not.toBeInTheDocument();
    expect(businessServices.updateProduct).not.toHaveBeenCalled();
    expect(businessServices.createProduct).not.toHaveBeenCalled();
  });
  it("shows the loaded thumbnail and enabled offer while retaining a name-only cell and the existing image viewer", async () => {
    const product = { ...mockProducts[0], barcode: "00001234", offer_price: 9000, is_offer_enabled: true,
      image: { id: "image-1", url: "https://example.test/synthetic.jpg", mime_type: "image/jpeg", width: 400, height: 300, byte_size: 1024 } };
    vi.mocked(businessServices.getProducts).mockResolvedValue({ data: [product], meta: { total_items: 1, page: 1, limit: 25, total_pages: 1 } });
    renderWithClient(<ProductsTab businessId="biz-123" />);
    const row = await screen.findByRole("row", { name: /Café de Especialidad 250g/ });
    const nameCell = within(row).getByText(product.name).closest("td")!;
    expect(nameCell).toHaveTextContent(/^Café de Especialidad 250g$/);
    expect(within(row).queryByText(product.barcode)).not.toBeInTheDocument();
    expect(within(row).getByText("Oferta: $9.000 x unidad")).toBeInTheDocument();
    expect(within(row).getByText("Normal: $8.330 x unidad")).toBeInTheDocument();
    expect(within(row).getByAltText("")).toHaveAttribute("src", product.image.url);
    await user.click(within(row).getByRole("button", { name: `Ver imagen de ${product.name}` }));
    expect(screen.getByRole("dialog", { name: "Image viewer boundary" })).toHaveTextContent(`biz-123:${product.id}`);
    expect(businessServices.updateProduct).not.toHaveBeenCalled();
    expect(businessServices.createProduct).not.toHaveBeenCalled();
  });
  const user = userEvent.setup();

  beforeEach(() => {
    vi.clearAllMocks();
    mockProducts.forEach((product) => { product.previous_price_snapshot = null; });
    window.URL.createObjectURL = vi.fn(() => "blob:mock-url");
    window.URL.revokeObjectURL = vi.fn();
    vi.mocked(businessServices.exportProductsCsv).mockResolvedValue("Code (code),Name (name)\nPROD-001,Café");
    vi.mocked(businessServices.getProductLogs).mockResolvedValue({
      data: [],
      meta: { total_items: 0, page: 1, limit: 100, total_pages: 1 },
    });
    vi.mocked(businessServices.getProviders).mockResolvedValue({
      data: mockProviders,
      meta: { total_items: 1, page: 1, limit: 100, total_pages: 1 },
    });
    vi.mocked(businessServices.getProducts).mockImplementation(async (params) => {
      if (params?.all) {
        return {
          data: mockProducts,
          meta: { total_items: 2, page: 1, limit: 100, total_pages: 1 },
        };
      }
      return {
        data: mockProducts,
        meta: { total_items: 2, page: params?.page ?? 1, limit: 25, total_pages: 1 },
      };
    });
  });

  it("renders table with columns, product data and calls getProducts with 25 limit and page 1 by default", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    expect(screen.getByText("PROD-001")).toBeInTheDocument();
    expect(screen.getByText("Distribuidora Central")).toBeInTheDocument();
    expect(screen.getByText("Té Matcha Premium")).toBeInTheDocument();

    // Verify Costo Base con Impuestos header and cost values
    expect(screen.getByText("Costo Base con Impuestos")).toBeInTheDocument();
    expect(screen.getByText(/\$5[.,\s]?950/)).toBeInTheDocument();
    expect(screen.getByText(/\$14[.,\s]?280/)).toBeInTheDocument();

    // Additional status columns start collapsed without losing the product data.
    expect(screen.queryByRole("columnheader", { name: "Última actualización" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Disponibilidad" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Estado" })).not.toBeInTheDocument();
    expect(screen.queryByText("Por confirmar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("stock-dot-prod-2")).not.toBeInTheDocument();

    // Verify initial call to getProducts with table pagination params
    expect(businessServices.getProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 25,
        q: expect.objectContaining({
          business_id_eq: "biz-123",
          s: "created_at desc",
        }),
      })
    );

    // Verify default pagination rows per page is 25
    expect(screen.getByRole("combobox")).toHaveTextContent("25");
    expect(screen.getByText(/1–2 de 2|1–2 of 2/i)).toBeInTheDocument();
  });

  it("keeps stock visible and toggles status and date for both row types without refetching", async () => {
    vi.mocked(businessServices.getProducts).mockResolvedValue({
      data: [
        { ...mockProducts[0], stock: 0, track_stock: true, previous_price_snapshot: mockProductLogs[1] },
        mockProducts[1],
      ],
      meta: { total_items: 2, page: 1, limit: 25, total_pages: 1 },
    });
    renderWithClient(<ProductsTab businessId="biz-123" />);
    const row = await screen.findByRole("row", { name: /Café de Especialidad 250g/ });
    const nameCell = within(row).getByText(mockProducts[0].name).closest("td");
    const actions = within(row).getByTestId("product-actions-btn-prod-1");
    const expand = within(row).getByTestId("expand-product-btn-prod-1");
    await user.click(expand);
    const historical = screen.getByTestId("historical-row-prod-1");
    expect(within(row).getAllByRole("cell")).toHaveLength(11);
    expect(within(historical).getAllByRole("cell")).toHaveLength(11);
    const stockHeader = screen.getByRole("columnheader", { name: "Stock" }) as HTMLTableCellElement;
    expect(within(row).getAllByRole("cell")[stockHeader.cellIndex]).toHaveTextContent(/^0$/);
    expect(within(historical).getAllByRole("cell")[stockHeader.cellIndex]).toHaveTextContent(/^—$/);
    const reads = vi.mocked(businessServices.getProducts).mock.calls.length;
    const historyReads = vi.mocked(businessServices.getProductLogs).mock.calls.length;
    const toggle = within(stockHeader).getByRole("button", { name: "Mostrar última actualización y estado" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    toggle.focus();
    await user.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAccessibleName("Ocultar última actualización y estado");
    expect(toggle).toHaveFocus();
    expect(screen.getByRole("columnheader", { name: "Última actualización" }).nextElementSibling)
      .toBe(screen.getByRole("columnheader", { name: "Estado" }));
    expect(within(row).getAllByRole("cell")).toHaveLength(13);
    expect(within(historical).getAllByRole("cell")).toHaveLength(13);
    expect(screen.getByRole("columnheader", { name: "Stock" })).toBe(stockHeader);
    expect(within(row).getByText(mockProducts[0].name).closest("td")).toBe(nameCell);
    expect(within(row).getByTestId("product-actions-btn-prod-1")).toBe(actions);
    await user.keyboard(" ");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(within(row).getAllByRole("cell")).toHaveLength(11);
    expect(within(historical).getAllByRole("cell")).toHaveLength(11);
    expect(screen.getByTestId("historical-row-prod-1")).toBe(historical);
    expect(within(row).getByTestId("product-actions-btn-prod-1")).toBe(actions);
    expect(businessServices.getProducts).toHaveBeenCalledTimes(reads);
    expect(businessServices.getProductLogs).toHaveBeenCalledTimes(historyReads);
    expect(businessServices.createProduct).not.toHaveBeenCalled();
    expect(businessServices.updateProduct).not.toHaveBeenCalled();
  });

  it("shows barcode presence directly before the invoice code without exposing the barcode text", async () => {
    vi.mocked(businessServices.getProducts).mockResolvedValue({
      data: [{ ...mockProducts[0], barcode: "0012345" }, { ...mockProducts[1], barcode: null }],
      meta: { total_items: 2, page: 1, limit: 25, total_pages: 1 },
    });
    renderWithClient(<ProductsTab businessId="biz-123" />);
    const withBarcode = await screen.findByRole("row", { name: /Café de Especialidad/ });
    const withoutBarcode = screen.getByRole("row", { name: /Té Matcha/ });
    const barcode = screen.getByRole("columnheader", { name: "Código de barras" });
    const invoiceCode = screen.getByRole("columnheader", { name: "Código de factura" });
    expect(barcode.nextElementSibling).toBe(invoiceCode);
    expect(within(withBarcode).getByRole("img", { name: "Tiene código de barras" })).toBeInTheDocument();
    expect(within(withoutBarcode).getByRole("img", { name: "Sin código de barras" })).toBeInTheDocument();
    expect(screen.queryByText("0012345")).not.toBeInTheDocument();
  });

  it("keeps the empty row spanning the visible table columns when additional headers toggle", async () => {
    vi.mocked(businessServices.getProducts).mockResolvedValue({ data: [], meta: { total_items: 0, page: 1, limit: 25, total_pages: 0 } });
    renderWithClient(<ProductsTab businessId="biz-123" />);
    const toggle = await screen.findByRole("button", { name: "Mostrar última actualización y estado" });
    const empty = screen.getByRole("cell");
    expect(empty).toHaveAttribute("colspan", "11");
    expect(screen.getAllByRole("columnheader")).toHaveLength(11);
    await user.click(toggle);
    expect(empty).toHaveAttribute("colspan", "13");
    expect(screen.getAllByRole("columnheader")).toHaveLength(13);
    await user.click(toggle);
    expect(empty).toHaveAttribute("colspan", "11");
    expect(screen.getAllByRole("columnheader")).toHaveLength(11);
  });

  it("paginates products and requests new page when clicking next page button", async () => {
    vi.mocked(businessServices.getProducts).mockImplementation(async (params) => {
      if (params?.all) {
        return {
          data: mockProducts,
          meta: { total_items: 2, page: 1, limit: 100, total_pages: 1 },
        };
      }
      return {
        data: mockProducts,
        meta: {
          total_items: 110,
          page: params?.page ?? 1,
          limit: 25,
          total_pages: 5,
        },
      };
    });

    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    expect(screen.getByText(/1[–-]25\s+(de|of)\s+110/i)).toBeInTheDocument();

    const nextPageBtn = screen.getByRole("button", { name: /siguiente|next/i });
    expect(nextPageBtn).toBeEnabled();

    await user.click(nextPageBtn);

    await waitFor(() => {
      expect(businessServices.getProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
          limit: 25,
          q: expect.objectContaining({
            business_id_eq: "biz-123",
            s: "created_at desc",
          }),
        })
      );
    });
  });

  it("returns to the desktop shortcut with its search, filter, page and expanded historical row", async () => {
    const auth = useAuthStore.getState();
    useAuthStore.setState({ user: { id: "detail-desktop", name: "QA" }, token: "synthetic-session",
      expiresAt: Date.now() + 60000, sessionStatus: "authenticated" });
    const product = { ...mockProducts[0], id: catalogueProductId, business_id: catalogueBusinessId,
      previous_price_snapshot: { ...mockProductLogs[1], product_id: catalogueProductId } };
    vi.mocked(businessServices.getProducts).mockImplementation(async (params) => ({
      data: [product], meta: { total_items: 60, page: params?.page ?? 1, limit: 25, total_pages: 3 },
    }));
    try {
      const router = renderCatalogue();
      await screen.findByText(product.name);
      await user.click(screen.getByRole("button", { name: "Abrir filtros" }));
      await user.click(screen.getByRole("button", { name: "Código de factura" }));
      await user.click(screen.getByRole("option", { name: "Con código" }));
      await user.click(screen.getByRole("button", { name: /^Filtrar$/i }));
      await waitFor(() => expect(screen.getByRole("button", { name: "Abrir filtros" })).toBeEnabled());
      const search = screen.getByRole("textbox", { name: /buscar productos por código de barras/i });
      await user.type(search, "café");
      await waitFor(() => expect(businessServices.getProducts).toHaveBeenLastCalledWith(expect.objectContaining({
        q: expect.objectContaining({ catalog_search: "café", code_presence: "present" }),
      })));
      const next = screen.getByRole("button", { name: /siguiente|next/i });
      await waitFor(() => expect(next).toBeEnabled());
      await user.click(next);
      await waitFor(() => expect(screen.getByText(/26[–-]50\s+de\s+60/i)).toBeVisible());
      const expand = await screen.findByTestId(`expand-product-btn-${product.id}`);
      await waitFor(() => expect(expand).toBeEnabled());
      await user.click(expand);
      expect(screen.getByTestId(`historical-row-${product.id}`)).toBeVisible();
      const row = expand.closest<HTMLTableRowElement>("tr")!;
      const shortcut = within(row).getByRole("link", { name: `Ir al detalle de ${product.name}` });
      expect(row.cells[0]).toContainElement(shortcut);
      expect(row.cells[1]).toContainElement(expand);
      expect(shortcut).toHaveAttribute("href", productDetailPath(catalogueBusinessId, product.id));

      shortcut.focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("link", { name: "Volver a Productos" }));

      expect(router.state.historyAction).toBe("POP");
      expect(await screen.findByTestId(`historical-row-${product.id}`)).toBeVisible();
      expect(screen.getByText(/26[–-]50\s+de\s+60/i)).toBeVisible();
      expect(screen.getByRole("textbox", { name: /buscar productos por código de barras/i })).toHaveValue("café");
      expect(screen.getByText("Código de factura: Con código")).toBeVisible();
      await waitFor(() => expect(screen.getByRole("link", { name: `Ir al detalle de ${product.name}` })).toHaveFocus());
    } finally {
      useAuthStore.setState(auth);
    }
  });

  it("offers the same real URL from the mobile header and menu and returns focus to the menu button", async () => {
    mockMobile();
    const auth = useAuthStore.getState();
    useAuthStore.setState({ user: { id: "detail-mobile", name: "QA" }, token: "synthetic-session",
      expiresAt: Date.now() + 60000, sessionStatus: "authenticated" });
    const product = { ...mockProducts[0], id: catalogueProductId, business_id: catalogueBusinessId };
    vi.mocked(businessServices.getProducts).mockResolvedValue({
      data: [product], meta: { total_items: 1, page: 1, limit: 25, total_pages: 1 },
    });
    try {
      const router = renderCatalogue();
      const shortcut = await screen.findByRole("link", { name: `Ir al detalle de ${product.name}` });
      const menuName = `Acciones de ${product.name}`;
      await user.click(screen.getByRole("button", { name: menuName }));
      const option = screen.getByRole("menuitem", { name: "Ir al detalle del producto" });
      expect(option).toHaveAccessibleDescription(menuHelp.open_detail);
      expect(option).toHaveAttribute("href", shortcut.getAttribute("href"));
      await user.click(option);
      await screen.findByRole("link", { name: "Volver a Productos" });
      await act(() => router.navigate(-1));
      await waitFor(() => expect(screen.getByRole("button", { name: menuName })).toHaveFocus());
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    } finally {
      useAuthStore.setState(auth);
    }
  });

  it("uses the safe catalogue fallback after the session changes on the detail route", async () => {
    const auth = useAuthStore.getState();
    useAuthStore.setState({ user: { id: "detail-first-actor", name: "QA" }, token: "synthetic-session",
      expiresAt: Date.now() + 60000, sessionStatus: "authenticated", sessionVersion: auth.sessionVersion + 1 });
    const product = { ...mockProducts[0], id: catalogueProductId, business_id: catalogueBusinessId };
    vi.mocked(businessServices.getProducts).mockResolvedValue({
      data: [product], meta: { total_items: 1, page: 1, limit: 25, total_pages: 1 },
    });
    try {
      const router = renderCatalogue(`${businessProductsPath(catalogueBusinessId)}&previous=1`);
      await user.click(await screen.findByRole("link", { name: `Ir al detalle de ${product.name}` }));
      const back = await screen.findByRole("link", { name: "Volver a Productos" });
      expect(back).toHaveAttribute("href", businessProductsPath(catalogueBusinessId));
      act(() => useAuthStore.setState({ user: { id: "detail-next-actor", name: "QA" }, sessionVersion: auth.sessionVersion + 2 }));
      await user.click(back);

      expect(router.state.historyAction).toBe("PUSH");
      expect(router.state.location.search).toBe("?section=products");
    } finally {
      useAuthStore.setState(auth);
    }
  });

  it("focuses when the list is ready and searches exact input text from page one", async () => {
    vi.mocked(businessServices.getProducts).mockImplementation(async (params) => ({
      data: mockProducts,
      meta: { total_items: 60, page: params?.page ?? 1, limit: 25, total_pages: 3 },
    }));
    renderWithClient(<ProductsTab businessId="biz-123" />);

    const searchInput = screen.getByRole("textbox", { name: /buscar productos por código de barras/i });
    await waitFor(() => expect(searchInput).toHaveFocus());
    await user.click(screen.getByRole("button", { name: /siguiente|next/i }));
    await waitFor(() => expect(screen.getByText(/26[–-]50\s+(de|of)\s+60/i)).toBeInTheDocument());
    await user.type(searchInput, "00001234");

    await waitFor(() => {
      expect(businessServices.getProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          limit: 25,
          q: expect.objectContaining({
            business_id_eq: "biz-123",
            catalog_search: "00001234",
            s: "created_at desc",
          }),
        })
      );
    });
  });

  it("describes each option in Administrar productos and keeps the create action", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);
    await screen.findByText("Café de Especialidad 250g");
    await user.click(screen.getByRole("button", { name: "Administrar productos" }));

    const addOne = screen.getByRole("menuitem", { name: "Agregar un producto" });
    expect(addOne).toHaveAccessibleDescription(menuHelp.add_one);
    expect(screen.getByRole("menuitem", { name: "Agregar/Actualizar múltiples productos" }))
      .toHaveAccessibleDescription(menuHelp.add_many);
    expect(screen.getByRole("menuitem", { name: "Agregar/Actualizar con factura" }))
      .toHaveAccessibleDescription(menuHelp.add_from_invoice);

    await user.click(addOne);
    expect(await screen.findByRole("dialog", { name: "Agregar un producto" })).toBeInTheDocument();
  });

  it("describes row menu actions and opens the edit modal from Actualizar", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    const actionBtn = screen.getByTestId("product-actions-btn-prod-1");
    await user.click(actionBtn);

    const edit = screen.getByRole("menuitem", { name: "Actualizar" });
    expect(edit).toHaveAccessibleDescription(menuHelp.edit);
    expect(screen.getByRole("menuitem", { name: "Ver historial" })).toHaveAccessibleDescription(menuHelp.history);
    const invoice = screen.getByRole("menuitem", { name: "Configurar ajustes OCR" });
    expect(invoice).toHaveAttribute("aria-disabled", "true");
    expect(invoice).toHaveAccessibleDescription(menuHelp.configure_invoice);
    expect(screen.getByRole("menuitem", { name: "Actualizar otro producto" })).toHaveAccessibleDescription(menuHelp.update_other);
    expect(screen.getByRole("menuitem", { name: "Desactivar" })).toHaveAccessibleDescription(menuHelp.deactivate);

    await user.click(edit);
    await waitFor(() => {
      expect(screen.getByText(/Editar Producto/i)).toBeInTheDocument();
    });
  });

  it("publishes and unpublishes with only editorial fields while preserving a legacy sale price", async () => {
    const auth = useAuthStore.getState();
    useAuthStore.setState({ user: { id: "publication-test", name: "QA" }, token: "synthetic-session",
      expiresAt: Date.now() + 60000, sessionStatus: "authenticated" });
    try {
      let product: ProductEntity = {
        ...mockProducts[0], sale_price: 8333, version: 3, publication_version: 8, is_publish: false,
        price_update_rule: { target_product_id: "prod-2", fields: ["sale_price"] },
      };
      vi.mocked(businessServices.getProducts).mockImplementation(async () => ({
        data: [product], meta: { total_items: 1, page: 1, limit: 25, total_pages: 1 },
      }));
      vi.mocked(businessServices.updateProduct)
        .mockRejectedValueOnce(Object.assign(new AxiosError("Synthetic version rejection"), { response: { status: 409 } }))
        .mockImplementation(async (_, payload) => {
          product = { ...product, is_publish: payload.is_publish, publication_version: product.publication_version! + 1 };
          return product;
        });
      renderWithClient(<ProductsTab businessId="biz-123" />);
      const open = async () => {
        await user.click(await screen.findByTestId("product-actions-btn-prod-1"));
        await user.click(await screen.findByTestId("menu-item-edit-product"));
        const publication = await screen.findByRole("switch", { name: "Publicado" });
        await waitFor(() => expect(publication).toBeEnabled());
        return publication;
      };

      const publication = await open();
      expect(publication).not.toBeChecked();
      await user.click(publication);
      await user.click(screen.getByTestId("save-product-btn"));
      await waitFor(() => expect(sileo.error).toHaveBeenCalled());
      expect(publication).toBeChecked();
      expect(screen.getByRole("dialog")).toBeVisible();
      expect(businessServices.updateProduct).toHaveBeenLastCalledWith(product.id, {
        expected_version: 3, expected_publication_version: 8, is_publish: true,
      });
      await user.click(screen.getByTestId("save-product-btn"));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(product.sale_price).toBe(8333);
      const savedPublication = await open();
      expect(savedPublication).toBeChecked();
      await user.click(savedPublication);
      await user.click(screen.getByTestId("save-product-btn"));
      await waitFor(() => expect(businessServices.updateProduct).toHaveBeenLastCalledWith(product.id, {
        expected_version: 3, expected_publication_version: 9, is_publish: false,
      }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    } finally {
      useAuthStore.setState(auth);
      sessionStorage.clear();
    }
  });

  it("opens confirm dialog when clicking toggle in 3-dots menu and calls updateProduct on confirm", async () => {
    vi.mocked(businessServices.updateProduct).mockResolvedValue({
      ...mockProducts[0],
      is_active: false,
    });

    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    const actionBtn = screen.getByTestId("product-actions-btn-prod-1");
    await user.click(actionBtn);

    await user.click(screen.getByTestId("menu-item-toggle-product"));

    await waitFor(() => {
      expect(screen.getByText("¿Desactivar producto?")).toBeInTheDocument();
    });

    const confirmBtn = screen.getByRole("button", { name: /Desactivar/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(businessServices.updateProduct).toHaveBeenCalledWith("prod-1", {
        is_active: false,
      });
    });
  });

  it("returns editorial activity confirmation focus to the named row action on Escape", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" editorial />);
    const trigger = await screen.findByTestId("product-actions-btn-prod-1");
    expect(trigger).toHaveAccessibleName(`Acciones de ${mockProducts[0].name}`);
    await user.click(trigger);
    await user.click(await screen.findByTestId("menu-item-toggle-product"));
    expect(screen.getByRole("dialog")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(businessServices.updateProduct).not.toHaveBeenCalled();
  });

  it("edits catalog OCR preferences with the product version and keeps both draft inputs after a failed save", async () => {
    let product: ProductEntity = {
      ...mockProducts[0],
      version: 3,
      ocr_price_division: { divisor: 8, fields: ["cost_price"] },
      ocr_stock_multiplier: 4,
    };
    vi.mocked(businessServices.getProducts).mockImplementation(async () => ({
      data: [product], meta: { total_items: 1, page: 1, limit: 25, total_pages: 1 },
    }));
    vi.mocked(businessServices.updateProduct)
      .mockRejectedValueOnce(new Error("Synthetic connection failure"))
      .mockImplementation(async (_, payload) => {
        product = { ...product, ...payload, version: (product.version ?? 0) + 1 };
        return product;
      });
    renderWithClient(<ProductsTab businessId="biz-123" />);

    const open = async () => {
      await user.click(await screen.findByTestId("product-actions-btn-prod-1"));
      await user.click(await screen.findByRole("menuitem", { name: "Configurar ajustes OCR" }));
      return within(await screen.findByRole("dialog", { name: "Configurar ajustes OCR" }));
    };
    const editor = await open();
    const divisor = editor.getByRole("textbox", { name: "Dividir entre" });
    const multiplier = editor.getByRole("textbox", { name: "Multiplicar cantidad por" });
    expect(divisor).toHaveValue("8");
    expect(multiplier).toHaveValue("4");
    expect(editor.getByRole("checkbox", { name: "Costo Base sin Impuesto" })).toBeChecked();
    expect(editor.queryByRole("checkbox", { name: "Recordar para próximas facturas" })).not.toBeInTheDocument();

    await user.clear(divisor);
    await user.type(divisor, "12");
    await user.clear(multiplier);
    await user.type(multiplier, "6");
    await user.click(editor.getByRole("checkbox", { name: "Precio Venta" }));
    const save = editor.getByRole("button", { name: "Guardar" });
    await user.click(save);
    await waitFor(() => expect(sileo.error).toHaveBeenCalled());
    expect(divisor).toHaveValue("12");
    expect(multiplier).toHaveValue("6");
    expect(editor.getByRole("checkbox", { name: "Precio Venta" })).toBeChecked();
    await user.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Configurar ajustes OCR" })).not.toBeInTheDocument());
    expect(businessServices.updateProduct).toHaveBeenLastCalledWith("prod-1", {
      expected_version: 3, ocr_price_division: { divisor: 12, fields: ["cost_price", "sale_price"] }, ocr_stock_multiplier: 6,
    });

    const reopened = await open();
    const reopenedDivisor = reopened.getByRole("textbox", { name: "Dividir entre" });
    expect(reopenedDivisor).toHaveValue("12");
    const reopenedMultiplier = reopened.getByRole("textbox", { name: "Multiplicar cantidad por" });
    expect(reopenedMultiplier).toHaveValue("6");
    await user.clear(reopenedMultiplier);
    await user.type(reopenedMultiplier, "1");
    await user.click(reopened.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(businessServices.updateProduct).toHaveBeenLastCalledWith("prod-1", {
      expected_version: 4, ocr_stock_multiplier: null,
    }));
  });

  it("applies a maximum stock of zero and removes it with Limpiar filtros", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    // Open filter modal
    const filterBtn = screen.getByRole("button", { name: /^abrir filtros/i });
    await user.click(filterBtn);

    await waitFor(() => {
      expect(screen.getByText("Filtros de productos")).toBeInTheDocument();
    });

    await user.type(screen.getByRole("textbox", { name: "Stock máximo" }), "0");

    // Apply
    const applyBtn = screen.getByRole("button", { name: /^filtrar$/i });
    await user.click(applyBtn);

    expect(await screen.findByText("Stock: ≤ 0")).toBeInTheDocument();
    expect(businessServices.getProducts).toHaveBeenLastCalledWith(expect.objectContaining({
      q: expect.objectContaining({ tracked_stock_lteq: 0 }),
    }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Re-open filter modal
    const reopenFilterBtn = await screen.findByRole("button", { name: /abrir filtros/i });
    await user.click(reopenFilterBtn);
    await waitFor(() => {
      expect(screen.getByText("Filtros de productos")).toBeInTheDocument();
    });

    // Click Limpiar filtros
    const clearBtn = screen.getByRole("button", { name: /limpiar filtros/i });
    await user.click(clearBtn);

    await waitFor(() => expect(screen.queryByText("Stock: ≤ 0")).not.toBeInTheDocument());
    expect(businessServices.getProducts).toHaveBeenLastCalledWith(expect.objectContaining({
      q: expect.objectContaining({ tracked_stock_lteq: undefined, is_active_eq: true }),
    }));
  });

  it("downloads the current view using the same search as the product list", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);

    const search = screen.getByRole("textbox", { name: /buscar productos por código de barras/i });
    await waitFor(() => expect(search).toHaveFocus());
    await user.type(search, "PROD-001");
    const filters = { catalog_search: "PROD-001", is_active_eq: true };
    await waitFor(() => expect(businessServices.getProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: expect.objectContaining(filters) }),
    ));

    const downloadBtn = screen.getByTestId("download-products-csv-btn");
    await waitFor(() => expect(downloadBtn).toBeEnabled());
    await user.click(downloadBtn);

    const currentViewOption = await screen.findByRole("menuitem", { name: "Descargar resultados filtrados" });
    expect(currentViewOption).toHaveAccessibleDescription(menuHelp.download_filtered);

    await user.click(currentViewOption);

    expect(businessServices.exportProductsCsv).toHaveBeenCalledWith(expect.objectContaining({
      business_id: "biz-123",
      q: expect.objectContaining(filters),
    }));
    expect(window.URL.createObjectURL).toHaveBeenCalled();
    expect(sileo.success).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.any(String),
      })
    );
  });

  it("opens download CSV menu and calls exportProductsCsv to download all data", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    const downloadBtn = screen.getByTestId("download-products-csv-btn");
    await user.click(downloadBtn);

    const allDataOption = await screen.findByRole("menuitem", { name: "Descargar todos los datos" });
    expect(allDataOption).toHaveAccessibleDescription(menuHelp.download_all);

    await user.click(allDataOption);

    await waitFor(() => {
      expect(businessServices.exportProductsCsv).toHaveBeenCalledWith(
        expect.objectContaining({
          business_id: "biz-123",
        })
      );
    });
    expect(window.URL.createObjectURL).toHaveBeenCalled();
    expect(sileo.success).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.any(String),
      })
    );
  });

  it("shows warning toast when downloading current view with empty products", async () => {
    vi.mocked(businessServices.getProducts).mockImplementation(async () => ({
      data: [],
      meta: { total_items: 0, page: 1, limit: 25, total_pages: 0 },
    }));

    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.queryByText("Café de Especialidad 250g")).not.toBeInTheDocument();
    });

    const downloadBtn = screen.getByTestId("download-products-csv-btn");
    await user.click(downloadBtn);

    const currentViewOption = await screen.findByTestId("menu-download-current-view");
    await user.click(currentViewOption);

    expect(sileo.warning).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.any(String),
      })
    );
  });

  it("renders expand icon, price variation indicators, and toggles historical sub-row", async () => {
    mockProducts[0].previous_price_snapshot = mockProductLogs[1];
    mockProducts[1].previous_price_snapshot = mockProductLogs[3];
    vi.mocked(businessServices.getProductLogs).mockResolvedValue({
      data: mockProductLogs,
      meta: { total_items: 4, page: 1, limit: 100, total_pages: 1 },
    });

    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    // Check that price diff badges are rendered
    await waitFor(() => {
      expect(screen.getByTestId("price-diff-prod-1")).toBeInTheDocument();
    });
    expect(screen.getByTestId("price-diff-prod-1")).toHaveTextContent("+34%");
    expect(screen.getByTestId("price-diff-prod-2")).toBeInTheDocument();
    expect(screen.getByTestId("price-diff-prod-2")).toHaveTextContent("-22%");

    // Expand button should exist for prod-1
    const expandBtn = screen.getByTestId("expand-product-btn-prod-1");
    expect(expandBtn).toBeInTheDocument();

    // Initially historical row is not rendered
    expect(screen.queryByTestId("historical-row-prod-1")).not.toBeInTheDocument();

    // Click to expand
    await user.click(expandBtn);

    // Now historical row is visible
    await waitFor(() => {
      expect(screen.getByTestId("historical-row-prod-1")).toBeInTheDocument();
    });

    // Check historical values inside sub-row
    expect(screen.getByText("PROD-001-OLD")).toBeInTheDocument();
    expect(screen.getByText("Café de Especialidad 250g Antiguo")).toBeInTheDocument();
    expect(screen.getByText("Histórico")).toBeInTheDocument();
    expect(screen.getByText(/\$4[.,\s]?760/)).toBeInTheDocument();
    expect(screen.getByText(/\$6[.,\s]?188/)).toBeInTheDocument();

    // Click again to collapse
    await user.click(expandBtn);

    await waitFor(() => {
      expect(screen.queryByTestId("historical-row-prod-1")).not.toBeInTheDocument();
    });
  });

  it("offers increases and decreases as price filters and sends the selected variation", async () => {
    mockProducts[0].previous_price_snapshot = mockProductLogs[1];
    mockProducts[1].previous_price_snapshot = mockProductLogs[3];
    vi.mocked(businessServices.getProductLogs).mockResolvedValue({
      data: mockProductLogs,
      meta: { total_items: 4, page: 1, limit: 100, total_pages: 1 },
    });

    renderWithClient(<ProductsTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Café de Especialidad 250g")).toBeInTheDocument();
    });

    // Open filter modal
    const filterBtn = screen.getByRole("button", { name: /^abrir filtros/i });
    await user.click(filterBtn);

    await waitFor(() => {
      expect(screen.getByText("Filtros de productos")).toBeInTheDocument();
    });

    // Click on the price change selector
    const priceChangeSelect = screen.getByRole("button", { name: /Variación de precio/i });
    await user.click(priceChangeSelect);

    const options = within(await screen.findByRole("listbox"));
    expect(options.getAllByRole("option")).toHaveLength(2);
    expect(options.getByRole("option", { name: "Bajó de precio" })).toBeInTheDocument();
    const optionIncreased = options.getByRole("option", { name: "Subió de precio" });
    await user.click(optionIncreased);

    // Close select dropdown
    await user.keyboard("{Escape}");

    // Click on "Filtrar"
    const applyBtn = screen.getByRole("button", { name: /^filtrar$/i });
    await user.click(applyBtn);

    // Chip should be displayed
    await waitFor(() => {
      expect(screen.getByText(/Variación:\s*Subió de precio/i)).toBeInTheDocument();
    });

    // getProducts called with price_change_in: ["increased"]
    expect(businessServices.getProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        q: expect.objectContaining({
          price_change_in: ["increased"],
        }),
      })
    );
  });
  it("queries active records by default and restores that default after clearing filters", async () => {
    renderWithClient(<ProductsTab businessId="biz-123" />);
    await waitFor(() => expect(businessServices.getProducts).toHaveBeenCalledWith(expect.objectContaining({ q: expect.objectContaining({ is_active_eq: true }) })));
    await user.click(screen.getByRole("button", { name: /^abrir filtros/i }));
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(businessServices.getProducts).toHaveBeenLastCalledWith(expect.objectContaining({ q: expect.objectContaining({ is_active_eq: true }) }));
  });

  it("shows mobile product cards with the same historical comparison and edit target", async () => {
    mockMobile();
    mockProducts[0].previous_price_snapshot = mockProductLogs[1];
    mockProducts[1].previous_price_snapshot = mockProductLogs[3];
    vi.mocked(businessServices.getProductLogs).mockResolvedValue({ data: mockProductLogs, meta: { page: 1, limit: 100, total_items: mockProductLogs.length, total_pages: 1 } });
    renderWithClient(<ProductsTab businessId="biz-123" />);
    const card = await screen.findByRole("article", { name: "Café de Especialidad 250g" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    await user.click(await within(card).findByRole("button", { name: /histórico/i }));
    expect(await screen.findByRole("article", { name: /Histórico.*Antiguo/ })).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: /Acciones de/ }));
    expect(screen.getAllByRole("menuitem", { name: "Ver historial" })).toHaveLength(1);
    expect(screen.getAllByRole("menuitem", { name: "Actualizar otro producto" })).toHaveLength(1);
    const edit = screen.getByRole("menuitem", { name: "Actualizar" });
    expect(edit).toHaveAccessibleDescription(menuHelp.edit);
    await user.click(edit);
    expect(await screen.findByRole("textbox", { name: /^Nombre del Producto/ })).toHaveValue("Café de Especialidad 250g");
  });

});
