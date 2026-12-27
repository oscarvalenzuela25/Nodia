import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import ProvidersTab from "../../../../../../../modules/business/pages/BusinessDetail/components/ProvidersTab/ProvidersTab";
import * as businessServices from "../../../../../../../modules/business/infrastructure/services";
import type { ProviderEntity } from "../../../../../../../modules/business/infrastructure/types";
import { sileo } from "sileo";
import useAuthStore from "../../../../../../../store/authStore";
import i18n from "../../../../../../../translate";
import * as contactsLoader from "../../../../../../../modules/business/pages/BusinessDetail/components/ProvidersTab/loadProviderContacts";
import * as contactsModule from "../../../../../../../modules/business/pages/BusinessDetail/components/ProvidersTab/components/ProviderContacts";
import * as contactServices from "../../../../../../../modules/business/pages/BusinessDetail/components/ProvidersTab/components/ProviderContacts/infrastructure/services";

vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ProvidersTab/components/ProviderContacts/infrastructure/services", () => ({
  getContacts: vi.fn(), createContact: vi.fn(), updateContact: vi.fn(), toggleContact: vi.fn(),
}));

vi.mock("../../../../../../../modules/notifications/components/ProviderVisitPreference", () => ({
  default: () => null,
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
    sessionVersion: 0,
  }),
}));

vi.mock("../../../../../../../modules/business/infrastructure/services", () => ({
  getProviders: vi.fn(),
  createProvider: vi.fn(),
  updateProvider: vi.fn(),
  exportProvidersCsv: vi.fn(),
}));

const mockProviders: ProviderEntity[] = [
  {
    id: "prov-101",
    business_id: "biz-123",
    name: "Lácteos del Sur",
    use_ocr: true,
    tax: 19,
    visit_alarm_time: "10:15",
    fields: {
      code: { value: "COD_PROD", instructions: "Tomar código numérico" },
      cost_price: "VALOR_NETO",
      cost_price_tax: "VALOR_BRUTO",
      packages: { value: "BULTOS", instructions: "Solo números enteros" },
      units_per_package: "UNID_X_CAJA",
    },
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "prov-102",
    business_id: "biz-123",
    name: "Envases Modernos",
    use_ocr: false,
    tax: 10,
    fields: {},
    is_active: false,
    created_at: "2026-01-01T00:00:00Z",
  },
];

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });

let currentClient: QueryClient | undefined;
const renderWithClient = (ui: ReactElement) => {
  const queryClient = createTestQueryClient();
  currentClient = queryClient;
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};


const mockMobile = () => vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
  matches: query.includes("599.95"), media: query, onchange: null,
  addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
}));
afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  await currentClient?.cancelQueries();
  currentClient?.clear();
  currentClient = undefined;
  vi.restoreAllMocks();
});

