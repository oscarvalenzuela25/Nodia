import { act, cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import InvoicePreviewModal, { DemoInvoicePreview } from "../../../../../../../modules/business/pages/BusinessDetail/components/InvoicesTab/components/InvoicePreviewModal/InvoicePreviewModal";
import * as businessServices from "../../../../../../../modules/business/infrastructure/services";
import * as demoAccounting from "../../../../../../../modules/business/infrastructure/demoBusinessAccountingReads";
import type { InvoiceEntity } from "../../../../../../../modules/business/infrastructure/types";
import useAuthStore from "../../../../../../../store/authStore";
import { sileo } from "sileo";

vi.mock("sileo", () => ({
  sileo: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../../../../../../../modules/business/infrastructure/services", () => ({
  getInvoiceViewUrl: vi.fn(),
}));

vi.mock("../../../../../../../modules/business/infrastructure/demoBusinessAccountingReads", () => ({
  getDemoInvoiceAttachment: vi.fn(),
}));

vi.mock("../../../../../../../demo/demoQuerySync", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../../../../demo/demoQuerySync")>();
  return { ...original, canUseDemoMarketData: vi.fn(() => true) };
});

const mockInvoiceImage: InvoiceEntity = {
  id: "inv-img-1",
  business_id: "biz-123",
  code: "FAC-IMAGE-001",
  total_amount: 350000,
  path_storage: "invoices/biz-123/receipt.png",
  data: {
    issue_date: "2026-03-01",
    notes: "Factura en imagen",
  },
  is_active: true,
  created_at: "2026-03-01T10:00:00Z",
};

const mockInvoicePdf: InvoiceEntity = {
  id: "inv-pdf-2",
  business_id: "biz-123",
  code: "FAC-PDF-002",
  total_amount: 850000,
  path_storage: "invoices/biz-123/document.pdf",
  data: {
    issue_date: "2026-03-02",
    notes: "Factura en PDF",
  },
  is_active: true,
  created_at: "2026-03-02T10:00:00Z",
};

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });

let queryClient: QueryClient;
const renderWithClient = (ui: ReactElement) => {
  queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};

