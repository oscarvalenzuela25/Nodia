import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactElement } from "react";
import {
  ProductInvoiceImport,
  validateInvoiceRow,
  validateInvoiceRows,
  mapExtractedItemsToRows,
  calculatePriceDiff,
} from "../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport";
import * as businessServices from "../../../../../../../modules/business/infrastructure/services";
import * as cashServices from "../../../../../../../modules/business/infrastructure/cashServices";
import * as manualDrafts from "../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceDrafts";
import useAuthStore from "../../../../../../../store/authStore";
import { reserveObservation } from "../../../../../../../modules/business/components/AnalysisConsole/infrastructure/services";
import i18n from "../../../../../../../translate";
import { sileo } from "sileo";
vi.mock("../../../../../../../modules/business/components/AnalysisConsole/infrastructure/services", () => ({
  reserveObservation: vi.fn(async () => ({ version: 1, id: crypto.randomUUID() })),
  readObservation: vi.fn(async (id: string) => ({ version: 1, id, state: 'succeeded', identity: null, events: [], lastSequence: 0, gap: false })),
}));
import useGeneralSettingsStore from "../../../../../../../store/generalSettings/generalSettingsStore";
import type {
  ProductEntity,
  ExtractedInvoiceItem,
  InvoiceSelectableModelsParams,
  ProductLogEntity,
} from "../../../../../../../modules/business/infrastructure/types";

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
    sessionVersion: useAuthStore.getState().sessionVersion,
  }),
}));

vi.mock("../../../../../../../modules/business/infrastructure/cashServices", async (importOriginal) => ({
  ...await importOriginal<typeof cashServices>(),
  sendCashMutation: vi.fn(),
  getCashReceipt: vi.fn(),
  getCashCategories: vi.fn(),
  getCashCategory: vi.fn(),
}));
vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceDrafts",
  async importOriginal => ({
    ...await importOriginal<typeof manualDrafts>(),
    createInvoiceDraft: vi.fn(),
    updateInvoiceDraft: vi.fn(),
    removeInvoiceDraft: vi.fn(),
    loadInvoiceDraft: vi.fn(),
    useInvoiceDrafts: vi.fn(),
  }));

vi.mock("../../../../../../../modules/business/infrastructure/services", () => ({
  getInvoiceDraftProvider: vi.fn(async (id: string) => ({
    id, name: "Distribuidora Central", business_id: "c57dba66-9717-44b9-a9d1-0daf5378cad5",
    is_active: true, use_ocr: true,
  })),
  getProviders: vi.fn().mockResolvedValue({
    data: [
      { id: "prov-1", name: "Distribuidora Central", business_id: "biz-123", tax: 19 },
    ],
    meta: { total_items: 1 },
  }),
  getProducts: vi.fn().mockResolvedValue({
    data: [
      {
        id: "prod-existing-1",
        business_id: "biz-123",
        code: "SKU-EXISTING",
        name: "Producto Existente",
        alias: "Alias existente",
        version: 1,
        cost_price: 5000,
        cost_price_tax: 950,
        sale_price: 7000,
        stock: 10,
        is_active: true,
      },
    ],
    meta: { total_items: 1 },
  }),
  getProductLogs: vi.fn().mockResolvedValue({
    data: [],
    meta: { total_items: 0 },
  }),
  analyzeInvoice: vi.fn(),
  // Synthetic observations for this integration suite; no provider calls.
  getInvoiceSelectableModels: vi.fn(async ({ provider_id, mode }: InvoiceSelectableModelsParams) => [{
    providerId: provider_id, mode, models_source: "provider",
    models: ["model-current", "model-secondary", "synthetic-selected-model", "synthetic-exact-model", "synthetic-closure-model",
      "synthetic-cancel-model", "gemini-3.8-flash", "mistral-large-latest", "account-model", "gemini-2.5-pro", "gpt-4o",
      "synthetic-agentic-model", "synthetic-api-model", "synthetic-alternative-model"].map(id => ({
      id, name: id, displayName: id, inputModalities: ["image"], supportedReasoningEfforts: ["low", "medium", "high"],
    })),
  }]),
  verifyIaProviders: vi.fn().mockResolvedValue([{ id: "ai-primary", key: "gemini", name: "Google Gemini", mode: "agentic", is_active: true, can_use_model: true, is_default: true, use_agentic: true, default_mode: "agentic", fields: { selected_model: "model-current" } }, { id: "ai-secondary", key: "gemini", name: "Gemini Secundario", mode: "agentic", is_active: true, can_use_model: true, use_agentic: true, default_mode: "agentic", fields: { selected_model: "model-secondary" } }]),
  createInvoiceWithFile: vi.fn(),
  bulkCreateProducts: vi.fn(),
  bulkUpdateProducts: vi.fn(),
}));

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

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
};
const syntheticAnalysis = (code: string, itemCode = "SYNTHETIC-NEW") => ({ business_id: "biz-123", provider_id: "prov-1", code, total_amount: 119,
  data: { items: [{ code: itemCode, name: `Synthetic ${itemCode}`, quantity: 1, cost_price: 100, cost_price_tax: 119 }] } });