describe("ProvidersTab Component", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(contactsLoader, "loadProviderContacts").mockResolvedValue(contactsModule);
    useAuthStore.setState({ token: "test-jwt", user: { id: "42", name: "Oscar Valenzuela" },
      sessionVersion: 0, sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 3600000 });
    vi.mocked(contactServices.getContacts).mockResolvedValue({ data: [], meta: { page: 1, limit: 25, total_items: 0, total_pages: 0 } });
    window.URL.createObjectURL = vi.fn(() => "blob:mock-url");
    window.URL.revokeObjectURL = vi.fn();
    vi.mocked(businessServices.exportProvidersCsv).mockResolvedValue("Name (name),Tax % (tax)\nLácteos,19");
    vi.mocked(businessServices.getProviders).mockResolvedValue({
      data: mockProviders,
      meta: { total_items: 2, page: 1, limit: 50, total_pages: 1 },
    });
  });

  it("places the activity filter before the search in the reading order", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    await screen.findByText("Lácteos del Sur");
    const filter = screen.getByRole("button", { name: "Abrir filtros" });
    const search = screen.getByRole("textbox", { name: "Buscar proveedores por nombre o ID..." });
    expect(filter.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ["Inactivo", false],
    ["Todos", undefined],
  ])("applies %s through the normalized select and clear restores active", async (label, active) => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    await screen.findByText("Lácteos del Sur");
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Estado de actividad" }));
    await user.click(screen.getByRole("option", { name: label }));
    await user.click(screen.getByRole("button", { name: "Filtrar" }));
    await waitFor(() => expect(businessServices.getProviders).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, q: expect.objectContaining({ is_active_eq: active }) }),
    ));
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    expect(screen.getByRole("button", { name: "Estado de actividad" })).toHaveTextContent(label);
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    await waitFor(() => expect(businessServices.getProviders).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, q: expect.objectContaining({ is_active_eq: true }) }),
    ));
  });

  it("opens only the selected provider's contacts on demand and returns to the provider list", async () => {
    let resolveContacts!: (module: typeof contactsModule) => void;
    const load = vi.mocked(contactsLoader.loadProviderContacts);
    load.mockImplementationOnce(() => new Promise((resolve) => { resolveContacts = resolve; }));
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    await screen.findByText("Lácteos del Sur");
    expect(load).not.toHaveBeenCalled();
    expect(contactServices.getContacts).not.toHaveBeenCalled();
    await user.click(screen.getByTestId("provider-contacts-prov-102"));
    expect(load).toHaveBeenCalledOnce();
    expect(contactServices.getContacts).not.toHaveBeenCalled();
    // Keep the actual chunk download and retry in browser QA.
    resolveContacts(contactsModule);
    await screen.findByRole("heading", { name: "Contactos de Envases Modernos" });
    expect(contactServices.getContacts).toHaveBeenCalledWith("prov-102", expect.objectContaining({ page: 1, limit: 25 }), expect.any(AbortSignal));
    await user.click(screen.getByRole("button", { name: "Volver a proveedores" }));
    expect(screen.getByText("Lácteos del Sur")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("provider-contacts-prov-102")).toHaveFocus());
  });

  // Deliberately keep the server-shaped numeric ID: this regression protects
  // the create/refetch/contact handoff rather than assuming UUID-shaped fixtures.
  const newlyCreatedProvider: ProviderEntity = { ...mockProviders[0], id: 101 as unknown as string,
    name: "Proveedor Nuevo", fields: {}, visit_alarm_time: "11:45" };

  const createProviderThroughForm = async () => {
    let created = false;
    vi.mocked(businessServices.getProviders).mockImplementation(async () => ({
      data: created ? [...mockProviders, newlyCreatedProvider] : mockProviders,
      meta: { total_items: created ? 3 : 2, page: 1, limit: 50, total_pages: 1 },
    }));
    vi.mocked(businessServices.createProvider).mockImplementation(async () => {
      created = true;
      return newlyCreatedProvider;
    });
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    await screen.findByText("Lácteos del Sur");
    await user.click(screen.getByTestId("manage-providers-btn"));
    await user.click(screen.getByTestId("add-single-provider-menu-item"));
    await user.type(screen.getByRole("textbox", { name: /Nombre de Empresa \/ Proveedor/ }), newlyCreatedProvider.name);
    await user.type(screen.getByRole("textbox", { name: "Hora de alarma de visitas" }), "11:45");
    await user.click(screen.getByTestId("save-provider-btn"));
    await screen.findByText(newlyCreatedProvider.name);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(businessServices.createProvider).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      business_id: "biz-123", name: newlyCreatedProvider.name, tax: 19, is_active: true,
      visit_alarm_time: "11:45",
    }));
    expect(vi.mocked(businessServices.getProviders).mock.calls.length).toBeGreaterThanOrEqual(2);
  };

  it("opens the empty contacts panel after creating and refetching a provider with a numeric server ID", async () => {
    await createProviderThroughForm();
    expect(contactServices.getContacts).not.toHaveBeenCalled();
    await user.click(screen.getByTestId("provider-contacts-101"));
    await screen.findByRole("heading", { name: "Contactos de Proveedor Nuevo" });
    expect(await screen.findByText("Este proveedor aún no tiene contactos")).toBeInTheDocument();
    expect(contactServices.getContacts).toHaveBeenCalledWith(101, expect.objectContaining({ page: 1, limit: 25 }), expect.any(AbortSignal));
    expect(businessServices.createProvider).toHaveBeenCalledOnce();
  });

  it("keeps the provider list and search after a contacts chunk failure, then retries without recreating the supplier", async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    await createProviderThroughForm();
    const search = screen.getByPlaceholderText("Buscar proveedores por nombre o ID...");
    await user.click(search);
    expect(search).toHaveFocus();
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(search).toHaveFocus();
    vi.useRealTimers();
    await user.paste("Proveedor");
    await waitFor(() => expect(businessServices.getProviders).toHaveBeenLastCalledWith(expect.objectContaining({
      q: expect.objectContaining({ search: "Proveedor" }),
    })));
    const opening = vi.mocked(contactsLoader.loadProviderContacts).mockRejectedValueOnce(new Error("synthetic chunk 404"));
    await user.click(screen.getByTestId("provider-contacts-101"));
    expect(await screen.findByRole("alert")).toHaveTextContent(i18n.t("provider_contacts:load_error"));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Proveedor Nuevo")).toBeInTheDocument();
    expect(search).toHaveValue("Proveedor");
    expect(contactServices.getContacts).not.toHaveBeenCalled();
    expect(screen.queryByText("Contactos de Proveedor Nuevo")).not.toBeInTheDocument();
    expect(sileo.error).toHaveBeenCalledExactlyOnceWith({ title: i18n.t("provider_contacts:load_error") });
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByRole("heading", { name: "Contactos de Proveedor Nuevo" });
    expect(await screen.findByText("Este proveedor aún no tiene contactos")).toBeInTheDocument();
    expect(contactServices.getContacts).toHaveBeenCalledWith(101, expect.objectContaining({ page: 1, limit: 25 }), expect.any(AbortSignal));
    expect(opening).toHaveBeenCalledTimes(2);
    expect(businessServices.createProvider).toHaveBeenCalledOnce();
    expect(sileo.error).toHaveBeenCalledOnce();
  });

  it("puts activity beside the provider name and preserves tax and invoice mappings", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Lácteos del Sur")).toBeInTheDocument();
    });

    // Header columns
    expect(screen.getByText("ID")).toBeInTheDocument();
    expect(screen.getByText("Nombre de Empresa / Proveedor")).toBeInTheDocument();
    expect(screen.getByText("Impuesto (%)")).toBeInTheDocument();
    expect(screen.getByText("Campos / Información")).toBeInTheDocument();
    expect(screen.getByText("Acciones")).toBeInTheDocument();
    const identity = within(screen.getByTestId("provider-row-prov-101")).getByRole("heading", { name: "Lácteos del Sur" }).closest("td");
    expect(identity).toHaveTextContent("Activo");

    // Provider 1: has ID, tax chip, and 5 structured lines
    expect(screen.getByText("prov-101")).toBeInTheDocument();
    expect(screen.getByTestId("provider-tax-chip-prov-101")).toHaveTextContent("19%");
    expect(screen.getByTestId("provider-field-code-prov-101")).toHaveTextContent(
      "Código: COD_PROD"
    );
    expect(
      screen.getByTestId("provider-field-code-prov-101-instructions")
    ).toBeInTheDocument();
    expect(screen.getByTestId("provider-field-cost-price-prov-101")).toHaveTextContent(
      "Costo base sin impuestos: VALOR_NETO"
    );
    expect(screen.getByTestId("provider-field-cost-price-tax-prov-101")).toHaveTextContent(
      "Costo base con impuestos: VALOR_BRUTO"
    );
    expect(screen.getByTestId("provider-field-packages-prov-101")).toHaveTextContent(
      "Cajas / Bultos: BULTOS"
    );
    expect(
      screen.getByTestId("provider-field-packages-prov-101-instructions")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("provider-field-units-per-package-prov-101")
    ).toHaveTextContent("Unidades por caja: UNID_X_CAJA");

    // A supplier without OCR keeps its ordinary data and no invoice mapping rows.
    expect(screen.getByText("prov-102")).toBeInTheDocument();
    expect(screen.getByTestId("provider-tax-chip-prov-102")).toHaveTextContent("10%");
    for (const key of ["code", "cost-price", "cost-price-tax", "packages", "units-per-package"]) {
      expect(screen.queryByTestId(`provider-field-${key}-prov-102`)).not.toBeInTheDocument();
    }
  });

  it("opens 3-dots action menu with Editar and Desactivar options for active provider", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByTestId("provider-actions-btn-prov-101")).toBeInTheDocument();
    });

    // Click 3-dots menu for prov-101
    await user.click(screen.getByTestId("provider-actions-btn-prov-101"));

    expect(screen.getByTestId("menu-item-edit-provider")).toBeInTheDocument();
    expect(screen.getByTestId("menu-item-toggle-provider")).toHaveTextContent(/desactivar/i);
  });

  it("opens 3-dots action menu with Activar option for inactive provider", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByTestId("provider-actions-btn-prov-102")).toBeInTheDocument();
    });

    // Click 3-dots menu for prov-102
    await user.click(screen.getByTestId("provider-actions-btn-prov-102"));

    expect(screen.getByTestId("menu-item-edit-provider")).toBeInTheDocument();
    expect(screen.getByTestId("menu-item-toggle-provider")).toHaveTextContent(/activar/i);
  });

  it("opens confirm dialog when clicking Desactivar and calls updateProvider on confirmation", async () => {
    vi.mocked(businessServices.updateProvider).mockResolvedValueOnce({
      ...mockProviders[0],
      is_active: false,
    });

    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByTestId("provider-actions-btn-prov-101")).toBeInTheDocument();
    });

    await user.click(screen.getByTestId("provider-actions-btn-prov-101"));
    await user.click(screen.getByTestId("menu-item-toggle-provider"));

    // ConfirmDialog opens
    expect(screen.getByText("¿Desactivar proveedor?")).toBeInTheDocument();

    // Confirm
    const confirmBtn = screen.getByRole("button", { name: /desactivar/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(businessServices.updateProvider).toHaveBeenCalledWith("prov-101", {
        is_active: false,
      });
    });
  });

  it("returns focus to the provider actions after cancelling activity with Escape", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    const actions = await screen.findByTestId("provider-actions-btn-prov-101");
    await user.click(actions);
    await user.click(screen.getByTestId("menu-item-toggle-provider"));
    expect(await screen.findByRole("dialog")).toBeVisible();

    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(actions).toHaveFocus();
    expect(businessServices.updateProvider).not.toHaveBeenCalled();
  });

  it("loads the current alarm and retries clearing it without losing the draft after a failed edit", async () => {
    vi.mocked(businessServices.updateProvider)
      .mockRejectedValueOnce(new Error("synthetic update failure"))
      .mockResolvedValueOnce({ ...mockProviders[0], visit_alarm_time: null });
    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByTestId("provider-actions-btn-prov-101")).toBeInTheDocument();
    });

    await user.click(screen.getByTestId("provider-actions-btn-prov-101"));
    await user.click(screen.getByTestId("menu-item-edit-provider"));

    expect(screen.getByText("Editar Proveedor")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Lácteos del Sur")).toBeInTheDocument();
    expect(screen.getByDisplayValue("COD_PROD")).toBeInTheDocument();
    expect(screen.getByDisplayValue("VALOR_NETO")).toBeInTheDocument();
    expect(screen.getByDisplayValue("VALOR_BRUTO")).toBeInTheDocument();

    const alarm = screen.getByRole("textbox", { name: "Hora de alarma de visitas" });
    expect(alarm).toHaveValue("10:15");
    await user.clear(alarm);
    await user.click(screen.getByTestId("save-provider-btn"));

    await waitFor(() => expect(sileo.error).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(alarm).toHaveValue("");
    const update = expect.objectContaining({ visit_alarm_time: null });
    expect(businessServices.updateProvider).toHaveBeenNthCalledWith(1, "prov-101", update);

    await user.click(screen.getByTestId("save-provider-btn"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(businessServices.updateProvider).toHaveBeenNthCalledWith(2, "prov-101", update);
  });

  it("paginates providers table with 50 rows per page by default and allows changing page", async () => {
    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({
      data: mockProviders,
      meta: { total_items: 120, page: 1, limit: 50, total_pages: 3 },
    });

    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Lácteos del Sur")).toBeInTheDocument();
    });

    expect(businessServices.getProviders).toHaveBeenCalledWith({
      page: 1,
      limit: 50,
      q: {
        business_id_eq: "biz-123",
        search: undefined,
        is_active_eq: true,
        s: "created_at desc",
      },
    });

    // Verify pagination controls
    expect(screen.getByText(/1[–-]50\s+(de|of)\s+120/i)).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();

    // Click next page
    const nextPageBtn = screen.getByRole("button", { name: /siguiente|next/i });
    expect(nextPageBtn).toBeEnabled();

    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({
      data: mockProviders,
      meta: { total_items: 120, page: 2, limit: 50, total_pages: 3 },
    });

    await user.click(nextPageBtn);

    await waitFor(() => {
      expect(businessServices.getProviders).toHaveBeenCalledWith({
        page: 2,
        limit: 50,
        q: {
          business_id_eq: "biz-123",
          search: undefined,
          is_active_eq: true,
          s: "created_at desc",
        },
      });
    });
  });

  it("pastes a full supplier ID as text and searches within the current business and activity filter", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    await screen.findByText("Lácteos del Sur");
    const search = screen.getByPlaceholderText("Buscar proveedores por nombre o ID...");
    await user.click(search);
    await user.paste("9007199254740993");
    await waitFor(() => expect(businessServices.getProviders).toHaveBeenLastCalledWith({
      page: 1, limit: 50,
      q: { business_id_eq: "biz-123", search: "9007199254740993", is_active_eq: true, s: "created_at desc" },
    }));
  });

  it("downloads current view from the server with exact visible IDs and contacts", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Lácteos del Sur")).toBeInTheDocument();
    });

    const downloadBtn = screen.getByTestId("download-providers-csv-btn");
    await user.click(downloadBtn);

    const currentViewOption = await screen.findByTestId("menu-download-current-view-providers");
    expect(currentViewOption).toBeInTheDocument();

    await user.click(currentViewOption);

    await waitFor(() => expect(businessServices.exportProvidersCsv).toHaveBeenCalledWith(expect.objectContaining({business_id:'biz-123',ids:['prov-101','prov-102']})));

    expect(window.URL.createObjectURL).toHaveBeenCalled();
    expect(sileo.success).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.any(String),
      })
    );
  });

  it("opens download CSV menu and calls exportProvidersCsv to download all data", async () => {
    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.getByText("Lácteos del Sur")).toBeInTheDocument();
    });

    const downloadBtn = screen.getByTestId("download-providers-csv-btn");
    await user.click(downloadBtn);

    const allDataOption = await screen.findByTestId("menu-download-all-providers");
    expect(allDataOption).toBeInTheDocument();

    await user.click(allDataOption);

    await waitFor(() => {
      expect(businessServices.exportProvidersCsv).toHaveBeenCalledWith(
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

  it("shows warning toast when downloading current view with empty providers", async () => {
    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({
      data: [],
      meta: { total_items: 0, page: 1, limit: 50, total_pages: 0 },
    });

    renderWithClient(<ProvidersTab businessId="biz-123" />);

    await waitFor(() => {
      expect(screen.queryByText("Lácteos del Sur")).not.toBeInTheDocument();
    });

    const downloadBtn = screen.getByTestId("download-providers-csv-btn");
    await user.click(downloadBtn);

    const currentViewOption = await screen.findByTestId("menu-download-current-view-providers");
    await user.click(currentViewOption);

    expect(sileo.warning).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.any(String),
      })
    );
  });
  it("shows mobile cards and paginates the existing remote query without fetching contacts", async () => {
    mockMobile();
    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({ data: [mockProviders[0]], meta: { page: 1, limit: 50, total_items: 51, total_pages: 2 } });
    renderWithClient(<ProvidersTab businessId="biz-123" />);
    expect(await screen.findByRole("article", { name: mockProviders[0].name })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(contactServices.getContacts).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /siguiente|next page/i }));
    await waitFor(() => expect(businessServices.getProviders).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 50, q: expect.objectContaining({ is_active_eq: true }) })));
  });

});
