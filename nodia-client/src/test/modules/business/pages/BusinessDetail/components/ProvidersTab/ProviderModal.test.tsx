import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ProviderModal from "../../../../../../../modules/business/pages/BusinessDetail/components/ProvidersTab/components/ProviderModal/ProviderModal";
import type { ProviderEntity } from "../../../../../../../modules/business/infrastructure/types";

describe("ProviderModal Component", () => {
  let user: ReturnType<typeof userEvent.setup>;
  const mockOnClose = vi.fn();
  const mockOnSubmit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    user = userEvent.setup();
  });

  it("starts with OCR disabled and only reveals invoice mappings when enabled", () => {
    render(
      <ProviderModal
        open={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    expect(screen.getByText("Registrar Proveedor")).toBeInTheDocument();
    expect(screen.getByTestId("provider-name-input")).toBeInTheDocument();
    expect(screen.getByTestId("provider-tax-input")).toBeInTheDocument();
    expect(
      screen.getByTestId("provider-tax-input").querySelector("input")
    ).toHaveValue(19);
    const alarm = screen.getByRole("textbox", { name: "Hora de alarma de visitas" });
    expect(alarm).toHaveValue("");
    expect(alarm).toHaveAccessibleDescription(/30 minutos.*09:00.*coincide con el inicio/);

    expect(screen.getByTestId("provider-use-ocr-checkbox").querySelector("input")).not.toBeChecked();
    expect(screen.queryByTestId("provider-field-code-input")).not.toBeInTheDocument();

    // Instructions inputs are initially hidden (progressive disclosure)
    expect(screen.queryByTestId("provider-field-code-instructions-input")).not.toBeInTheDocument();

    expect(screen.getByTestId("provider-active-switch")).toBeInTheDocument();
  });

  it("shows tax help on demand and keeps validation attached to the tax input", async () => {
    render(<ProviderModal open onClose={mockOnClose} onSubmit={mockOnSubmit} />);

    const dialog = screen.getByRole("dialog");
    const tax = screen.getByRole("spinbutton", { name: "Impuesto (%)" });
    const help = screen.getByRole("button", { name: "Ayuda sobre el impuesto" });
    const helpText = "Porcentaje de impuesto o IVA aplicable a este proveedor (por defecto 19%).";
    expect(screen.queryByText(helpText)).not.toBeInTheDocument();
    expect(tax).not.toHaveAccessibleDescription();

    await user.tab();
    expect(help).toHaveFocus();
    const tooltip = await screen.findByRole("tooltip");
    expect(dialog).toContainElement(tooltip);
    expect(tooltip).toHaveTextContent(helpText);
    expect(help).toHaveAccessibleDescription(helpText);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    expect(dialog).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();

    await user.tab();
    expect(tax).toHaveFocus();
    await user.hover(help);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(helpText);
    await user.unhover(help);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());

    await user.pointer([{ keys: "[TouchA]", target: help }]);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(helpText);

    await user.type(screen.getByRole("textbox", { name: /Nombre de Empresa/ }), "Proveedor de prueba");
    await user.clear(tax);
    await user.type(tax, "101");
    await user.click(screen.getByTestId("save-provider-btn"));
    await waitFor(() => expect(tax).toHaveAccessibleDescription("El impuesto no puede ser mayor a 100%"));
    expect(tax).toHaveFocus();
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it("keeps the editor and its draft open while the provider write is pending", async () => {
    let complete: () => void = () => {};
    mockOnSubmit.mockReturnValueOnce(new Promise<void>(resolve => { complete = resolve; }));
    render(<ProviderModal open onClose={mockOnClose} onSubmit={mockOnSubmit} />);

    const name = screen.getByRole("textbox", { name: /Nombre de Empresa/ });
    const save = screen.getByTestId("save-provider-btn");
    const close = screen.getByRole("button", { name: /^Cerrar$/ });
    expect(name).toHaveFocus();
    await user.type(name, "Proveedor pendiente");
    await user.click(save);
    await waitFor(() => expect(mockOnSubmit).toHaveBeenCalledOnce());
    expect(close).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(mockOnClose).not.toHaveBeenCalled();
    expect(name).toHaveValue("Proveedor pendiente");
    complete();
    await waitFor(() => expect(close).toBeEnabled());
  });

  it("keeps the demo supplier form editable and omits OCR and reminder settings", async () => {
    render(<ProviderModal open demo onClose={mockOnClose} onSubmit={mockOnSubmit} />);

    expect(screen.queryByTestId("provider-use-ocr-checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Hora de alarma de visitas" })).not.toBeInTheDocument();
    const name = screen.getByRole("textbox", { name: /Nombre de Empresa \/ Proveedor/ });
    await user.type(name, "Proveedor local");
    await user.click(screen.getByTestId("save-provider-btn"));
    await waitFor(() => expect(mockOnSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: "Proveedor local", use_ocr: false })));
  });

  it("progressively discloses instructions input when primary column input is typed into", async () => {
    render(
      <ProviderModal
        open={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    await user.click(screen.getByTestId("provider-use-ocr-checkbox").querySelector("input")!);
    const codeInput = screen.getByTestId("provider-field-code-input").querySelector("input")!;
    expect(screen.queryByTestId("provider-field-code-instructions-input")).not.toBeInTheDocument();

    await user.type(codeInput, "CODIGO");

    await waitFor(() => {
      expect(screen.getByTestId("provider-field-code-instructions-input")).toBeInTheDocument();
    });
  });

  it("submits a civil alarm time with the invoice mappings", async () => {
    mockOnSubmit.mockResolvedValueOnce(undefined);

    render(
      <ProviderModal
        open={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    // Enter name
    const nameInput = screen.getByTestId("provider-name-input").querySelector("input")!;
    await user.type(nameInput, "Distribuidora Central");
    await user.type(screen.getByRole("textbox", { name: "Hora de alarma de visitas" }), "08:45");

    // Enter invoice mapping columns
    await user.click(screen.getByTestId("provider-use-ocr-checkbox").querySelector("input")!);
    const codeInput = screen.getByTestId("provider-field-code-input").querySelector("input")!;
    await user.type(codeInput, "COD_ARTICULO");

    // Enter instructions for code
    await waitFor(() => {
      expect(screen.getByTestId("provider-field-code-instructions-input")).toBeInTheDocument();
    });
    const codeInstructionsInput = screen
      .getByTestId("provider-field-code-instructions-input")
      .querySelector("textarea")!;
    const instructionLines = [
      "Tomar el valor de la izquierda",
      "Conservar los ceros iniciales",
      "Ignorar el nombre del producto",
      "Revisar la segunda columna si está vacío",
    ];
    await user.type(codeInstructionsInput, instructionLines.join("{enter}"));

    // Enter packages column
    const packagesInput = screen.getByTestId("provider-field-packages-input").querySelector("input")!;
    await user.type(packagesInput, "CAJAS");

    // Submit
    await user.click(screen.getByTestId("save-provider-btn"));

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    });

    expect(mockOnSubmit).toHaveBeenCalledWith({
      name: "Distribuidora Central",
      use_ocr: true,
      tax: 19,
      visit_alarm_time: "08:45",
      fields: {
        code: {
          value: "COD_ARTICULO",
          instructions: instructionLines.join("\n"),
        },
        packages: {
          value: "CAJAS",
          instructions: "",
        },
      },
      is_active: true,
    });
  });

  it("focuses an invalid alarm after submit and lets the user correct it without losing the draft", async () => {
    render(<ProviderModal open onClose={mockOnClose} onSubmit={mockOnSubmit} />);

    const name = screen.getByRole("textbox", { name: /Nombre de Empresa \/ Proveedor/ });
    const alarm = screen.getByRole("textbox", { name: "Hora de alarma de visitas" });
    await user.type(name, "Proveedor nuevo");
    await user.type(alarm, "24:00");
    expect(alarm).not.toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByTestId("save-provider-btn"));

    await waitFor(() => {
      expect(alarm).toHaveAccessibleDescription("Ingresa una hora de 24 horas en formato HH:mm.");
      expect(alarm).toHaveFocus();
    });
    expect(alarm).toHaveValue("24:00");
    expect(name).toHaveValue("Proveedor nuevo");
    expect(mockOnSubmit).not.toHaveBeenCalled();

    await user.clear(alarm);
    await user.type(alarm, "00:00");
    await user.click(screen.getByTestId("save-provider-btn"));
    await waitFor(() => expect(mockOnSubmit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ name: "Proveedor nuevo", visit_alarm_time: "00:00" }),
    ));
  });

  it("submits provider without mapping fields when left empty", async () => {
    mockOnSubmit.mockResolvedValueOnce(undefined);

    render(
      <ProviderModal
        open={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
      />
    );

    const nameInput = screen.getByTestId("provider-name-input").querySelector("input")!;
    await user.type(nameInput, "Proveedor Sin Mapeo");

    await user.click(screen.getByTestId("save-provider-btn"));

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    });

    expect(mockOnSubmit).toHaveBeenCalledWith({
      name: "Proveedor Sin Mapeo",
      use_ocr: false,
      tax: 19,
      fields: {},
      is_active: true,
    });
  });

  it("pre-fills existing provider mapping data (supporting both legacy string and new object) and tax in edit mode", async () => {
    const existingProvider: ProviderEntity = {
      id: "prov-99",
      business_id: "biz-123",
      name: "Comercializadora del Sur",
      tax: 10,
      use_ocr: true,
      fields: {
        code: {
          value: "SKU_PROD",
          instructions: "El SKU está al inicio",
        },
        cost_price: "VALOR_NETO",
        packages: {
          value: "BULTOS",
          instructions: "",
        },
      },
      is_active: false,
      created_at: "2026-01-01T00:00:00Z",
    };

    render(
      <ProviderModal
        open={true}
        onClose={mockOnClose}
        onSubmit={mockOnSubmit}
        initialData={existingProvider}
      />
    );

    expect(screen.getByText("Editar Proveedor")).toBeInTheDocument();

    const nameInput = screen.getByTestId("provider-name-input").querySelector("input")!;
    expect(nameInput).toHaveValue("Comercializadora del Sur");

    expect(
      screen.getByTestId("provider-tax-input").querySelector("input")
    ).toHaveValue(10);

    expect(
      screen.getByTestId("provider-field-code-input").querySelector("input")
    ).toHaveValue("SKU_PROD");
    expect(
      screen.getByTestId("provider-field-code-instructions-input").querySelector("textarea, input")
    ).toHaveValue("El SKU está al inicio");

    expect(
      screen.getByTestId("provider-field-cost-price-input").querySelector("input")
    ).toHaveValue("VALOR_NETO");

    expect(
      screen.getByTestId("provider-field-packages-input").querySelector("input")
    ).toHaveValue("BULTOS");

    // Switch should be unchecked
    const switchInput = screen.getByTestId("provider-active-switch").querySelector("input")!;
    expect(switchInput).not.toBeChecked();
  });

  it("keeps entered mappings and unknown stored fields when OCR is disabled, then submits the flag explicitly", async () => {
    render(<ProviderModal open onClose={mockOnClose} onSubmit={mockOnSubmit} initialData={{
      id: "preserved", business_id: "biz-123", name: "Proveedor existente", tax: 19, use_ocr: true, is_active: true, created_at: "",
      fields: { code: { value: "SKU", instructions: "Keep me" }, future: { value: "EXTRA", instructions: "Untouched" } },
    }} />);
    const code = screen.getByTestId("provider-field-code-input").querySelector("input")!;
    await user.clear(code);
    await user.type(code, "PRODUCTO");
    const checkbox = screen.getByTestId("provider-use-ocr-checkbox").querySelector("input")!;
    await user.click(checkbox);
    expect(screen.queryByTestId("provider-field-code-input")).not.toBeInTheDocument();
    await user.click(checkbox);
    expect(screen.getByTestId("provider-field-code-input").querySelector("input")).toHaveValue("PRODUCTO");
    await user.click(checkbox);
    await user.click(screen.getByTestId("save-provider-btn"));
    await waitFor(() => expect(mockOnSubmit).toHaveBeenCalledWith({
      name: "Proveedor existente",
      tax: 19,
      use_ocr: false,
      is_active: true,
      fields: { code: { value: "PRODUCTO", instructions: "Keep me" }, future: { value: "EXTRA", instructions: "Untouched" } },
    }));
  });
});