describe("ProductInvoiceImport Helpers", () => {
  describe("validateInvoiceRow", () => {
    it("returns errors when required fields are missing or numbers are negative", () => {
      const result = validateInvoiceRow({
        code: "",
        name: "",
        cost_price: -100,
        cost_price_tax: -19,
        sale_price: -200,
        quantity: -1,
      });

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Código es requerido");
      expect(result.errors).toContain("Nombre es requerido");
      expect(result.errors).toContain("Costo debe ser un importe entero CLP válido");
    });

    it("returns valid when all fields satisfy business rules", () => {
      const result = validateInvoiceRow({
        code: "SKU-TEST-1",
        name: "Mouse Gamer RGB",
        alias: "Mouse comercial",
        alias_reviewed: true,
        cost_price: 15000,
        cost_price_tax: 2850,
        sale_price: 19500,
        quantity: 25,
      });

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("calculatePriceDiff", () => {
    it("returns null when currentSale or historicalSale is missing, zero or equal", () => {
      expect(calculatePriceDiff(0, 5000)).toBeNull();
      expect(calculatePriceDiff(5000, 0)).toBeNull();
      expect(calculatePriceDiff(5000, undefined)).toBeNull();
      expect(calculatePriceDiff(5000, 5000)).toBeNull();
    });

    it("calculates truncated positive percentage difference when price increased", () => {
      // (11590 - 10000) / 10000 = 15.9% -> truncated without decimals = 15%
      const result = calculatePriceDiff(11590, 10000);
      expect(result).toEqual({
        diff: 1590,
        percent: 15,
        isIncrease: true,
      });
    });

    it("calculates truncated negative percentage difference when price decreased", () => {
      // (9200 - 10000) / 10000 = -8.0% -> truncated without decimals = 8%
      const result = calculatePriceDiff(9200, 10000);
      expect(result).toEqual({
        diff: -800,
        percent: 8,
        isIncrease: false,
      });
    });
  });

  describe("mapExtractedItemsToRows", () => {
    const existingProducts: ProductEntity[] = [
      {
        id: "prod-existing-1",
        business_id: "biz-123",
        code: "SKU-EXISTING",
        name: "Producto Existente",
        alias: "Alias existente",
        version: 1,
        cost_price: 5000,
        cost_price_tax: 950,
        sale_price: 7000,
        stock: 10,
        is_active: true,
      },
    ];

    it("matches existing products by code and sorts invalid rows strictly to the top", () => {
      const items: ExtractedInvoiceItem[] = [
        {
          code: "SKU-EXISTING",
          name: "Producto Existente Factura",
          quantity: 20,
          unit_price: 5500,
          total_price: 110000,
        },
        {
          code: "", // Missing code -> Invalid row!
          name: "Item Sin Codigo",
          quantity: 5,
          unit_price: 2000,
          total_price: 10000,
        },
        {
          code: "SKU-BRAND-NEW",
          name: "Nuevo Producto",
          quantity: 15,
          unit_price: 8000,
          total_price: 120000,
        },
      ];

      const rows = mapExtractedItemsToRows(items, existingProducts);

      expect(rows).toHaveLength(3);

      // Row at index 0 MUST be the invalid one!
      expect(rows[0].isValid).toBe(false);
      expect(rows[0].name).toBe("Item Sin Codigo");
      expect(rows[0].errors).toContain("Código es requerido");

      // Followed by valid rows
      expect(rows[1].isValid).toBe(true);
      expect(rows[2].isValid).toBe(true);

      // Check existing product matching
      const existingMatch = rows.find((r) => r.code === "SKU-EXISTING");
      expect(existingMatch).toBeDefined();
      expect(existingMatch?.id).toBe("prod-existing-1");
      expect(existingMatch?.isUpdate).toBe(true);
      expect(existingMatch?.cost_price).toBe(5500);
      expect(existingMatch?.quantity).toBe(20);

      // Check new product
      const newMatch = rows.find((r) => r.code === "SKU-BRAND-NEW");
      expect(newMatch).toBeDefined();
      expect(newMatch?.id).toBeUndefined();
      expect(newMatch?.isUpdate).toBe(false);
    });

    it("derives missing net cost from gross cost and supplier tax", () => {
      const items: ExtractedInvoiceItem[] = [
        {
          code: "SKU-TAX-ONLY",
          name: "Producto Solo Con Impuesto",
          quantity: 10,
          cost_price_tax: 5950,
          cost_price: null,
          total_price: 59500,
        },
      ];

      const rows = mapExtractedItemsToRows(items, []);
      expect(rows).toHaveLength(1);
      expect(rows[0].code).toBe("SKU-TAX-ONLY");
      expect(rows[0].cost_price).toBe(5000);
      expect(rows[0].cost_price_tax).toBe(5950);
      expect(rows[0].sale_price).toBe(7740);
    });

    it("derives missing gross cost from net cost and supplier tax", () => {
      const items: ExtractedInvoiceItem[] = [
        {
          code: "SKU-NET-ONLY",
          name: "Producto Solo Con Neto",
          quantity: 10,
          cost_price: 5000,
          cost_price_tax: null,
          total_price: 50000,
        },
      ];

      const rows = mapExtractedItemsToRows(items, []);
      expect(rows).toHaveLength(1);
      expect(rows[0].code).toBe("SKU-NET-ONLY");
      expect(rows[0].cost_price).toBe(5000);
      expect(rows[0].cost_price_tax).toBe(5950);
      expect(rows[0].sale_price).toBe(7740);
    });

    it("leaves missing extracted costs invalid for manual review", () => {
      const items: ExtractedInvoiceItem[] = [
        {
          code: "SKU-CODE-ONLY",
          name: "Producto Solo Con Código",
          quantity: 1,
          cost_price: null,
          cost_price_tax: null,
          total_price: null,
        },
      ];

      const rows = mapExtractedItemsToRows(items, []);
      expect(rows).toHaveLength(1);
      expect(rows[0].code).toBe("SKU-CODE-ONLY");
      expect(rows[0].cost_price).toBeNaN();
      expect(rows[0].cost_price_tax).toBeNaN();
      expect(rows[0].sale_price).toBeNaN();
      expect(rows[0].isValid).toBe(false);
    });

    it("preserves historical information and compares the default 30 percent sale price", () => {
      const items: ExtractedInvoiceItem[] = [
        {
          code: "SKU-HIST",
          name: "Producto Con Historico",
          quantity: 5,
          unit_price: 10000,
          total_price: 50000,
        },
      ];

      const historicalLogs: ProductLogEntity[] = [
        {
          id: "log-1",
          product_id: "prod-hist-1",
          code: "SKU-HIST",
          name: "Producto Antiguo",
          cost_price: 7000,
          cost_price_tax: 8330,
          sale_price: 12495,
          stock: 8,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ];

      const rows = mapExtractedItemsToRows(items, [], historicalLogs);
      expect(rows).toHaveLength(1);
      expect(rows[0].cost_price_tax).toBe(11900);
      expect(rows[0].sale_price).toBe(15470);
      expect(rows[0].historicalProduct?.sale_price).toBe(12495);
      expect(rows[0].priceDiff).toMatchObject({ isIncrease: true, percent: 23 });
      // Initial lock state is false
      expect(rows[0].isLocked).toBe(false);
    });

    it("handles full extraction under backend criteria where both cost_price and cost_price_tax are filled", () => {
      const items: ExtractedInvoiceItem[] = [
        {
          code: "SKU-FULL",
          name: "Producto Completo",
          quantity: 5,
          cost_price: 4000,
          cost_price_tax: 4760,
          total_price: 23800,
        },
      ];

      const rows = mapExtractedItemsToRows(items, []);
      expect(rows).toHaveLength(1);
      expect(rows[0].code).toBe("SKU-FULL");
      expect(rows[0].cost_price).toBe(4000);
      expect(rows[0].cost_price_tax).toBe(4760);
      expect(rows[0].sale_price).toBe(6190);
      expect(rows[0].isValid).toBe(true);
    });
  });
});

describe("ProductInvoiceImport Component", () => {
  const user = userEvent.setup();
  const mockOnCancel = vi.fn();
  const mockOnSuccess = vi.fn();
  const cashBusinessId = "c57dba66-9717-44b9-a9d1-0daf5378cad5";
  const cashCategory = {
    id: "19", business_id: cashBusinessId, name: "Compra mayorista", description: "Facturas",
    version: 1, is_active: true, created_at: "2026-11-17T00:00:00.000Z", updated_at: "2026-11-17T00:00:00.000Z",
  };
  const cashPage = { total_items: 1, total_pages: 1, page: 1, limit: 50 };
  const setupCashBusiness = () => {
    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({
      data: [{ id: "8", name: "Distribuidora Central", business_id: cashBusinessId, tax: 19, use_ocr: true, is_active: true, created_at: "" }],
      meta: cashPage,
    });
  };
  const mockConfirmation = () => vi.mocked(cashServices.sendCashMutation).mockImplementationOnce(async (_, request_key) => ({
    status: "committed", request_key, operation: "ocr_product_save",
    result: { product_id: "21", draft: null },
  }));

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cashServices.sendCashMutation).mockReset();
    vi.mocked(cashServices.getCashReceipt).mockReset();
    vi.mocked(manualDrafts.useInvoiceDrafts).mockReturnValue({
      data: { items: [], total: 0 }, isLoading: false, isFetching: false, isError: false,
    } as unknown as ReturnType<typeof manualDrafts.useInvoiceDrafts>);
    useAuthStore.setState(state => ({ sessionVersion: state.sessionVersion + 1 }));
    useAuthStore.getState().login({ token: "synthetic-test-token", user: { id: "42", name: "Synthetic operator" }, expiresAt: Date.now() + 300_000 });
    vi.mocked(cashServices.getCashCategories).mockResolvedValue({ data: [cashCategory], meta: cashPage });
    vi.mocked(reserveObservation).mockReset().mockImplementation(async () => ({ version: 1, id: crypto.randomUUID() }));
    vi.mocked(businessServices.getProviders).mockResolvedValue({ data: [{ id: "prov-1", name: "Distribuidora Central", business_id: "biz-123", tax: 19, use_ocr: true, is_active: true, created_at: "" }], meta: { total_items: 1, total_pages: 1, page: 1, limit: 50 } });
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    useGeneralSettingsStore.setState({
      isLoaded: false,
    });
  });

  const waitForDraftReady = async () => {
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  };
  const rowSave = (index = 0) => within(screen.getByTestId(`invoice-row-${index}`)).queryByRole("button", { name: /^Guardar producto / });
  const confirmSave = async (index = 0) => {
    await waitFor(() => expect(rowSave(index)).toBeEnabled());
    await user.click(rowSave(index)!);
    const dialog = within(await screen.findByRole("dialog", { name: "Guardar producto" }));
    await user.click(dialog.getByRole("button", { name: "Guardar producto" }));
    return dialog;
  };
  const closeSave = async () => {
    const dialog = within(await screen.findByRole("dialog", { name: "Guardar producto" }));
    await user.click(dialog.getByRole("button", { name: "Cancelar" }));
    await waitForDraftReady();
  };
  const editName = async (name: string) => {
    await user.click(await screen.findByTestId("invoice-row-actions-0"));
    await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));
    const form = within(await screen.findByRole("dialog"));
    fireEvent.change(form.getByRole("textbox", { name: /Nombre del Producto/i }), { target: { value: name } });
    await user.click(form.getByTestId("save-row-edit"));
    await waitForDraftReady();
  };
  const aiSelectionTrigger = () => screen.getByRole("button", { name: "Configuración de IA" });
  const openAiSelection = async () => {
    await waitFor(() => expect(aiSelectionTrigger()).toBeEnabled());
    await user.click(aiSelectionTrigger());
    return screen.getByRole("dialog", { name: "Configuración de IA" });
  };
  const closeAiSelection = async () => {
    const close = within(screen.getByRole("dialog", { name: "Configuración de IA" })).getByRole("button", { name: "Cerrar" });
    await waitFor(() => expect(close).toBeEnabled());
    await user.click(close);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Configuración de IA" })).not.toBeInTheDocument());
  };

  const selectProvider = async () => {
    const trigger = screen.getByRole("button", { name: /Proveedor vinculado/i });
    await waitFor(() => expect(trigger).toHaveAttribute("aria-disabled", "false"));
    await user.click(trigger);
    const option = await screen.findByRole("option", { name: "Distribuidora Central" });
    await user.click(option);
    await waitFor(() => expect(screen.getByTestId("invoice-file-input")).toBeEnabled());
  };

  it("identifies the affected row and the catalog provider after a concurrent barcode rejection", async () => {
    setupCashBusiness();
    const barcodeOwner: ProductEntity = {
      id: "27", business_id: cashBusinessId, code: "KNOWN", name: "Producto del catálogo", alias: "Catálogo",
      provider_id: "9007199254740993", barcode: "001234", cost_price: 100, cost_price_tax: 119, sale_price: 150,
      stock: 0, is_active: false, version: 1,
    };
    vi.mocked(businessServices.getProducts)
      .mockResolvedValueOnce({ data: [], meta: cashPage })
      .mockResolvedValueOnce({ data: [barcodeOwner], meta: cashPage });
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("BARCODE-CONFLICT"));
    vi.mocked(cashServices.sendCashMutation).mockRejectedValueOnce({
      isAxiosError: true, response: { status: 409, data: { message: "product:barcode_conflict" } },
    });
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "barcode.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    const editBarcode = async (barcode: string) => {
      await user.click(await screen.findByTestId("invoice-row-actions-0"));
      await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));
      const form = within(await screen.findByRole("dialog"));
      fireEvent.change(form.getByRole("textbox", { name: "Código de barras" }), { target: { value: barcode } });
      await user.click(form.getByTestId("save-row-edit"));
      await waitForDraftReady();
    };
    await editBarcode("001234");
    await confirmSave();
    expect(await screen.findByText(/Producto del catálogo.*9007199254740993/)).toBeVisible();
    expect(screen.getByText(/Fila 1.*001234/)).toBeVisible();
    expect(screen.getByTestId("error-dot-0")).toBeVisible();
    expect(rowSave()).toBeNull();
    expect(cashServices.sendCashMutation).toHaveBeenCalledOnce();

    await closeSave();
    await user.click(screen.getByRole("button", { name: "Ir a fila 1" }));
    expect(screen.getByTestId("invoice-row-0")).toHaveFocus();
    expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: "start", inline: "start" });

    await user.click(screen.getByTestId("fix-row-0"));
    const editor = within(await screen.findByRole("dialog"));
    const barcode = editor.getByRole("textbox", { name: "Código de barras" });
    await waitFor(() => expect(barcode).toHaveFocus());
    fireEvent.change(barcode, { target: { value: "001235" } });
    await user.click(editor.getByTestId("save-row-edit"));
    await waitFor(() => expect(rowSave()).toBeEnabled());
    expect(screen.queryByText(/Producto del catálogo.*9007199254740993/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ir a fila 1" })).not.toBeInTheDocument();
  });

  it("keeps the manual draft name on failure, updates only changed reviews, and requires confirmation to delete", async () => {
    const draft: manualDrafts.InvoiceDraftMeta = {
      id: "db66994b-6aaa-4dc7-82ab-7590aa22db68",
      name: "Avance semanal", version: 1, updated_at: "2026-12-16T12:00:00Z",
      provider_name: "Distribuidora Central", folio: "DRAFT-MANUAL", product_count: 1, file_name: "manual.pdf", mime_type: "application/pdf",
    };
    vi.mocked(manualDrafts.createInvoiceDraft).mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(draft);
    vi.mocked(manualDrafts.updateInvoiceDraft).mockResolvedValueOnce({ ...draft, version: 2 });
    vi.mocked(manualDrafts.removeInvoiceDraft).mockResolvedValueOnce(undefined);
    vi.mocked(manualDrafts.useInvoiceDrafts).mockReturnValue({
      data: { items: [{ ...draft, version: 2 }], total: 1 }, isLoading: false, isFetching: false, isError: false,
    } as unknown as ReturnType<typeof manualDrafts.useInvoiceDrafts>);
    setupCashBusiness();
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("DRAFT-MANUAL"));
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic"], "manual.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    await user.click(await screen.findByRole("button", { name: "Guardar borrador" }));
    const nameDialog = within(await screen.findByRole("dialog", { name: "Guardar borrador" }));
    fireEvent.change(nameDialog.getByRole("textbox", { name: /Nombre del borrador/i }), { target: { value: draft.name } });
    await user.click(nameDialog.getByRole("button", { name: "Guardar borrador" }));
    await waitFor(() => expect(nameDialog.getByRole("button", { name: "Guardar borrador" })).toBeEnabled());
    expect(nameDialog.getByDisplayValue(draft.name)).toBeVisible();
    await user.click(nameDialog.getByRole("button", { name: "Guardar borrador" }));
    const update = await screen.findByRole("button", { name: "Actualizar borrador" });
    expect(update).toBeDisabled();
    expect(manualDrafts.createInvoiceDraft).toHaveBeenCalledTimes(2);
    expect(vi.mocked(manualDrafts.createInvoiceDraft).mock.calls[1][1])
      .toMatchObject({ requestKey: vi.mocked(manualDrafts.createInvoiceDraft).mock.calls[0][1].requestKey, file });

    await user.click(within(screen.getByText(draft.name).closest('[role="status"]') as HTMLElement).getByRole("button"));
    expect(screen.queryByText(draft.name)).not.toBeInTheDocument();
    const stock = within(screen.getByTestId("invoice-row-0")).getByRole("textbox", { name: i18n.t("business:ocr_stock_amount") });
    await user.click(within(screen.getByTestId("invoice-row-0")).getByRole("button", { name: /Sumar al stock/ }));
    expect(update).toBeEnabled();
    await user.click(within(screen.getByTestId("invoice-row-0")).getByRole("button", { name: /Reemplazar el stock/ }));
    expect(update).toBeDisabled();
    fireEvent.change(stock, { target: { value: "3" } });
    await user.click(update);
    await waitFor(() => expect(update).toBeDisabled());
    expect(manualDrafts.updateInvoiceDraft).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      id: draft.id, version: 1, snapshot: expect.objectContaining({ rows: [expect.objectContaining({ stockReview: expect.objectContaining({ quantity: "3" }) })] }),
    }));

    await user.click(screen.getByRole("button", { name: "Cargar borrador" }));
    await user.click(screen.getByRole("button", { name: `Eliminar ${draft.name}` }));
    let confirmation = within(await screen.findByRole("dialog", { name: "¿Eliminar borrador?" }));
    await user.click(confirmation.getByRole("button", { name: "Cancelar" }));
    expect(manualDrafts.removeInvoiceDraft).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: `Eliminar ${draft.name}` }));
    confirmation = within(await screen.findByRole("dialog", { name: "¿Eliminar borrador?" }));
    await user.click(confirmation.getByRole("button", { name: "Eliminar borrador" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "¿Eliminar borrador?" })).not.toBeInTheDocument());
    expect(manualDrafts.removeInvoiceDraft).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: draft.id, version: 2 }));
    await user.click(within(screen.getByRole("dialog", { name: "Cargar borrador" })).getByRole("button", { name: "Cerrar" }));
    expect(stock).toHaveValue("3");
    expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeEnabled();
  });

  it("restores an existing draft without OCR and saves each row by draft version, preserving unrelated unsaved inputs", async () => {
    setupCashBusiness();
    const draft: manualDrafts.InvoiceDraftMeta = {
      id: "db66994b-6aaa-4dc7-82ab-7590aa22db68", name: "Factura pendiente", version: 3,
      updated_at: "2026-12-16T12:00:00Z", provider_name: "Distribuidora Central", folio: "RESTORE-MANUAL",
      product_count: 2, file_name: "restore-manual.pdf", mime_type: "application/pdf",
    };
    const file = new File(["synthetic"], draft.file_name, { type: draft.mime_type });
    const review = {
      file, provider: { businessId: cashBusinessId, id: "8", name: draft.provider_name!, tax: 19 },
      code: "RESTORE-MANUAL", total: 119, issueDate: "2026-12-12", category: cashCategory, reviewedPriceRules: null,
      rows: mapExtractedItemsToRows([
        ...syntheticAnalysis("RESTORE-MANUAL").data.items,
        ...syntheticAnalysis("RESTORE-MANUAL", "SECOND").data.items,
      ], [], [], 19),
    };
    vi.mocked(manualDrafts.useInvoiceDrafts).mockReturnValue({
      data: { items: [draft], total: 1 }, isLoading: false, isFetching: false, isError: false,
    } as unknown as ReturnType<typeof manualDrafts.useInvoiceDrafts>);
    vi.mocked(manualDrafts.loadInvoiceDraft).mockResolvedValueOnce({
      draft: { ...draft, snapshot: manualDrafts.toInvoiceDraftSnapshot(review) }, file, review,
    });
    vi.mocked(cashServices.getCashCategory).mockResolvedValueOnce({ ...cashCategory, is_active: false });
    vi.mocked(cashServices.sendCashMutation).mockImplementationOnce(async (_, request_key) => ({
      status: "committed", request_key, operation: "ocr_product_save",
      result: { product_id: "20", draft: { id: draft.id, version: 4, product_count: 1, updated_at: draft.updated_at } },
    }));
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    const loader = screen.getByRole("button", { name: "Cargar borrador" });
    await waitFor(() => expect(loader).toBeEnabled());
    await user.click(loader);
    await user.click(screen.getByRole("button", { name: `Cargar ${draft.name}` }));
    expect(await screen.findByTestId("invoice-row-0")).toBeVisible();
    expect(screen.getByText("2 productos pendientes")).toBeVisible();
    expect(screen.getByText(i18n.t("business:invoice_file_selected", { filename: file.name }))).toBeVisible();
    expect(screen.getByRole("button", { name: "Actualizar borrador" })).toBeDisabled();
    expect(businessServices.analyzeInvoice).not.toHaveBeenCalled();
    expect(cashServices.getCashCategory).not.toHaveBeenCalled();
    const remainingStock = within(screen.getByTestId("invoice-row-1")).getByRole("textbox", { name: i18n.t("business:ocr_stock_amount") });
    fireEvent.change(remainingStock, { target: { value: "5" } });
    await confirmSave();
    await waitFor(() => expect(screen.queryByText("Synthetic SYNTHETIC-NEW")).not.toBeInTheDocument());
    expect(screen.getByText("1 producto pendiente")).toBeVisible();
    expect(i18n.getFixedT("en", "business")("ocr_products_pending", { count: 1 })).toBe("1 pending product");
    expect(remainingStock).toHaveValue("5");
    expect(screen.getByRole("button", { name: "Actualizar borrador" })).toBeEnabled();
    expect(cashServices.sendCashMutation).toHaveBeenNthCalledWith(1, cashBusinessId, expect.any(String), expect.objectContaining({
      operation: "ocr_product_save", fields: expect.objectContaining({ draft: { id: draft.id, version: 3, row_key: "legacy-0" } }),
    }));

    await confirmSave();
    await waitFor(() => expect(screen.queryByTestId("invoice-row-0")).not.toBeInTheDocument());
    expect(cashServices.sendCashMutation).toHaveBeenNthCalledWith(2, cashBusinessId, expect.any(String), expect.objectContaining({
      operation: "ocr_product_save", fields: expect.objectContaining({
        draft: { id: draft.id, version: 4, row_key: "legacy-1" },
        item: expect.objectContaining({ stock_action: { mode: "add", quantity: 5 } }),
      }),
    }));
    expect(manualDrafts.updateInvoiceDraft).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Actualizar borrador" })).not.toBeInTheDocument();
  });

  it("restores edits after a rejected confirmation and lets the operator discard them on a later visit", async () => {
    setupCashBusiness();
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("DRAFT-REJECTED"));
    vi.mocked(cashServices.sendCashMutation).mockRejectedValueOnce({
      isAxiosError: true, response: { status: 400, data: { message: "business:cash_invalid_command" } },
    });
    const invoiceImporter = <ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />;
    const initial = renderWithClient(invoiceImporter);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "rejected.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await confirmSave();
    await screen.findByText(i18n.t("business:invoice_ocr_draft.saved_after_rejection"));
    await closeSave();
    await editName("DRAFT-CORRECTED");
    initial.unmount();

    const reopened = renderWithClient(invoiceImporter);
    expect(screen.getByText(/Puedes retomar la revisión de rejected.pdf/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Retomar borrador" }));
    expect(screen.getByText("DRAFT-CORRECTED")).toBeVisible();
    expect(screen.getByText(/Factura cargada: rejected.pdf/)).toBeInTheDocument();
    expect(cashServices.getCashReceipt).not.toHaveBeenCalled();
    expect(cashServices.sendCashMutation).toHaveBeenCalledOnce();
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
    reopened.unmount();

    const discard = renderWithClient(invoiceImporter);
    await user.click(screen.getByRole("button", { name: "Descartar borrador" }));
    expect(screen.queryByRole("button", { name: "Retomar borrador" })).not.toBeInTheDocument();
    expect(sileo.success).toHaveBeenCalledWith({ title: "Borrador descartado" });
    discard.unmount();
    renderWithClient(invoiceImporter);
    expect(screen.queryByRole("button", { name: "Retomar borrador" })).not.toBeInTheDocument();
  });

  it("resumes an uncertain confirmation through its receipt and reuses the same command only on explicit retry", async () => {
    setupCashBusiness();
    const analysis = syntheticAnalysis("DRAFT-PENDING");
    analysis.data.items[0].quantity = 6;
    analysis.total_amount = 714;
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(analysis);
    vi.mocked(cashServices.sendCashMutation).mockRejectedValueOnce(new AxiosError("Synthetic network error"));
    vi.mocked(cashServices.getCashReceipt).mockImplementationOnce(async (_, request_key) => ({
      status: "unconfirmed", request_key,
    }));
    vi.mocked(cashServices.getCashReceipt).mockImplementationOnce(async (_, request_key) => ({ status: "unconfirmed", request_key }));
    mockConfirmation();
    const invoiceImporter = <ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />;
    const initial = renderWithClient(invoiceImporter);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "pending.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-0");
    const row = within(screen.getByTestId("invoice-row-0"));
    expect(row.getByRole("textbox", { name: i18n.t("business:ocr_stock_amount") })).toHaveValue("6");
    await confirmSave();
    await screen.findByRole("button", { name: i18n.t("business:cash.receipt_check") });
    await closeSave();
    const back = screen.getByRole("button", { name: i18n.t("business:back_to_catalog") });
    expect(back).toBeEnabled();
    await user.click(back);
    expect(mockOnCancel).toHaveBeenCalledOnce();
    initial.unmount();

    const reopened = renderWithClient(invoiceImporter);
    const [business, key, command] = vi.mocked(cashServices.sendCashMutation).mock.calls[0];
    expect(command).toMatchObject({ operation: "ocr_product_save", fields: { item: {
      kind: "create", line: { quantity: 6 }, stock_action: { mode: "add", quantity: 6 },
    } } });
    await user.click(screen.getByRole("button", { name: "Retomar borrador" }));
    await waitFor(() => expect(cashServices.getCashReceipt).toHaveBeenCalledWith(business, key, command));
    expect(cashServices.sendCashMutation).toHaveBeenCalledOnce();
    expect(within(screen.getByRole("dialog", { name: "Guardar producto" })).getByRole("button", { name: "Guardar producto" })).toBeDisabled();
    await user.click(await screen.findByRole("button", { name: i18n.t("business:cash.receipt_retry") }));
    await waitFor(() => expect(screen.queryByTestId("invoice-row-0")).not.toBeInTheDocument());
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[1]).toEqual([business, key, command]);
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
    reopened.unmount();
    renderWithClient(invoiceImporter);
    expect(screen.queryByRole("button", { name: "Retomar borrador" })).not.toBeInTheDocument();
  });

  it("confirms removal of the chosen OCR row and restores focus after both outcomes", async () => {
    const invoice = syntheticAnalysis("REMOVE-ROW", "COOKIE-BOX");
    invoice.data.items.push(syntheticAnalysis("REMOVE-ROW", "COOKIE-UNIT").data.items[0]);
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(invoice);
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const firstRowActions = await screen.findByTestId("invoice-row-actions-0");
    await waitForDraftReady();

    const openConfirmation = async () => {
      await user.click(firstRowActions);
      await user.click(screen.getByRole("menuitem", { name: "Quitar fila de la lista" }));
      return screen.findByRole("dialog", { name: "¿Quitar producto de la lista?" });
    };

    const firstConfirmation = await openConfirmation();
    expect(firstConfirmation).toHaveAccessibleDescription("«Synthetic COOKIE-BOX» se quitará del borrador de esta factura.");
    expect(within(screen.getByTestId("invoice-row-0")).getByText("COOKIE-BOX")).toBeInTheDocument();
    const cancel = within(firstConfirmation).getByRole("button", { name: "Cancelar" });
    await waitFor(() => expect(cancel).toHaveFocus());
    await user.keyboard("{Enter}");
    await waitForDraftReady();
    await waitFor(() => expect(firstRowActions).toHaveFocus());
    expect(within(screen.getByTestId("invoice-row-0")).getByText("COOKIE-BOX")).toBeVisible();
    expect(sileo.success).not.toHaveBeenCalledWith({ title: "Producto quitado del borrador" });

    const secondConfirmation = await openConfirmation();
    await user.click(within(secondConfirmation).getByRole("button", { name: "Quitar producto" }));
    await waitForDraftReady();
    expect(within(screen.getByTestId("invoice-row-0")).getByText("COOKIE-UNIT")).toBeVisible();
    expect(screen.queryByTestId("invoice-row-1")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("invoice-results-section")).toHaveFocus());
    expect(sileo.success).toHaveBeenCalledWith({ title: "Producto quitado del borrador" });
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();
  });

  it("prepares catalog edits in the extracted row and includes them only on invoice confirmation", async () => {
    const invoiceProvider = {
      id: "8", name: "Distribuidora Central", business_id: cashBusinessId, tax: 19, use_ocr: true, is_active: true, created_at: "",
    };
    vi.mocked(businessServices.getProviders).mockImplementation(async params => ({
      data: params?.q?.use_ocr_eq ? [invoiceProvider] : [invoiceProvider, { ...invoiceProvider, id: "9", name: "Proveedor alternativo", use_ocr: false }],
      meta: cashPage,
    }));
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("DRAFT-OPTIONS"));
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await user.click(await screen.findByTestId("invoice-row-actions-0"));
    await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));

    const form = within(screen.getByRole("dialog"));
    const newPublication = form.getByRole("switch", { name: "Publicado" });
    expect(newPublication).toBeDisabled();
    expect(newPublication).not.toBeChecked();
    await user.type(form.getByRole("textbox", { name: "Código de barras" }), "00042");
    await user.click(form.getByRole("button", { name: "Unidad de medida" }));
    await user.click(await screen.findByRole("option", { name: "Kilos" }));
    const productProvider = form.getByRole("button", { name: "Proveedor" });
    await waitFor(() => expect(productProvider).toHaveAttribute("aria-disabled", "false"));
    expect(productProvider).toHaveTextContent("Distribuidora Central");
    await user.click(productProvider);
    await user.click(await screen.findByRole("option", { name: "Proveedor alternativo" }));
    const alternateEnabled = form.getByRole("switch", { name: "Usar precio alternativo" });
    await user.click(alternateEnabled);
    await user.click(form.getByTestId("save-row-edit"));
    expect(form.getByText(i18n.t("business:invoice_validation_offer"))).toBeVisible();
    expect(form.getByRole("textbox", { name: "Código de barras" })).toHaveValue("00042");
    fireEvent.change(form.getByRole("textbox", { name: /^Precio alternativo/ }), { target: { value: "0,75" } });
    await user.click(form.getByRole("switch", { name: "Permitir ventas con stock 0" }));
    await user.click(form.getByRole("switch", { name: "Activo" }));
    await user.click(form.getByTestId("save-row-edit"));
    await waitForDraftReady();
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();

    await confirmSave();
    await waitFor(() => expect(cashServices.sendCashMutation).toHaveBeenCalled());
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[0][2]).toMatchObject({
      fields: { provider_id: "8", item: {
        kind: "create", allow_zero_stock_sales: true,
        product: { barcode: "00042", measurement_unit: "kg", provider_id: "9", offer_price: 0, is_offer_enabled: true, is_active: false },
      } },
    });
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[0][2]).not.toHaveProperty("fields.item.product.is_publish");
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[0][2]).not.toHaveProperty("fields.item.expected_publication_version");
  });

  it("keeps publication local until invoice confirmation and cancels unaccepted edits", async () => {
    setupCashBusiness();
    vi.mocked(businessServices.getProducts).mockResolvedValueOnce({ data: [{
      id: "21", business_id: cashBusinessId, provider_id: null, code: "OCR-PUBLISHED", name: "Existing", alias: "Existing alias",
      cost_price: 90, cost_price_tax: 108, sale_price: 150, stock: 0, has_stock: false, track_stock: false,
      is_active: true, version: 4, is_publish: true, publication_version: 9,
    }], meta: cashPage });
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("PUBLICATION-DRAFT", "OCR-PUBLISHED"));
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    const openEditor = async () => {
      await user.click(await screen.findByTestId("invoice-row-actions-0"));
      await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));
      return within(await screen.findByRole("dialog"));
    };
    let editor = await openEditor();
    let publication = editor.getByRole("switch", { name: "Publicado" });
    expect(publication).toBeChecked();
    expect(publication).toHaveAccessibleDescription(i18n.t("business:publication.invoice_hint"));
    await user.click(publication);
    expect(publication).not.toBeChecked();
    await user.click(editor.getByTestId("cancel-row-edit"));
    await waitForDraftReady();

    editor = await openEditor();
    publication = editor.getByRole("switch", { name: "Publicado" });
    expect(publication).toBeChecked();
    await user.click(publication);
    await user.click(editor.getByTestId("save-row-edit"));
    await waitForDraftReady();
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();

    editor = await openEditor();
    expect(editor.getByRole("switch", { name: "Publicado" })).not.toBeChecked();
    await user.click(editor.getByTestId("cancel-row-edit"));
    await waitForDraftReady();
    await confirmSave();
    await waitFor(() => expect(cashServices.sendCashMutation).toHaveBeenCalledTimes(1));
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[0][2]).toMatchObject({
      fields: { item: { kind: "update", product_id: "21", expected_version: 4, expected_publication_version: 9, product: { is_publish: false } } },
    });
  });

  it("requires explicit review after a publication-only conflict without replaying the invoice", async () => {
    setupCashBusiness();
    const observed = {
      id: "21", business_id: cashBusinessId, provider_id: null, code: "OCR-PUBLICATION-CAS", name: "Existing", alias: "Existing alias",
      cost_price: 90, cost_price_tax: 108, sale_price: 150, stock: 0, has_stock: false, track_stock: false,
      is_active: true, version: 4, is_publish: true, publication_version: 9,
    } satisfies ProductEntity;
    vi.mocked(businessServices.getProducts)
      .mockResolvedValueOnce({ data: [observed], meta: cashPage })
      .mockResolvedValueOnce({ data: [{ ...observed, publication_version: 11 }], meta: cashPage });
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("PUBLICATION-CONFLICT", observed.code));
    vi.mocked(cashServices.sendCashMutation).mockRejectedValueOnce(
      new AxiosError("Request failed with status code 409", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 409, statusText: "Conflict", data: { message: "product:version_conflict" },
        headers: {}, config: { headers: new AxiosHeaders() },
      }),
    );
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    const openEditor = async () => {
      await user.click(await screen.findByTestId("invoice-row-actions-0"));
      await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));
      return within(await screen.findByRole("dialog"));
    };
    const unpublish = async () => {
      const editor = await openEditor();
      const control = editor.getByRole("switch", { name: "Publicado" });
      expect(control).toBeChecked();
      await user.click(control);
      await user.click(editor.getByTestId("save-row-edit"));
      await waitForDraftReady();
    };
    await screen.findByTestId("invoice-row-0");
    await unpublish();
    await confirmSave();
    await screen.findByText(i18n.t("business:invoice_ocr_draft.saved_after_rejection"));
    await closeSave();
    const review = await screen.findByRole("button", { name: i18n.t("business:publication.invoice_review_product") });
    expect(rowSave()).toBeNull();
    expect(cashServices.sendCashMutation).toHaveBeenCalledTimes(1);
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[0][2]).toMatchObject({
      fields: { item: { expected_version: 4, expected_publication_version: 9 } },
    });

    const editor = await openEditor();
    expect(editor.getByRole("switch", { name: "Publicado" })).not.toBeChecked();
    await user.click(editor.getByTestId("cancel-row-edit"));
    await waitForDraftReady();
    await user.click(review);
    expect(cashServices.sendCashMutation).toHaveBeenCalledTimes(1);
    await unpublish();
    await confirmSave();

    await waitFor(() => expect(cashServices.sendCashMutation).toHaveBeenCalledTimes(2));
    const calls = vi.mocked(cashServices.sendCashMutation).mock.calls;
    expect(calls[1][1]).not.toBe(calls[0][1]);
    expect(calls[1][2]).toMatchObject({
      fields: { item: { expected_version: 4, expected_publication_version: 11, product: { is_publish: false } } },
    });
  });

  it("edits a default sale price from its row pencil without writing until invoice confirmation", async () => {
    setupCashBusiness();
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("PRICE-PENCIL"));
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const pencil = await screen.findByTestId("review-invoice-price-0");
    const row = screen.getByTestId("invoice-row-0");
    expect(within(row).getByText(/\$150/)).toBeInTheDocument();
    expect(rowSave()).toBeEnabled();
    await user.click(pencil);
    const input = screen.getByRole("textbox", { name: new RegExp(`^${i18n.t("business:product_sale_price")}`) });
    expect(input).toHaveValue("150");
    fireEvent.change(input, { target: { value: "199" } });
    await waitFor(() => expect(screen.getByTestId("save-invoice-price")).toBeEnabled());
    await user.click(screen.getByTestId("save-invoice-price"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(screen.getByTestId("invoice-row-0")).getByText(/\$200/)).toBeInTheDocument();
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
    expect(businessServices.bulkCreateProducts).not.toHaveBeenCalled();
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();
    await confirmSave();
    await waitFor(() => expect(cashServices.sendCashMutation).toHaveBeenCalledWith(cashBusinessId, expect.any(String), expect.objectContaining({
      operation: "ocr_product_save",
      fields: expect.objectContaining({ item: expect.objectContaining({ product: expect.objectContaining({ alias: "Synthetic SYNTHETIC-NEW", sale_price: 200 }) }) }),
    })));
  });

  it("stages price division and stock conversion together while preserving the invoice line", async () => {
    setupCashBusiness();
    const analysis = syntheticAnalysis("PRICE-DIVISION");
    analysis.data.items[0].quantity = 4;
    analysis.total_amount = 476;
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(analysis);
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const actions = await screen.findByTestId("invoice-row-actions-0");
    const row = within(screen.getByTestId("invoice-row-0"));
    const stock = () => row.getByRole("textbox", { name: i18n.t("business:ocr_stock_amount") });
    expect(stock()).toHaveValue("4");
    const openDivision = async () => {
      await user.click(actions);
      await user.click(screen.getByRole("menuitem", { name: "Ajustar precios y stock" }));
      return within(await screen.findByRole("dialog", { name: "Ajustar precios y stock" }));
    };
    const first = await openDivision();
    const input = first.getByRole("textbox", { name: i18n.t("business:price_division.divisor") });
    expect(input).toHaveValue("1");
    expect(first.getByRole("checkbox", { name: "Recordar para próximas facturas" })).toBeChecked();
    await waitFor(() => expect(input).toHaveFocus());
    const multiplier = first.getByRole("textbox", { name: "Multiplicar cantidad por" });
    expect(multiplier).toHaveValue("1");
    expect(first.getByRole("checkbox", { name: "Recordar el multiplicador para próximas facturas" })).toBeChecked();
    const save = first.getByRole("button", { name: "Guardar" });
    fireEvent.change(input, { target: { value: "0" } });
    expect(save).toBeDisabled();
    fireEvent.change(input, { target: { value: "2" } });
    fireEvent.change(multiplier, { target: { value: "0" } });
    expect(save).toBeDisabled();
    fireEvent.change(multiplier, { target: { value: "4" } });
    expect(first.getByText("4 × 4 = 16 para stock")).toBeVisible();
    await user.click(first.getByRole("checkbox", { name: i18n.t("business:product_cost_tax") }));
    await user.click(save);
    expect(row.getByText("$50")).toBeInTheDocument();
    expect(row.getByText("$119")).toBeInTheDocument();
    expect(row.getByText("$80")).toBeInTheDocument();
    expect(stock()).toHaveValue("16");
    expect(row.getByRole("img", { name: "Esta fila tiene precios divididos por 2" })).toHaveTextContent("÷2");
    await waitFor(() => expect(actions).toHaveFocus());
    const reopened = await openDivision();
    expect(reopened.getByRole("textbox", { name: i18n.t("business:price_division.divisor") })).toHaveValue("2");
    const reopenedMultiplier = reopened.getByRole("textbox", { name: "Multiplicar cantidad por" });
    expect(reopenedMultiplier).toHaveValue("4");
    fireEvent.change(reopenedMultiplier, { target: { value: "2" } });
    await user.click(reopened.getByRole("button", { name: "Cancelar" }));
    expect(stock()).toHaveValue("16");
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();

    await confirmSave();
    await waitFor(() => expect(cashServices.sendCashMutation).toHaveBeenCalledWith(cashBusinessId, expect.any(String), expect.objectContaining({
      operation: "ocr_product_save",
      fields: expect.objectContaining({ item: expect.objectContaining({
        line_cost_divisor: 2,
        line_stock_multiplier: 4,
        ocr_price_division: { divisor: 2, fields: ["sale_price", "cost_price"] },
        ocr_stock_multiplier: 4,
        stock_action: { mode: "add", quantity: 16 },
        line: expect.objectContaining({ cost_price: 100, quantity: 4 }),
        product: expect.objectContaining({ cost_price: 50, cost_price_tax: 119, sale_price: 80 }),
      }) }),
    })));
  });

  it("uses remembered price and stock adjustments before opening the row editor", async () => {
    setupCashBusiness();
    vi.mocked(businessServices.getProducts).mockResolvedValueOnce({ data: [{
      id: "12", business_id: cashBusinessId, code: "PACK", name: "Caja anterior", alias: "Caja",
      cost_price: 5, cost_price_tax: 6, sale_price: 30, stock: 0, track_stock: true, is_active: true, version: 2,
      ocr_price_division: { divisor: 2, fields: ["cost_price", "sale_price"] },
      ocr_stock_multiplier: 4,
    }], meta: cashPage });
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("PRICE-REMEMBERED", "PACK"));
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const row = within(await screen.findByTestId("invoice-row-0"));
    expect(row.getByRole("img", { name: "Esta fila tiene precios divididos por 2" })).toHaveTextContent("÷2");
    expect(row.getByText("$50")).toBeInTheDocument();
    expect(row.getByText("$119")).toBeInTheDocument();
    expect(row.getByText("$80")).toBeInTheDocument();
    expect(row.getByRole("textbox", { name: i18n.t("business:ocr_stock_amount") })).toHaveValue("4");
    expect(row.getByText("1 × 4 = 4 para stock")).toBeVisible();
    expect(businessServices.analyzeInvoice).toHaveBeenCalledTimes(1);
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();

    await confirmSave();
    await waitFor(() => expect(cashServices.sendCashMutation).toHaveBeenCalledWith(cashBusinessId, expect.any(String), expect.objectContaining({
      operation: "ocr_product_save",
      fields: expect.objectContaining({ item: expect.objectContaining({
        kind: "update",
        product_id: "12",
        line: expect.objectContaining({ quantity: 1 }),
        stock_action: { mode: "add", quantity: 4 },
        line_stock_multiplier: 4,
      }) }),
    })));
  });

  it("prevalidates a missing update version before the invoice POST and retains the reviewed row", async () => {
    vi.mocked(businessServices.getProducts).mockResolvedValueOnce({ data: [{ id: "12", business_id: "biz-123", code: "SKU-CAS",
      name: "Catalog original", alias: "Preserved catalog alias", cost_price: 100, cost_price_tax: 119, sale_price: 130, stock: 0,
      is_active: true }], meta: { total_items: 1, total_pages: 1, page: 1, limit: 50 } });
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("PREVALIDATE", "SKU-CAS"));
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-0");
    expect(rowSave()).toBeNull();
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
    expect(businessServices.bulkCreateProducts).not.toHaveBeenCalled();
    expect(businessServices.bulkUpdateProducts).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("invoice-row-0")).getByText("Preserved catalog alias")).toBeInTheDocument();
  });
  it("keeps a blocked Gemini selection and its file, and checks availability without starting OCR", async () => {
    const selected = { id: "blocked-instance", key: "gemini", name: "Synthetic Gemini selected", mode: "agentic", is_active: true,
      can_use_model: false, availability_reason: "runtime_busy" as const, error: "Synthetic unavailability", is_default: true, use_agentic: true,
      default_mode: "agentic", fields: { selected_model: "synthetic-selected-model" } };
    const other = { ...selected, id: "other-instance", name: "Synthetic other available", is_default: false, can_use_model: true, availability_reason: null, error: null };
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([selected, other]).mockResolvedValueOnce([{ ...selected, can_use_model: true, availability_reason: null, error: null }, other]);
    vi.mocked(businessServices.getInvoiceSelectableModels).mockResolvedValueOnce([
      { providerId: selected.id, mode: "agentic", models_source: "unavailable", models: [] },
    ]);
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic"], "synthetic-preserved.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    expect(aiSelectionTrigger()).toHaveAccessibleDescription(/Synthetic Gemini selected/);
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(screen.getByTestId("analyze-invoice-btn")).toHaveAccessibleName("Analizar factura");
    const availability = screen.getByTestId("check-invoice-ai-availability-btn");
    expect(availability).toHaveAccessibleDescription(/motor de IA está ocupado/);
    expect(screen.getByText(/motor de IA está ocupado/)).toBeVisible();
    await user.click(screen.getByTestId("check-invoice-ai-availability-btn"));
    await waitFor(() => expect(screen.getByTestId("analyze-invoice-btn")).toBeEnabled());
    expect(businessServices.analyzeInvoice).not.toHaveBeenCalled();
    expect(businessServices.verifyIaProviders).toHaveBeenCalledTimes(2);
    expect(businessServices.getInvoiceSelectableModels).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/synthetic-preserved.pdf/)).toBeVisible();
    expect(aiSelectionTrigger()).toHaveAccessibleDescription(/Synthetic Gemini selected/);
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("SYNTHETIC-AFTER-CHECK"));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await waitFor(() => expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce());
    expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(expect.objectContaining({ file, ai_provider_id: selected.id }));
  });
  it("explains a quarantined runtime without claiming logout, and replaces retry with a GET-only check", async () => {
    const selected = { id: "exact-instance", key: "gemini", name: "Synthetic exact Gemini", mode: "agentic", is_active: true,
      can_use_model: true, is_default: true, use_agentic: true, default_mode: "agentic", fields: { selected_model: "synthetic-exact-model" } };
    const pending = deferred<Awaited<ReturnType<typeof businessServices.verifyIaProviders>>>();
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([selected]).mockImplementationOnce(() => pending.promise);
    vi.mocked(businessServices.analyzeInvoice).mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: { upstreamErrorCode: "runtime_busy", message: "synthetic raw status" } } });
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic"], "synthetic-busy.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const check = await screen.findByTestId("retry-analyze-btn");
    expect(check).toHaveTextContent("Comprobar disponibilidad");
    expect(screen.getByText(/El motor de IA está ocupado/)).toBeVisible();
    expect(screen.queryByText(/cookies han expirado|sesión no está activa|synthetic raw status/)).not.toBeInTheDocument();
    await user.click(check);
    expect(check).toBeDisabled();
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
    await act(async () => { pending.resolve([{ ...selected, can_use_model: false, availability_reason: "runtime_busy", error: "synthetic blocked" }]); });
    await waitFor(() => expect(check).toBeEnabled());
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(expect.objectContaining({ file, ai_provider_id: selected.id, model: "synthetic-exact-model", mode: "agentic" }));
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
    expect(screen.getByText(/synthetic-busy.pdf/)).toBeVisible();
    expect(aiSelectionTrigger()).toHaveAccessibleDescription(/Synthetic exact Gemini/);
  });
  it("does not reuse cached availability after a failed closure-state GET and recovers only on an explicit successful check", async () => {
    const selected = { id: "closure-instance", key: "gemini", name: "Synthetic closure Gemini", mode: "agentic", is_active: true,
      can_use_model: true, is_default: true, use_agentic: true, default_mode: "agentic", fields: { selected_model: "synthetic-closure-model" } };
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([selected]).mockRejectedValueOnce(new Error("synthetic GET unavailable")).mockResolvedValueOnce([selected]);
    vi.mocked(businessServices.analyzeInvoice).mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: { upstreamErrorCode: "native_proof_missing", message: "synthetic raw proof status" } } });
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic-proof.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const check = await screen.findByTestId("retry-analyze-btn");
    expect(screen.getByText(/No se pudo confirmar que el análisis haya finalizado/)).toBeVisible();
    await user.click(check);
    await waitFor(() => expect(check).toBeEnabled());
    expect(businessServices.verifyIaProviders).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(screen.getByText(/synthetic-proof.pdf/)).toBeVisible();
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
    await user.click(check);
    await waitFor(() => expect(screen.getByTestId("analyze-invoice-btn")).toBeEnabled());
    expect(businessServices.verifyIaProviders).toHaveBeenCalledTimes(3);
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
  });
  it("closes an open manual match and removes the previous review after the business changes", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({ business_id: 'biz-123', provider_id: 'prov-1', code: 'SYNTHETIC-SCOPE', total_amount: 100,
      data: { items: [{ code: 'INV-SCOPE', name: 'Synthetic invoice', quantity: 1, cost_price: 100, cost_price_tax: 119 }] } });
    const client = createTestQueryClient();
    const page = (businessId: string) => <QueryClientProvider client={client}><ProductInvoiceImport businessId={businessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} /></QueryClientProvider>;
    const view = render(page('biz-123'));
    await selectProvider();
    await user.upload(screen.getByTestId('invoice-file-input'), new File(['synthetic'], 'synthetic.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByTestId('analyze-invoice-btn'));
    await user.click(await screen.findByTestId('invoice-row-actions-0'));
    await user.click(screen.getByRole('menuitem', { name: 'Vincular con un producto existente' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    view.rerender(page('another-business'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('invoice-row-0')).not.toBeInTheDocument();
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
    expect(businessServices.bulkUpdateProducts).not.toHaveBeenCalled();
  });
  it("starts a single analysis on double click and retains the active console", async () => {
    let release!: (value: Awaited<ReturnType<typeof businessServices.analyzeInvoice>>) => void;
    vi.mocked(businessServices.analyzeInvoice).mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(['synthetic'], 'synthetic.pdf', { type: 'application/pdf' }));
    await user.dblClick(screen.getByTestId("analyze-invoice-btn"));
    await waitFor(() => expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce());
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(within(screen.getByTestId('analysis-console')).getByText('Analizando')).toBeVisible();
    release({ business_id: 'biz-123', provider_id: 'prov-1', code: 'SYNTHETIC', total_amount: 0, data: { items: [] } });
    await waitFor(() => expect(within(screen.getByTestId('analysis-console')).getByText('Borrador listo')).toBeVisible());
  });

  it("cancels a slow reservation without sending OCR and ignores its late receipt", async () => {
    const reservation = deferred<Awaited<ReturnType<typeof reserveObservation>>>();
    const availability = deferred<Awaited<ReturnType<typeof businessServices.verifyIaProviders>>>();
    const selected = { id: "cancel-instance", key: "gemini", name: "Synthetic cancel Gemini", mode: "agentic", is_active: true,
      can_use_model: true, is_default: true, use_agentic: true, default_mode: "agentic", fields: { selected_model: "synthetic-cancel-model" } };
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([selected]).mockReturnValueOnce(availability.promise);
    vi.mocked(reserveObservation).mockReturnValueOnce(reservation.promise);
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic"], "synthetic-cancel.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await waitFor(() => expect(within(screen.getByTestId("analysis-console")).getByText("Preparando")).toBeVisible());
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(screen.getByTestId("invoice-file-input")).toBeDisabled();
    const cancel = screen.getByTestId("cancel-invoice-analysis-btn");
    expect(cancel).toBeEnabled();
    await user.click(cancel);
    expect(vi.mocked(reserveObservation).mock.calls[0][1].aborted).toBe(true);
    expect(screen.getByTestId("analysis-console")).toHaveFocus();
    expect(within(screen.getByTestId("analysis-console")).getByText("Espera cancelada")).toBeVisible();
    expect(screen.getByText(/synthetic-cancel.pdf/)).toBeVisible();
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(screen.getByTestId("invoice-file-input")).toBeDisabled();
    expect(businessServices.verifyIaProviders).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId("analyze-invoice-btn"));
    expect(businessServices.analyzeInvoice).not.toHaveBeenCalled();
    await act(async () => { availability.resolve([selected]); });
    await waitFor(() => expect(screen.getByTestId("analyze-invoice-btn")).toBeEnabled());
    await act(async () => { reservation.resolve({ version: 1, id: crypto.randomUUID() }); await reservation.promise; });
    expect(businessServices.analyzeInvoice).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("analysis-console")).getByText("Espera cancelada")).toBeVisible();
    expect(sileo.success).toHaveBeenCalledWith(expect.objectContaining({ title: "Análisis cancelado" }));
  });

  it("preserves the draft on cancellation and keeps a new intent busy when the old OCR response arrives late", async () => {
    const late = deferred<Awaited<ReturnType<typeof businessServices.analyzeInvoice>>>();
    const current = deferred<Awaited<ReturnType<typeof businessServices.analyzeInvoice>>>();
    vi.mocked(businessServices.analyzeInvoice).mockReset().mockResolvedValueOnce(syntheticAnalysis("BASE-DRAFT"))
      .mockReturnValueOnce(late.promise).mockReturnValueOnce(current.promise);
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic"], "synthetic-draft.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-0");
    await editName("MY-LOCAL-DRAFT");
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await user.click(within(await screen.findByRole("dialog", { name: "Cambios sin guardar" })).getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(businessServices.analyzeInvoice).toHaveBeenCalledTimes(2));
    await user.click(screen.getByTestId("cancel-invoice-analysis-btn"));
    expect(vi.mocked(businessServices.analyzeInvoice).mock.calls[1][0].signal?.aborted).toBe(true);
    expect(screen.getByText("MY-LOCAL-DRAFT")).toBeVisible();
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await user.click(within(await screen.findByRole("dialog", { name: "Cambios sin guardar" })).getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(businessServices.analyzeInvoice).toHaveBeenCalledTimes(3));
    await act(async () => { late.resolve(syntheticAnalysis("LATE-OLD", "OLD-ROW")); await late.promise; });
    expect(screen.queryByDisplayValue("LATE-OLD")).not.toBeInTheDocument();
    expect(screen.getByText("MY-LOCAL-DRAFT")).toBeVisible();
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(within(screen.getByTestId("analysis-console")).getByText("Analizando")).toBeVisible();
    expect(screen.queryByTestId("retry-analyze-btn")).not.toBeInTheDocument();
    await act(async () => { current.resolve(syntheticAnalysis("CURRENT-RESULT", "CURRENT-ROW")); await current.promise; });
    await screen.findAllByText("Synthetic CURRENT-ROW");
    expect(screen.getAllByText("Synthetic CURRENT-ROW")[0]).toBeVisible();
    expect(screen.queryByText("Synthetic OLD-ROW")).not.toBeInTheDocument();
    expect(vi.mocked(businessServices.analyzeInvoice).mock.calls[2][0].file).toBe(file);
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
  });

  it("keeps all previous fields while history prepares and aborts that read without applying a late draft", async () => {
    const history = deferred<Awaited<ReturnType<typeof businessServices.getProductLogs>>>();
    vi.mocked(businessServices.getProductLogs).mockReturnValueOnce(history.promise);
    vi.mocked(businessServices.analyzeInvoice).mockReset().mockResolvedValueOnce(syntheticAnalysis("BEFORE-HISTORY"))
      .mockResolvedValueOnce(syntheticAnalysis("SHOULD-NOT-APPLY", "SKU-EXISTING"));
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic-history.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-0");
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await waitFor(() => expect(businessServices.getProductLogs).toHaveBeenCalledOnce());
    expect(within(screen.getByTestId("analysis-console")).getByText("Preparando borrador")).toBeVisible();
    expect(screen.getByTestId("invoice-row-actions-0")).toBeDisabled();
    expect(screen.queryByDisplayValue("SHOULD-NOT-APPLY")).not.toBeInTheDocument();
    expect(screen.getByTestId("invoice-file-input")).toBeDisabled();
    expect(screen.getByTestId("analyze-invoice-btn")).toBeDisabled();
    expect(screen.getByTestId("invoice-row-actions-0")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Proveedor vinculado/i })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByTestId("cancel-invoice-analysis-btn"));
    expect(vi.mocked(businessServices.getProductLogs).mock.calls[0][1]?.aborted).toBe(true);
    await act(async () => { history.resolve({ data: [], meta: { page: 1, limit: 25, total_items: 0, total_pages: 0 } }); await history.promise; });
    expect(screen.getByTestId("invoice-row-actions-0")).toBeEnabled();
    expect(screen.queryByDisplayValue("SHOULD-NOT-APPLY")).not.toBeInTheDocument();
    expect(screen.getAllByText("Synthetic SYNTHETIC-NEW")[0]).toBeVisible();
    expect(within(screen.getByTestId("analysis-console")).getByText("Espera cancelada")).toBeVisible();
    expect(screen.getByTestId("analyze-invoice-btn")).toBeEnabled();
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
    expect(businessServices.bulkUpdateProducts).not.toHaveBeenCalled();
  });

  it("allows searching providers in SelectSingleInput and does not render a none option", async () => {
    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({
      data: [
        {
          id: "prov-1",
          name: "Distribuidora Central",
          business_id: "biz-123",
          tax: 19, use_ocr: true,
          is_active: true,
          created_at: "2026-01-01T00:00:00Z",
        },
        {
          id: "prov-2",
          name: "Importadora Andes",
          business_id: "biz-123",
          tax: 19, use_ocr: true,
          is_active: true,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
      meta: { total_items: 2, page: 1, limit: 100, total_pages: 1 },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    const trigger = screen.getByRole("button", { name: /Proveedor vinculado/i });
    await waitFor(() => expect(trigger).toHaveAttribute("aria-disabled", "false"));
    await user.click(trigger);

    // Verify "None" / "Ninguno" option is NOT present
    expect(screen.queryByRole("option", { name: /none|ninguno/i })).not.toBeInTheDocument();

    vi.mocked(businessServices.getProviders).mockResolvedValue({ data: [{ id: "prov-2", name: "Importadora Andes", business_id: "biz-123", tax: 19, use_ocr: true, is_active: true, created_at: "" }], meta: { total_items: 1, total_pages: 1, page: 1, limit: 50 } });
    // Search is resolved by the server and keeps the selected ID.
    const searchInput = screen.getByPlaceholderText(/buscar proveedor|buscar/i);
    await user.type(searchInput, "Andes");

    expect(screen.getByRole("option", { name: "Importadora Andes" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("option", { name: "Distribuidora Central" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("option", { name: "Importadora Andes" })).toBeEnabled());

    await user.click(screen.getByRole("option", { name: "Importadora Andes" }));
    expect(screen.getByText("Importadora Andes")).toBeInTheDocument();
  });

  it("shows provider loading in the dropzone until the suppliers are available", async () => {
    const providers = deferred<Awaited<ReturnType<typeof businessServices.getProviders>>>();
    vi.mocked(businessServices.getProviders).mockImplementationOnce(() => providers.promise);
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);

    const dropzone = screen.getByRole("button", { name: "Cargando proveedores…" });
    expect(dropzone).toBeDisabled();
    expect(dropzone).toHaveAttribute("aria-busy", "true");
    expect(within(dropzone).getByText("Cargando proveedores…")).toBeVisible();
    expect(screen.getByRole("button", { name: "Proveedor vinculado" })).toHaveAttribute("aria-disabled", "true");

    await act(async () => {
      providers.resolve({
        data: [{ id: "prov-1", name: "Distribuidora Central", business_id: "biz-123", tax: 19, use_ocr: true, is_active: true, created_at: "" }],
        meta: cashPage,
      });
    });
    await waitFor(() => expect(dropzone).toHaveAccessibleName(/Selecciona un proveedor/));
    await selectProvider();
    expect(dropzone).toBeEnabled();
    expect(dropzone).toHaveAttribute("aria-busy", "false");
  });

  it("updates the provider hint when selecting and clearing a provider, and preserves the file", async () => {
    vi.mocked(businessServices.getProviders).mockResolvedValueOnce({
      data: [{ id: "prov-1", name: "Distribuidora Central", business_id: "biz-123", tax: 0, use_ocr: true, is_active: true, created_at: "" }],
      meta: cashPage,
    });
    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    const fileInput = screen.getByTestId("invoice-file-input") as HTMLInputElement;
    const dropzone = screen.getByTestId("invoice-dropzone");
    expect(dropzone.tagName).toBe("BUTTON");
    const providerHelper = "Debes seleccionar un proveedor para poder cargar y analizar la factura.";

    // Disabled until a provider is selected
    await screen.findByText(/Selecciona un proveedor para habilitar la carga de la factura/i);
    expect(fileInput).toBeDisabled();
    expect(dropzone).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(providerHelper)).toBeVisible();
    expect(
      screen.getByText(/Selecciona un proveedor para habilitar la carga de la factura/i)
    ).toBeInTheDocument();

    // Clicking dropzone does not trigger file input click
    const clickSpy = vi.spyOn(fileInput, "click");
    expect(dropzone).toBeDisabled();
    dropzone.click();
    expect(clickSpy).not.toHaveBeenCalled();

    // Select provider
    await selectProvider();

    // Now enabled
    expect(fileInput).not.toBeDisabled();
    expect(dropzone).toHaveAttribute("aria-disabled", "false");
    expect(screen.queryByText(providerHelper)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Haz clic o arrastra tu factura aquí/i)
    ).toBeInTheDocument();

    await user.upload(fileInput, new File(["synthetic"], "keep-invoice.pdf", { type: "application/pdf" }));
    await user.click(screen.getByRole("button", { name: "Limpiar selección" }));

    expect(screen.getByRole("button", { name: "Proveedor vinculado" })).toHaveFocus();
    expect(screen.getByText(providerHelper)).toBeVisible();
    expect(screen.getByText("Factura cargada: keep-invoice.pdf")).toBeVisible();
    expect(screen.queryByText(/Haz clic o arrastra otro archivo/i)).not.toBeInTheDocument();
    expect(dropzone).toHaveAccessibleName(/Selecciona un proveedor para habilitar la carga de la factura/i);
    expect(fileInput).toBeDisabled();
    expect(businessServices.analyzeInvoice).not.toHaveBeenCalled();
  });

  it("reports a failed catalog in English when the selected provider cannot enable uploads", async () => {
    const language = i18n.language;
    await i18n.changeLanguage("en");
    try {
      vi.mocked(businessServices.getProducts).mockRejectedValueOnce(new Error("Synthetic catalog failure"));
      renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);

      const provider = screen.getByRole("button", { name: "Linked Provider" });
      await waitFor(() => expect(provider).toHaveAttribute("aria-disabled", "false"));
      await user.click(provider);
      await user.click(await screen.findByRole("option", { name: "Distribuidora Central" }));

      const dropzone = screen.getByTestId("invoice-dropzone");
      expect(dropzone).toHaveAccessibleName("The product catalog could not be loaded. Retry to continue.");
      expect(screen.getByTestId("invoice-file-input")).toBeDisabled();
      expect(screen.queryByText("You must select a provider to upload and analyze the invoice.")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Retry" }));
      await waitFor(() => expect(dropzone).toHaveAccessibleName(/Click or drag your invoice here/));
      expect(screen.getByTestId("invoice-file-input")).toBeEnabled();
      expect(businessServices.analyzeInvoice).not.toHaveBeenCalled();
    } finally {
      await act(() => i18n.changeLanguage(language));
    }
  });

  it("renders upload area and triggers file selection", async () => {
    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    expect(screen.getByRole("heading", { level: 2, name: "Importar productos desde una factura" })).toHaveFocus();
    expect(screen.getByTestId("invoice-dropzone")).toBeInTheDocument();
    const activity = screen.getByRole("region", { name: "Actividad del análisis" });
    expect(within(activity).getByRole("log")).toHaveTextContent("Carga una factura e inicia el análisis para ver aquí su actividad.");

    await selectProvider();

    const file = new File(["dummy content"], "factura_test.pdf", {
      type: "application/pdf",
    });
    const fileInput = screen.getByTestId("invoice-file-input") as HTMLInputElement;

    await user.upload(fileInput, file);

    expect(screen.getByText(/Factura cargada: factura_test.pdf/i)).toBeInTheDocument();
    expect(screen.getByTestId("analyze-invoice-btn")).toBeInTheDocument();
  });

  it("analyzes invoice, displays provisional table with red dot sorted to top and exposes Save only for the green row", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-9988",
      total_amount: 150000,
      data: {
        issue_date: "2026-03-20",
        items: [
          {
            code: "SKU-VALID-1",
            name: "Cable HDMI 4K",
            quantity: 10,
            unit_price: 3000,
            total_price: 30000,
          },
          {
            code: "", // Missing code!
            name: "Adaptador USB-C",
            quantity: 5,
            unit_price: 5000,
            total_price: 25000,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura_9988.pdf", {
      type: "application/pdf",
    });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    await user.click(analyzeBtn);

    await screen.findByTestId("invoice-row-0");
    expect(screen.queryByTestId("invoice-code-field")).not.toBeInTheDocument();

    // Red dot row is sorted at index 0 (Adaptador USB-C)
    expect(screen.getByTestId("error-dot-0")).toBeInTheDocument();
    expect(screen.getByTestId("valid-dot-1")).toBeInTheDocument();

    expect(rowSave()).toBeNull();
    expect(rowSave(1)).toBeEnabled();
  });

  it("allows editing an invalid row to fix the error, enabling the save button", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: null,
      code: "FAC-100",
      total_amount: 25000,
      data: {
        issue_date: "2026-03-20",
        items: [
          {
            code: "",
            name: "Adaptador USB-C",
            quantity: 5,
            unit_price: 5000,
            total_price: 25000,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("error-dot-0")).toBeInTheDocument();
    });

    // Open edit dialog for row 0
    await user.click(screen.getByTestId("invoice-row-actions-0"));
    await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));

    expect(screen.getByTestId("edit-field-code")).toBeInTheDocument();

    // Fill code
    const codeInput = screen.getByTestId("edit-field-code").querySelector("input")!;
    await user.type(codeInput, "SKU-USB-C");

    await user.click(screen.getByRole("button", { name: "Usar precio sugerido" }));
    await user.click(screen.getByRole("button", { name: "Usar precio sugerido" }));
    // Save dialog
    await user.click(screen.getByTestId("save-row-edit"));

    // New aliases already use the extracted name; correcting the code completes this row.
    expect(screen.getByTestId("valid-dot-0")).toBeInTheDocument();
    await waitForDraftReady();
    await waitFor(() => expect(screen.getByTestId("valid-dot-0")).toBeInTheDocument());
    expect(rowSave()).toBeEnabled();
  });

  it("keeps the file and draft through an uncertain confirmation and only retries the exact intent", async () => {
    setupCashBusiness();
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("FAC-RETRY"));
    vi.mocked(cashServices.sendCashMutation).mockRejectedValueOnce(new Error("Synthetic transport failure"));
    vi.mocked(cashServices.getCashReceipt).mockImplementationOnce(async (_, request_key) => ({
      status: "unconfirmed", request_key,
    }));
    vi.mocked(cashServices.getCashReceipt).mockImplementationOnce(async (_, request_key) => ({ status: "unconfirmed", request_key }));
    mockConfirmation();

    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic PDF"], "invoice.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-0");
    const stockAmountName = i18n.t("business:ocr_stock_amount");
    const row = await screen.findByTestId("invoice-row-0");
    expect(within(row).getByRole("textbox", { name: stockAmountName })).toHaveValue("1");
    await user.click(screen.getByTestId("invoice-row-actions-0"));
    await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));
    const editor = within(screen.getByRole("dialog"));
    expect(editor.getByLabelText(i18n.t("business:stock_tracking.track"))).toBeChecked();
    const editorStock = editor.getByRole("textbox", { name: stockAmountName });
    expect(editorStock).toHaveValue("1");
    await user.clear(editorStock);
    await user.type(editorStock, "7");
    await user.click(editor.getByRole("switch", { name: i18n.t("business:stock_tracking.allow_zero_sales") }));
    await user.click(screen.getByTestId("save-row-edit"));
    const stock = await within(row).findByRole("textbox", { name: stockAmountName });
    expect(stock).toHaveValue("7");
    expect(within(row).getByText(/Saldo guardado: 0/)).toBeInTheDocument();
    fireEvent.change(stock, { target: { value: "1,2345" } });
    expect(stock).toHaveAttribute("aria-invalid", "true");
    expect(stock).toHaveAccessibleDescription(i18n.t("business:stock_tracking.invalid"));
    fireEvent.change(stock, { target: { value: "12345" } });
    expect(stock).toHaveValue("12345");
    expect(stock).toHaveAttribute("aria-invalid", "false");
    expect(stock).toHaveAccessibleDescription(/Saldo resultante/);
    await user.clear(stock);
    await user.click(within(row).getByRole("button", { name: /Sumar al stock/ }));
    expect(stock).toHaveValue("");
    await user.type(stock, "0");
    expect(within(row).getByRole("button", { name: /Reemplazar el stock/ })).toBeInTheDocument();
    expect(within(row).getByText(/Saldo resultante: 0/)).toBeInTheDocument();
    await confirmSave();

    const check = await screen.findByRole("button", { name: i18n.t("business:cash.receipt_check") });
    expect(within(screen.getByRole("dialog", { name: "Guardar producto" })).getByRole("button", { name: "Guardar producto" })).toBeDisabled();
    expect(screen.getByTestId("invoice-file-input")).toBeDisabled();
    expect(screen.getByText(/Factura cargada: invoice.pdf/)).toBeInTheDocument();
    expect(mockOnSuccess).not.toHaveBeenCalled();
    await user.click(check);
    const [business, requestKey, command] = vi.mocked(cashServices.sendCashMutation).mock.calls[0];
    expect(cashServices.getCashReceipt).toHaveBeenCalledWith(business, requestKey, command);
    expect(command).toMatchObject({ operation: "ocr_product_save",
      fields: { provider_id: "8", item: {
        kind: "create", line: { quantity: 1 }, allow_zero_stock_sales: true, stock_action: { mode: "replace", quantity: 0 },
      } } });
    expect(command).not.toHaveProperty("file");
    expect(command).not.toHaveProperty("fields.invoice");
    await user.click(await screen.findByRole("button", { name: i18n.t("business:cash.receipt_retry") }));
    await waitFor(() => expect(screen.queryByTestId("invoice-row-0")).not.toBeInTheDocument());
    expect(vi.mocked(cashServices.sendCashMutation).mock.calls[1]).toEqual([business, requestKey, command]);
    expect(businessServices.analyzeInvoice).toHaveBeenCalledTimes(1);
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
    expect(businessServices.bulkCreateProducts).not.toHaveBeenCalled();
    expect(businessServices.bulkUpdateProducts).not.toHaveBeenCalled();
  });

  it("refreshes a conflicting product and requires reviewing its new version before confirming the same draft", async () => {
    setupCashBusiness();
    const catalogProduct = {
      id: "21", business_id: cashBusinessId, code: "SKU-CAS", name: "Catalog product",
      alias: "Catalog alias", version: 7, cost_price: 100, cost_price_tax: 119, sale_price: 150,
      stock: 10, track_stock: true, is_active: true,
    };
    const refreshedCatalog = deferred<Awaited<ReturnType<typeof businessServices.getProducts>>>();
    vi.mocked(businessServices.getProducts)
      .mockResolvedValueOnce({ data: [catalogProduct], meta: cashPage })
      .mockImplementationOnce(() => refreshedCatalog.promise);
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("FAC-CAS", catalogProduct.code));
    vi.mocked(cashServices.sendCashMutation).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 409, data: { message: "product:version_conflict" } },
    });
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    const file = new File(["synthetic PDF"], "concurrent.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-0");
    const stock = within(screen.getByTestId("invoice-row-0")).getByRole("textbox", { name: i18n.t("business:ocr_stock_amount") });
    expect(stock).toHaveValue("1");
    await user.clear(stock);
    await user.type(stock, "1,125");
    expect(screen.getByText(/Saldo resultante: 11,125/)).toBeInTheDocument();
    await confirmSave();

    await waitFor(() => expect(businessServices.getProducts).toHaveBeenCalledTimes(2));
    expect(within(screen.getByRole("dialog", { name: "Guardar producto" })).getByRole("button", { name: "Guardar producto" })).toBeDisabled();
    expect(screen.getByText(i18n.t("business:invoice_file_selected", { filename: file.name }))).toBeInTheDocument();
    expect(cashServices.sendCashMutation).toHaveBeenCalledTimes(1);
    expect(mockOnSuccess).not.toHaveBeenCalled();
    refreshedCatalog.resolve({
      data: [{ ...catalogProduct, name: "Updated catalog product", version: 8, stock: 8 }],
      meta: cashPage,
    });
    await closeSave();
    const accept = await screen.findByRole("button", { name: i18n.t("business:cash.ocr_use_reviewed_product") });
    expect(screen.getByText(/Updated catalog product/)).toBeInTheDocument();
    expect(screen.getByText(/^Saldo guardado: 8$/)).toBeInTheDocument();
    expect(rowSave()).toBeNull();
    await user.click(accept);
    await waitFor(() => expect(rowSave()).toBeEnabled());
    expect(stock).toHaveValue("1,125");
    expect(screen.getByText(/Saldo resultante: 9,125/)).toBeInTheDocument();
    await confirmSave();
    await waitFor(() => expect(screen.queryByTestId("invoice-row-0")).not.toBeInTheDocument());

    const [, oldKey, oldCommand] = vi.mocked(cashServices.sendCashMutation).mock.calls[0];
    const [, newKey, newCommand] = vi.mocked(cashServices.sendCashMutation).mock.calls[1];
    expect(newKey).not.toBe(oldKey);
    expect(oldCommand).toMatchObject({ fields: { item: { product_id: "21", expected_version: 7, stock_action: { mode: "add", quantity: 1.125 } } } });
    expect(newCommand).toMatchObject({ operation: "ocr_product_save", fields: {
      provider_id: "8",
      item: { product_id: "21", expected_version: 8, stock_action: { mode: "add", quantity: 1.125 } },
    } });
    expect(newCommand).not.toHaveProperty("file");
    expect(businessServices.analyzeInvoice).toHaveBeenCalledTimes(1);
  });

  it("saves a product without invoice fields and keeps the other pending row", async () => {
    setupCashBusiness();
    const analysis = syntheticAnalysis("FAC-CASH");
    analysis.data.items.push({ ...analysis.data.items[0], code: "SECOND", name: "Segundo producto" });
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(analysis);
    mockConfirmation();
    renderWithClient(<ProductInvoiceImport businessId={cashBusinessId} onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "source.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await screen.findByTestId("invoice-row-1");
    expect(screen.queryByTestId("invoice-date-field")).not.toBeInTheDocument();
    expect(screen.queryByTestId("invoice-total-field")).not.toBeInTheDocument();
    expect(screen.queryByTestId("invoice-code-field")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: i18n.t("business:cash.category_add") })).not.toBeInTheDocument();

    await user.click(rowSave()!);
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();
    await closeSave();
    await confirmSave();
    await waitFor(() => expect(screen.queryByText("Synthetic SYNTHETIC-NEW")).not.toBeInTheDocument());
    expect(screen.getAllByText("Segundo producto")[0]).toBeVisible();
    expect(rowSave()).toBeEnabled();
    expect(cashServices.sendCashMutation).toHaveBeenCalledOnce();
    expect(cashServices.sendCashMutation).toHaveBeenCalledWith(cashBusinessId, expect.any(String), {
      operation: "ocr_product_save",
      fields: { provider_id: "8", item: expect.objectContaining({ kind: "create" }) },
    });
  });

  it("renders image preview inside dropzone for images, PDF icon for PDFs, and overwrites when a new file is uploaded", async ({ onTestFinished }) => {
    const preview = "blob:http://localhost/invoice-preview";
    const createPreview = vi.spyOn(URL, "createObjectURL").mockReturnValue(preview);
    const revokePreview = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    onTestFinished(() => {
      createPreview.mockRestore();
      revokePreview.mockRestore();
    });
    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    // Drop one image before replacing it via the file chooser.
    const imgFile = new File(["fake image content"], "factura-foto.png", {
      type: "image/png",
    });
    const fileInput = screen.getByTestId("invoice-file-input") as HTMLInputElement;
    const dropzone = screen.getByRole("button", { name: /Haz clic o arrastra tu factura aquí/i });
    expect(fileInput.multiple).toBe(false);
    fireEvent.drop(dropzone, { dataTransfer: { files: [imgFile] } });

    // Image preview is rendered
    const previewImg = within(dropzone).getByRole("img", { name: "factura-foto.png" });
    expect(previewImg).toHaveAttribute("src", preview);
    expect(screen.getByText(/Factura cargada: factura-foto.png/i)).toBeInTheDocument();

    // 2. Upload PDF to overwrite
    const pdfFile = new File(["fake pdf content"], "factura-doc.pdf", {
      type: "application/pdf",
    });
    await user.upload(fileInput, pdfFile);

    // Image preview is gone and replaced by PDF file
    expect(screen.queryByRole("img", { name: "factura-foto.png" })).not.toBeInTheDocument();
    expect(screen.getByText(/Factura cargada: factura-doc.pdf/i)).toBeInTheDocument();
    expect(revokePreview).toHaveBeenCalledWith(preview);
  });

  it("applies the individual product creation design and bidirectional automatic recalculation in the extracted item edit modal", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-AUTOCALC-1",
      total_amount: 10000,
      data: {
        items: [
          {
            code: "SKU-AUTO",
            name: "Producto Auto Calc",
            quantity: 2,
            unit_price: 1000,
            total_price: 2000,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("invoice-row-actions-0")).toBeInTheDocument();
    });

    // Open edit modal
    await user.click(screen.getByTestId("invoice-row-actions-0"));
    await user.click(screen.getByRole("menuitem", { name: "Editar fila" }));

    // Modal title & Core active switch
    expect(screen.getByRole("heading", { name: /Editar Producto Extraído/i })).toBeInTheDocument();
    expect(screen.getByTestId("edit-field-active-switch")).toBeInTheDocument();

    const costInput = screen.getByTestId("edit-field-cost").querySelector("input")!;
    const taxRateInput = screen.getByTestId("edit-field-tax-rate").querySelector("input")!;
    const costTaxInput = screen.getByTestId("edit-field-cost-tax").querySelector("input")!;
    const saleInput = screen.getByTestId("edit-field-sale").querySelector("input")!;

    // Initial values
    expect(costInput).toHaveValue("1000");
    expect(taxRateInput).toHaveValue(19);
    expect(costTaxInput).toHaveValue("1190");
    expect(screen.queryByTestId("edit-field-margin")).not.toBeInTheDocument();
    expect(saleInput).toHaveValue("1550");

    // 1. Changing cost recalculates gross cost, preserving the editable sale price
    await user.clear(costInput);
    await user.type(costInput, "2.000,75");
    expect(costTaxInput).toHaveValue("2380");
    expect(saleInput).toHaveValue("1550");

    // 2. Changing tax rate recalculates gross cost, preserving the editable sale price
    await user.clear(taxRateInput);
    await user.type(taxRateInput, "10");
    expect(costInput).toHaveValue("2000");
    expect(costTaxInput).toHaveValue("2200");
    expect(saleInput).toHaveValue("1550");

    // 3. Changing gross cost recalculates net cost, preserving the editable sale price
    await user.clear(costTaxInput);
    await user.type(costTaxInput, "3300");
    expect(costInput).toHaveValue("3000");
    expect(saleInput).toHaveValue("1550");

    // 4. Changing sale price preserves costs
    await user.clear(saleInput);
    await user.type(saleInput, "4950");
    expect(costInput).toHaveValue("3000");
    expect(costTaxInput).toHaveValue("3300");

    // 5. Save changes
    await user.click(screen.getByTestId("save-row-edit"));

    // Modal is closed
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /Editar Producto Extraído/i })).not.toBeInTheDocument();
    });

    // Row reflects updated data in table
    expect(screen.getByText(/\$3[.,]000/)).toBeInTheDocument();
    expect(screen.getByText(/\$4[.,]950/)).toBeInTheDocument();
    expect(screen.queryByTestId("edit-field-margin")).not.toBeInTheDocument();
  }, 15_000);

  it("shows only the stock column after alias and keeps the historical cells aligned", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123", provider_id: "prov-1", code: "FAC-DETAILS", total_amount: 5000,
      data: { items: [{ code: "SKU-EXISTING", name: "Producto existente", quantity: 3, unit_price: 1000, total_price: 3000 }] },
    });
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const row = await screen.findByTestId("invoice-row-0");
    const history = screen.getByTestId("historical-row-0");
    const headings = screen.getAllByRole("columnheader").map(cell => cell.textContent);
    const aliasIndex = headings.indexOf(i18n.t("business:product_alias"));
    expect(aliasIndex).toBeGreaterThan(-1);
    expect(headings).not.toContain(i18n.t("business:pos.invoice_quantity"));
    expect(headings[aliasIndex + 1]).toBe(i18n.t("business:product_stock"));
    expect(row.children).toHaveLength(10);
    expect(history.children).toHaveLength(10);
    expect(within(row).getByRole("rowheader")).toHaveTextContent("Producto existente");
    expect(within(history).getByRole("rowheader")).toBe(history.children.item(1));
    expect(row.children.item(aliasIndex + 1)).toHaveTextContent("—");
    expect(within(row).queryByRole("textbox", { name: i18n.t("business:ocr_stock_amount") })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Disponibilidad" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cantidad de la factura y disponibilidad/ })).not.toBeInTheDocument();
    expect(screen.getByTestId("invoice-results-section")).toBeInTheDocument();
    expect(businessServices.analyzeInvoice).toHaveBeenCalledOnce();
    expect(businessServices.createInvoiceWithFile).not.toHaveBeenCalled();
    expect(businessServices.bulkUpdateProducts).not.toHaveBeenCalled();
  });

  it("restores keyboard focus to the review control when an alias edit replaces its row", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce(syntheticAnalysis("FAC-FOCUS"));
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    const aliasReview = await screen.findByTestId("review-invoice-alias-0");
    aliasReview.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: i18n.t("business:invoice_alias_review_title") });
    const alias = within(dialog).getByRole("textbox");
    await user.clear(alias);
    await user.type(alias, "Alias revisado{Enter}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("review-invoice-alias-0")).toHaveFocus());
    expect(within(screen.getByTestId("invoice-row-0")).getByText("Alias revisado")).toBeInTheDocument();
    expect(cashServices.sendCashMutation).not.toHaveBeenCalled();
  });

  it("compares the default 30 percent sale against historical price without historical action buttons", async () => {
    vi.mocked(businessServices.getProductLogs).mockResolvedValueOnce({
      data: [
        {
          id: "log-sku-hist",
          product_id: "prod-existing-1",
          code: "SKU-EXISTING",
          name: "Producto Existente Historial",
          cost_price: 5000,
          cost_price_tax: 5950,
          sale_price: 8330,
          stock: 10,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ],
      meta: { total_items: 1, page: 1, limit: 10, total_pages: 1 },
    });

    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-HIST-1",
      total_amount: 10000,
      data: {
        items: [
          {
            code: "SKU-EXISTING",
            name: "Producto Existente Factura",
            quantity: 4,
            unit_price: 8000,
            total_price: 32000,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("invoice-row-0")).toBeInTheDocument();
    });

    // Margin is synchronized to 40% in both main row and historical sub-row
    expect(screen.queryByText("40%")).not.toBeInTheDocument();

    // Price diff indicator is rendered with red up arrow and +60%
    const priceDiffBadge = screen.getByTestId("price-diff-0");
    expect(priceDiffBadge).toBeInTheDocument();
    expect(priceDiffBadge).toHaveTextContent("+48%");

    // Historical comparison sub-row is rendered directly below
    const historicalRow = screen.getByTestId("historical-row-0");
    expect(historicalRow).toBeInTheDocument();
    expect(historicalRow).toHaveTextContent("Histórico");
    expect(historicalRow).toHaveTextContent("SKU-EXISTING");
    expect(historicalRow).toHaveTextContent("Producto Existente Historial");
    expect(historicalRow).toHaveTextContent(/\$8[.,]330/);

    // Historical row does not have action buttons (no edit/delete)
    expect(historicalRow.querySelector('[data-testid^="edit-row"]')).toBeNull();
    expect(historicalRow.querySelector('[data-testid^="delete-row"]')).toBeNull();
  });

  it("displays down arrow when sale price decreases compared to historical product", async () => {
    vi.mocked(businessServices.getProductLogs).mockResolvedValueOnce({
      data: [
        {
          id: "log-sku-decrease",
          product_id: "prod-existing-1",
          code: "SKU-EXISTING",
          name: "Producto Existente Historial",
          cost_price: 10000,
          cost_price_tax: 11900,
          sale_price: 14280,
          stock: 10,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ],
      meta: { total_items: 1, page: 1, limit: 10, total_pages: 1 },
    });

    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-DECR-1",
      total_amount: 10000,
      data: {
        items: [
          {
            code: "SKU-EXISTING",
            name: "Producto Existente Factura",
            quantity: 2,
            unit_price: 6000,
            total_price: 12000,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("invoice-row-0")).toBeInTheDocument();
    });

    const priceDiffBadge = screen.getByTestId("price-diff-0");
    expect(priceDiffBadge).toBeInTheDocument();
    expect(priceDiffBadge).toHaveTextContent("-35%");
  });

  it("smoothly scrolls down and focuses on the results section after successful invoice analysis", async () => {
    const scrollIntoViewMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-SCROLL-TEST",
      total_amount: 5000,
      data: {
        items: [
          {
            code: "SKU-SCROLL-1",
            name: "Producto Con Scroll",
            quantity: 1,
            unit_price: 2500,
            total_price: 2500,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("invoice-results-section")).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(scrollIntoViewMock).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "start",
      });
    });
  });

  it("displays an error alert and allows retrying when invoice analysis fails", async () => {
    const error503 = {
      isAxiosError: true,
      name: "AxiosError",
      message: "Request failed with status code 503",
      response: {
        status: 503,
        data: {
          message:
            "El servicio de inteligencia artificial está experimentando alta demanda temporalmente. Por favor, reintente en unos instantes.",
        },
      },
    };

    vi.mocked(businessServices.analyzeInvoice).mockRejectedValueOnce(error503);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy pdf"], "factura.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("invoice-file-input"), file);
    await user.click(screen.getByTestId("analyze-invoice-btn"));

    // Alert with error message and retry button appears
    await waitFor(() => {
      expect(screen.getByTestId("retry-analyze-btn")).toBeInTheDocument();
    });
    expect(
      screen.getByText(
        /El servicio de inteligencia artificial está experimentando alta demanda temporalmente/i
      )
    ).toBeInTheDocument();

    // Now mock success for the retry
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-RETRY-OK",
      total_amount: 10000,
      data: {
        items: [
          {
            code: "SKU-RETRY-1",
            name: "Producto Reintentado",
            quantity: 2,
            unit_price: 5000,
            total_price: 10000,
          },
        ],
      },
    });

    // Click retry button
    await user.click(screen.getByTestId("retry-analyze-btn"));

    // Successfully renders the results section and provisional table
    await waitFor(() => {
      expect(screen.getByTestId("invoice-results-section")).toBeInTheDocument();
    });
    expect(screen.getByTestId("invoice-results-section")).toBeInTheDocument();
    expect(screen.getAllByText("Producto Reintentado")[0]).toBeInTheDocument();
  });

  it("analyzes invoice with Mistral OCR when selecting Mistral, sending the selected instance ID", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-MISTRAL-001",
      total_amount: 32000,
      data: {
        issue_date: "2026-03-16",
        items: [
          {
            code: "SKU-MIST-1",
            name: "Harina Pan Mistral",
            quantity: 4,
            cost_price: 6000,
            cost_price_tax: 7140,
            unit_price: 7140,
            total_price: 28560,
          },
        ],
      },
    });

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["%PDF-1.4 mock content"], "factura_mistral.pdf", {
      type: "application/pdf",
    });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    // Select Mistral from AI Provider dropdown
    await openAiSelection();
    const aiProviderTrigger = screen.getByRole("button", { name: /Proveedor de IA/i });
    await user.click(aiProviderTrigger);
    const mistralOption = await screen.findByRole("option", { name: /Gemini Secundario/i });
    await user.click(mistralOption);
    await closeAiSelection();

    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    expect(analyzeBtn).toBeInTheDocument();
    expect(analyzeBtn).not.toBeDisabled();

    await user.click(analyzeBtn);

    await waitFor(() => {
      expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(
        expect.objectContaining({
          business_id: "biz-123",
          provider_id: "prov-1",
          ai_provider: "gemini",
        })
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("invoice-results-section")).toBeInTheDocument();
    });
    expect(screen.getByTestId("invoice-results-section")).toBeInTheDocument();
  });

  it("disables the analyze button when selected provider has can_use_model=false", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([{ id: "ai-primary", key: "gemini", name: "Google Gemini", mode: "api_key", is_active: true, can_use_model: true, is_default: true, use_api_key: true, default_mode: "api_key", fields: { selected_model: "model-current" } }, { id: "ai-secondary", key: "gemini", name: "Gemini Secundario", mode: "api_key", is_active: true, can_use_model: false, use_api_key: true, default_mode: "api_key", fields: { selected_model: "model-secondary" } }]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    expect(analyzeBtn).not.toBeDisabled();

    // Select Mistral (which is inactive / can_use_model=false)
    await openAiSelection();
    const aiProviderTrigger = screen.getByRole("button", { name: /Proveedor de IA/i });
    await user.click(aiProviderTrigger);
    const mistralOption = await screen.findByRole("option", { name: /Gemini Secundario/i });
    await user.click(mistralOption);
    await closeAiSelection();

    await waitFor(() => {
      expect(analyzeBtn).toBeDisabled();
    });
  });

  it("disables the analyze button when default provider has can_use_model=false, and enables when selecting an active provider", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([{ id: "ai-primary", key: "gemini", name: "Google Gemini", mode: "api_key", is_active: true, can_use_model: false, is_default: true, use_api_key: true, default_mode: "api_key", fields: { selected_model: "model-current" } }, { id: "ai-secondary", key: "gemini", name: "Gemini Secundario", mode: "api_key", is_active: true, can_use_model: true, use_api_key: true, default_mode: "api_key", fields: { selected_model: "model-secondary" } }]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    // Gemini is default, but inactive -> button disabled
    await waitFor(() => {
      expect(analyzeBtn).toBeDisabled();
    });

    // Select Mistral (which is active)
    await openAiSelection();
    const aiProviderTrigger = screen.getByRole("button", { name: /Proveedor de IA/i });
    await user.click(aiProviderTrigger);
    const mistralOption = await screen.findByRole("option", { name: /Gemini Secundario/i });
    await user.click(mistralOption);
    await closeAiSelection();

    await waitFor(() => {
      expect(analyzeBtn).not.toBeDisabled();
    });
  });

  it("renders dynamic provider options from array response and respects can_use_model and thinking support", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([
      {
        id: "prov-gemini",
        key: "gemini",
        name: "Google Gemini",
        mode: "agentic",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: true,
        use_agentic: true,
        default_mode: "agentic",
        fields: {
          selected_model: "gemini-3.8-flash",
          enable_extended_thinking: true,
          available_models: [{ id: "gemini-3.8-flash", capabilities: ["reasoning"] }],
        },
        default_model: "gemini-3.8-flash",
        ocr_model: null,
        supports_thinking: true,
        extended_thinking_enabled: true,
      },
      {
        id: "prov-mistral",
        key: "gemini",
        name: "Gemini Secundario",
        mode: "api_key",
        is_active: true,
        can_use_model: false,
        error: "No cuenta con API Keys activas",
        is_default: false,
        use_api_key: true,
        default_mode: "agentic",
        fields: {
          selected_model: "mistral-large-latest",
        },
        default_model: "mistral-large-latest",
        ocr_model: null,
        supports_thinking: false,
        extended_thinking_enabled: false,
      },
    ]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    expect(screen.queryByTestId("use-thinking-mode-checkbox")).not.toBeInTheDocument();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");

    await waitFor(() => {
      expect(analyzeBtn).not.toBeDisabled();
      expect(screen.queryByRole("group", { name: "Razonamiento" })).not.toBeInTheDocument();
    });

    // Switch to Mistral (disabled and no thinking support)
    await openAiSelection();
    const aiProviderTrigger = screen.getByRole("button", { name: /Proveedor de IA/i });
    await user.click(aiProviderTrigger);
    const mistralOption = await screen.findByRole("option", { name: /Gemini Secundario/i });
    await user.click(mistralOption);
    await closeAiSelection();

    await waitFor(() => {
      expect(analyzeBtn).toBeDisabled();
      expect(screen.queryByTestId("use-thinking-mode-checkbox")).not.toBeInTheDocument();
    });
  });

  it("keeps the assigned model when OCR focus is configured and sends the saved Agentic level", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([
      {
        id: "prov-mistral-ocr",
        key: "gemini",
        name: "Gemini Secundario",
        mode: "agentic",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: true,
        use_agentic: true,
        default_mode: "agentic",
        fields: {
          selected_model: "mistral-large-latest",
          ocr_model: "mistral-large-latest",
          enable_extended_thinking: true,
          thinking_level: "medium",
          available_models: [{ id: "mistral-large-latest", capabilities: ["reasoning"] }],
        },
        default_model: "mistral-large-latest",
        ocr_model: "mistral-large-latest",
        supports_thinking: true,
        extended_thinking_enabled: true,
      },
    ]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);


    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    await user.click(analyzeBtn);

    await waitFor(() => {
      expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(
        expect.objectContaining({
          ai_provider: "gemini",
          ai_provider_id: "prov-mistral-ocr",
          model: "mistral-large-latest",
          model_type: "default",
          thinking_level: "medium",
          extended_thinking: undefined,
        })
      );
    });
  });

  it("sends the selected API model's reasoning preference without inheriting Agentic or Web options", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([{
      id: 'api-instance', key: 'openai', name: 'API connection', mode: 'api_key', is_active: true,
      can_use_model: true, is_default: true, use_api_key: true, default_mode: 'api_key',
      fields: { api_key: { selected_model: 'account-model', thinking_levels: { 'account-model': 'high' }, thinking_level: 'low' },
        agentic: { thinking_level: 'medium' }, },
    }]);
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: 'biz-123', provider_id: 'prov-1', code: 'SYNTHETIC-API', total_amount: null,
      data: { issue_date: undefined, items: [] },
    });
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId('invoice-file-input'), new File(['synthetic'], 'invoice.pdf', { type: 'application/pdf' }));
    const analyze = screen.getByTestId('analyze-invoice-btn');
    await waitFor(() => expect(analyze).toBeEnabled());
    await user.click(analyze);
    await waitFor(() => expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(expect.objectContaining({
      ai_provider_id: 'api-instance', mode: 'api_key', model: 'account-model', thinking_level: 'high',
      extended_thinking: undefined,
    })));
    expect(vi.mocked(businessServices.analyzeInvoice).mock.calls[0][0]).not.toHaveProperty('engine');
  });

  it("shows saved model and intensity defaults and sends exact local selector overrides", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([{
      id: "api-local-selection", key: "openai", name: "API selection", mode: "api_key", is_active: true,
      can_use_model: true, is_default: true, use_api_key: true, default_mode: "api_key",
      fields: { api_key: { selected_model: "account-model", thinking_levels: { "account-model": "high" }, thinking_level: "low" } },
    }]);
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123", provider_id: "prov-1", code: "LOCAL-SELECTION", total_amount: 0, data: { items: [] },
    });
    renderWithClient(<ProductInvoiceImport businessId="biz-123" onCancel={mockOnCancel} onSuccess={mockOnSuccess} />);
    await selectProvider();
    await user.upload(screen.getByTestId("invoice-file-input"), new File(["synthetic"], "synthetic.pdf", { type: "application/pdf" }));
    await openAiSelection();
    expect(within(screen.getByTestId("ai-model-select")).getByText(`account-model (${i18n.t("business:default_badge")})`)).toBeInTheDocument();
    expect(within(screen.getByTestId("ai-intensity-select")).getByText(i18n.t("ai_providers:detail.level_high"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: i18n.t("business:select_ai_model_label") }));
    await user.click(screen.getByRole("option", { name: "synthetic-alternative-model" }));
    await user.click(screen.getByRole("button", { name: i18n.t("business:select_ai_intensity_label") }));
    await user.click(screen.getByRole("option", { name: i18n.t("ai_providers:detail.level_medium") }));
    await closeAiSelection();
    expect(aiSelectionTrigger()).toHaveAccessibleDescription(/synthetic-alternative-model.*API selection/);
    await openAiSelection();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(aiSelectionTrigger()).toHaveFocus());
    expect(screen.queryByRole("dialog", { name: "Configuración de IA" })).not.toBeInTheDocument();
    await user.click(screen.getByTestId("analyze-invoice-btn"));
    await waitFor(() => expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(expect.objectContaining({
      ai_provider_id: "api-local-selection", mode: "api_key", model: "synthetic-alternative-model", thinking_level: "medium",
    })));
  });

  it("auto-selects the default provider with badge and shows mode select with active mode when single or multiple active modes exist", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([
      {
        id: "prov-gemini",
        key: "gemini",
        name: "Google Gemini",
        mode: "agentic",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: true,
        use_agentic: true,
        default_mode: "agentic",
        fields: {
          selected_model: "gemini-2.5-pro",
        },
        default_model: "gemini-2.5-pro",
        ocr_model: null,
        supports_thinking: false,
        extended_thinking_enabled: false,
      },
      {
        id: "prov-mistral",
        key: "gemini",
        name: "Gemini Secundario",
        mode: "api_key",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: false,
        use_api_key: true,
        default_mode: "agentic",
        fields: {
          selected_model: "mistral-large-latest",
        },
        default_model: "mistral-large-latest",
        ocr_model: null,
        supports_thinking: false,
        extended_thinking_enabled: false,
      },
    ]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    await openAiSelection();
    await waitFor(() => {
      expect(screen.getByTestId("ai-provider-select")).toBeInTheDocument();
      expect(screen.getByText(/Google Gemini \(Predeterminado\)/i)).toBeInTheDocument();
    });

    expect(screen.getByTestId("ai-mode-select")).toBeInTheDocument();

    // Now switch provider to Mistral (which has only 1 mode: use_api_key)
    const aiProviderTrigger = screen.getByRole("button", { name: /Proveedor de IA/i });
    await user.click(aiProviderTrigger);
    const mistralOption = await screen.findByRole("option", { name: "Gemini Secundario" });
    await user.click(mistralOption);

    // Now ai-mode-select should remain visible, displaying only the active Api Key mode
    await waitFor(() => {
      expect(screen.getByTestId("ai-mode-select")).toBeInTheDocument();
      expect(screen.getByTestId("ai-mode-select")).toHaveTextContent(/API key/i);
    });
  });

  it("renders mode selector with only Api Key option when OpenAI provider (Chatgpt pega) is configured with api_key", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([
      {
        id: "prov-chatgpt",
        key: "openai",
        name: "Chatgpt pega",
        mode: "api_key",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: true,
        use_api_key: true,
        use_agentic: false,
        default_mode: "api_key",
        fields: {
          selected_model: "gpt-4o",
        },
        default_model: "gpt-4o",
        ocr_model: null,
        supports_thinking: false,
        extended_thinking_enabled: false,
      },
    ]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    await openAiSelection();
    await waitFor(() => {
      expect(screen.getByTestId("ai-provider-select")).toBeInTheDocument();
      expect(within(screen.getByTestId("ai-provider-select")).getByText(/Chatgpt pega/i)).toBeInTheDocument();
    });

    // The mode selector should be visible right next to the provider selector
    const modeSelect = screen.getByTestId("ai-mode-select");
    expect(modeSelect).toBeInTheDocument();
    expect(modeSelect).toHaveTextContent(/API key/i);

    // Opening the mode selector should only show the Api Key option
    const modeTrigger = screen.getByRole("button", { name: /Método de Conexión/i });
    await user.click(modeTrigger);

    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent(/API key/i);
  });

  it("passes the selected mode to analyzeInvoice when user changes connection mode", async () => {
    vi.mocked(businessServices.analyzeInvoice).mockResolvedValueOnce({
      business_id: "biz-123",
      provider_id: "prov-1",
      code: "FAC-MODE-001",
      total_amount: 10000,
      data: {
        issue_date: "2026-03-20",
        items: [],
      },
    });

    vi.mocked(businessServices.verifyIaProviders).mockImplementationOnce(async () => [
      {
        id: "prov-gemini",
        key: "gemini",
        name: "Google Gemini",
        mode: "agentic",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: true,
        use_agentic: true,
        use_api_key: true,
        default_mode: "agentic",
        fields: {
          agentic: { selected_model: "synthetic-agentic-model" },
          api_key: { selected_model: "synthetic-api-model" },
        },
        default_model: "gemini-2.5-pro",
        ocr_model: null,
        supports_thinking: false,
        extended_thinking_enabled: false,
      },
    ]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    await openAiSelection();
    const modeSelectTrigger = await screen.findByRole("button", { name: /Método de Conexión/i });
    await user.click(modeSelectTrigger);

    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([{
      id: "prov-gemini", key: "gemini", name: "Google Gemini", mode: "api_key", active_mode: "api_key",
      is_active: true, can_use_model: true, error: null, is_default: true,
      use_agentic: true, use_api_key: true, default_mode: "agentic",
      fields: { agentic: { selected_model: "synthetic-agentic-model" }, api_key: { selected_model: "synthetic-api-model" } },
    }]);
    // Explicitly select the other supported mode
    const webOption = await screen.findByRole("option", { name: /API key/i });
    await user.click(webOption);
    await closeAiSelection();

    // Click analyze
    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    await waitFor(() => expect(analyzeBtn).toBeEnabled());
    await user.click(analyzeBtn);

    await waitFor(() => {
      expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(
        expect.objectContaining({
          business_id: "biz-123",
          provider_id: "prov-1",
          ai_provider: "gemini",
          mode: "api_key",
        })
      );
    });
  });

  it("does not invent a thinking level when agentic configuration omits it", async () => {
    vi.mocked(businessServices.verifyIaProviders).mockResolvedValueOnce([
      {
        id: "prov-agentic-only",
        key: "gemini",
        name: "Google Gemini",
        mode: "agentic",
        is_active: true,
        can_use_model: true,
        error: null,
        is_default: true,
        use_agentic: true,
        default_mode: "agentic",
        fields: {
          agentic: {
            selected_model: "gemini-2.5-pro",
          },
        },
        default_model: "gemini-2.5-pro",
        ocr_model: null,
        supports_thinking: true,
        extended_thinking_enabled: true,
      },
    ]);

    renderWithClient(
      <ProductInvoiceImport
        businessId="biz-123"
        onCancel={mockOnCancel}
        onSuccess={mockOnSuccess}
      />
    );

    await selectProvider();

    const file = new File(["dummy"], "factura.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("invoice-file-input");
    await user.upload(fileInput, file);

    // Thinking checkbox must NOT be rendered in agentic mode
    expect(screen.queryByTestId("use-thinking-mode-checkbox")).not.toBeInTheDocument();

    const analyzeBtn = screen.getByTestId("analyze-invoice-btn");
    await user.click(analyzeBtn);

    await waitFor(() => {
      expect(businessServices.analyzeInvoice).toHaveBeenCalledWith(
        expect.objectContaining({
          business_id: "biz-123",
          provider_id: "prov-1",
          ai_provider: "gemini",
          ai_provider_id: "prov-agentic-only",
          mode: "agentic",
          thinking_level: undefined,
          extended_thinking: undefined,
        })
      );
    });
  });
  it("preserves zero quantities and flags absent or infinite extraction values", () => {
    const base = { code: "ZERO", name: "Zero stock", quantity: 0, cost_price: 0, cost_price_tax: 0 };
    expect(mapExtractedItemsToRows([base], [])[0]).toMatchObject({ quantity: 0, cost_price: 0, cost_price_tax: 0, sale_price: 0, stockReview: { tracking: true, observedBalance: 0, allowZeroSales: false }, isValid: true });
    expect(mapExtractedItemsToRows([{ ...base, quantity: null }], [])[0].isValid).toBe(false);
    expect(mapExtractedItemsToRows([{ ...base, quantity: Infinity }], [])[0].isValid).toBe(false);
    expect(mapExtractedItemsToRows([{ ...base, cost_price: Infinity, cost_price_tax: null }], [])[0].isValid).toBe(false);
  });
  it("calculates extracted unit prices using the selected supplier tax", () => {
    const [row] = mapExtractedItemsToRows([{ code: "TAX", name: "Taxed", unit_price: 100, quantity: 1 }], [], [], 10);
    expect(row.cost_price_tax).toBe(110);
    expect(row.sale_price).toBe(140);
  });
  it("requires duplicate SKU rows to be reviewed and clears the error after removal", () => {
    const rows = mapExtractedItemsToRows([
      { code: "SKU", name: "First", quantity: 1, unit_price: 100 },
      { code: " sku ", name: "Repeated", quantity: 2, unit_price: 100 },
    ], []);
    expect(rows.every((row) => !row.isValid)).toBe(true);
    expect(rows[0].errors.join(" ")).toMatch(/repetido/i);
    expect(validateInvoiceRows([{ ...rows[0], alias: "Reviewed SKU", alias_reviewed: true, sale_price: 130 }])[0].isValid).toBe(true);
  });
  it("does not calculate price changes from invalid values", () => {
    expect(calculatePriceDiff(NaN, 100)).toBeNull();
    expect(calculatePriceDiff(100, Infinity)).toBeNull();
  });

});