describe("InvoicePreviewModal Component", () => {
  const user = userEvent.setup();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    useAuthStore.setState({
      token: "test-token",
      user: { id: "1", name: "Cuenta de prueba" },
      expiresAt: Date.now() + 60_000,
      sessionStatus: "authenticated",
      sessionVersion: 1,
    });
  });

  afterEach(async () => {
    cleanup();
    await queryClient?.cancelQueries();
    queryClient?.clear();
    useAuthStore.setState(useAuthStore.getInitialState());
    vi.unstubAllGlobals();
  });

  it("renders image preview when invoice is an image", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc",
      path_storage: "invoices/biz-123/receipt.png",
    });

    renderWithClient(
      <InvoicePreviewModal
        open={true}
        onClose={mockOnClose}
        invoice={mockInvoiceImage}
      />
    );

    expect(screen.getByRole("heading", { name: "Visualización de Factura" })).toBeInTheDocument();
    expect(screen.getByText(/Código \/ Folio: FAC-IMAGE-001/i)).toBeInTheDocument();
    expect(screen.getByText("receipt.png")).toBeInTheDocument();

    await waitFor(() => {
      const img = screen.getByTestId("preview-image");
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute(
        "src",
        "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc"
      );
    });

    expect(screen.getByTestId("preview-open-new-tab-btn")).toBeInTheDocument();
  });

  it("renders iframe preview when invoice is a PDF", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/document.pdf?sig=xyz",
      path_storage: "invoices/biz-123/document.pdf",
    });

    renderWithClient(
      <InvoicePreviewModal
        open={true}
        onClose={mockOnClose}
        invoice={mockInvoicePdf}
      />
    );

    await waitFor(() => {
      const iframe = screen.getByTestId("preview-iframe");
      expect(iframe).toBeInTheDocument();
      expect(iframe).toHaveAttribute(
        "src",
        "https://r2.storage.nodia.app/invoices/biz-123/document.pdf?sig=xyz"
      );
    });
  });

  it("moves focus to the recovered attachment without waiting for the parent dialog to exit", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl)
      .mockRejectedValueOnce(new Error("Unavailable attachment"))
      .mockResolvedValueOnce({ url: "/qa-receipt.png", path_storage: mockInvoiceImage.path_storage });
    renderWithClient(
      <InvoicePreviewModal open onClose={mockOnClose} invoice={mockInvoiceImage} />,
    );
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    retry.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByTestId("preview-image")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("region", { name: "Visualizar archivo" })).toHaveFocus());
  });

  it("shows a hyphen after Código / Folio when the code is missing", () => {
    renderWithClient(<InvoicePreviewModal open onClose={mockOnClose}
      invoice={{ ...mockInvoiceImage, code: null, path_storage: "" }} />);

    expect(screen.getByText("Código / Folio: -")).toBeInTheDocument();
  });

  it("shows error alert and allows retrying when fetch fails", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockRejectedValueOnce(
      new Error("Failed to load")
    );

    renderWithClient(
      <InvoicePreviewModal
        open={true}
        onClose={mockOnClose}
        invoice={mockInvoiceImage}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText("No se pudo cargar la vista previa del archivo")
      ).toBeInTheDocument();
    });

    // Provide successful response for retry
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc",
      path_storage: "invoices/biz-123/receipt.png",
    });

    const retryBtn = screen.getByRole("button", { name: /reintentar/i });
    await user.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByTestId("preview-image")).toBeInTheDocument();
    });
  });

  it("copies path to clipboard and calls sileo.success", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc",
      path_storage: "invoices/biz-123/receipt.png",
    });

    const writeTextSpy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();

    renderWithClient(
      <InvoicePreviewModal
        open={true}
        onClose={mockOnClose}
        invoice={mockInvoiceImage}
      />
    );

    const copyBtn = screen.getByTestId("preview-copy-path-btn");
    await waitFor(() => expect(copyBtn).toBeEnabled());
    await user.click(copyBtn);

    expect(writeTextSpy).toHaveBeenCalledWith("invoices/biz-123/receipt.png");
    expect(sileo.success).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Ruta de archivo copiada al portapapeles",
        description: "invoices/biz-123/receipt.png",
      })
    );
  });

  it("opens URL in new tab when clicking open in new tab button", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc",
      path_storage: "invoices/biz-123/receipt.png",
    });

    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    renderWithClient(
      <InvoicePreviewModal
        open={true}
        onClose={mockOnClose}
        invoice={mockInvoiceImage}
      />
    );

    const openBtn = await screen.findByTestId("preview-open-new-tab-btn");
    await user.click(openBtn);

    expect(openSpy).toHaveBeenCalledWith(
      "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc",
      "_blank",
      "noopener,noreferrer"
    );
  });

  it("shows image error alert when image fails to load (e.g. empty 0-byte file)", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=abc",
      path_storage: "invoices/biz-123/receipt.png",
    }).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/biz-123/receipt.png?sig=next",
      path_storage: "invoices/biz-123/receipt.png",
    });

    renderWithClient(
      <InvoicePreviewModal
        open={true}
        onClose={mockOnClose}
        invoice={mockInvoiceImage}
      />
    );

    const img = await screen.findByTestId("preview-image");
    fireEvent.error(img);

    await waitFor(() => {
      expect(screen.getByTestId("preview-image-error")).toBeInTheDocument();
      expect(
        screen.getByText("No se pudo visualizar la imagen")
      ).toBeInTheDocument();
    });
    const retry = screen.getByRole("button", { name: "Reintentar" });
    retry.focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByTestId("preview-image")).toHaveAttribute("src", expect.stringContaining("sig=next"));
    await waitFor(() => expect(screen.getByRole("region", { name: "Visualizar archivo" })).toHaveFocus());
  });

  it("does not open an attachment referenced by an incorrect storage path", async () => {
    vi.mocked(businessServices.getInvoiceViewUrl).mockResolvedValueOnce({
      url: "https://r2.storage.nodia.app/invoices/another/file.pdf",
      path_storage: "invoices/another/file.pdf",
    });
    renderWithClient(<InvoicePreviewModal open onClose={mockOnClose} invoice={mockInvoicePdf} />);

    expect(await screen.findByText("No se pudo cargar la vista previa del archivo")).toBeInTheDocument();
    expect(screen.queryByTestId("preview-open-new-tab-btn")).not.toBeInTheDocument();
    expect(screen.queryByTestId("preview-iframe")).not.toBeInTheDocument();
  });

  it("aborts the signed read and removes its controls when the account closes", async () => {
    let readSignal: AbortSignal | undefined;
    vi.mocked(businessServices.getInvoiceViewUrl).mockImplementationOnce((_invoiceId, options) => {
      readSignal = options?.signal;
      return new Promise(() => {});
    });
    renderWithClient(<InvoicePreviewModal open onClose={mockOnClose} invoice={mockInvoiceImage} />);
    await waitFor(() => expect(readSignal).toBeDefined());

    act(() => {
      useAuthStore.setState({ user: null, token: null, sessionVersion: 2, sessionStatus: "anonymous" });
    });

    expect(readSignal?.aborted).toBe(true);
    expect(screen.queryByTestId("preview-open-new-tab-btn")).not.toBeInTheDocument();
    expect(screen.queryByText("receipt.png")).not.toBeInTheDocument();
  });

  it("renders and downloads the local PDF and revokes the Blob URL on exit", async () => {
    const makeUrl = vi.fn(() => "blob:local-factura");
    const revokeUrl = vi.fn();
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL: makeUrl, revokeObjectURL: revokeUrl }));
    const file = { name: "factura.pdf", bytes: new Blob(["%PDF-1.4"], { type: "application/pdf" }) };
    vi.mocked(demoAccounting.getDemoInvoiceAttachment).mockResolvedValueOnce(file);
    const view = renderWithClient(<DemoInvoicePreview businessId="biz-123" invoice={mockInvoicePdf} onClose={mockOnClose} />);

    expect(await screen.findByTestId("preview-iframe")).toHaveAttribute("src", "blob:local-factura");
    expect(screen.getByRole("link", { name: "Descargar archivo" })).toHaveAttribute("download", "factura.pdf");
    expect(demoAccounting.getDemoInvoiceAttachment).toHaveBeenCalledWith("biz-123", mockInvoicePdf.id, expect.any(AbortSignal));
    view.unmount();
    expect(revokeUrl).toHaveBeenCalledExactlyOnceWith("blob:local-factura");
  });
});
