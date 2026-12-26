import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { sileo } from "sileo";
import { AxiosError } from "axios";
import type { ReactElement } from "react";
import SyncModelsModal from "../../../../../../../modules/generalSettings/pages/AiProviders/components/ProviderDetail/components/SyncModelsModal/SyncModelsModal";
import * as aiServices from "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/services";
import type {
  AiProviderEntity,
  SyncModelsResult,
} from "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/types";

vi.mock(
  "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/services",
  () => ({
    syncAiProviderModels: vi.fn(),
    updateAiProvider: vi.fn(),
  })
);

vi.mock("sileo", () => ({
  sileo: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

const renderWithClient = (ui: ReactElement) => {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};

const mockProvider: AiProviderEntity = {
  id: "prov-1",
  key: "gemini",
  name: "Google Gemini",
  is_active: true,
  mode: "agentic",
  fields: {
    available_models: [],
    selected_model: "gemini-flash",
  },
  created_at: "2026-09-20",
  updated_at: "2026-09-20",
};

const mockDiscovered: SyncModelsResult = {
  providerId: "prov-1",
  providerName: "Google Gemini",
  currentSelectedModel: null,
  isSelectedModelAvailable: false,
  models: [
    {
      id: "gemini-flash-lite",
      name: "gemini-flash-lite",
      displayName: "3.5 Flash-Lite",
      description: "Respuestas más rápidas",
      contextWindow: 1000000,
      capabilities: ["text", "vision", "documents"],
      isRecommended: true,
      role: "ocr" as const,
    },
    {
      id: "gemini-flash",
      name: "gemini-flash",
      displayName: "3.8 Flash",
      description: "Asistencia general",
      contextWindow: 1000000,
      capabilities: ["text", "vision", "documents"],
      isRecommended: true,
      role: "multimodal" as const,
    },
    {
      id: "gemini-pro",
      name: "gemini-pro",
      displayName: "3.1 Pro",
      description: "Razonamiento avanzado",
      contextWindow: 2000000,
      capabilities: ["text", "vision", "reasoning"],
      isRecommended: false,
      role: "multimodal" as const,
    },
  ],
};

describe("SyncModelsModal Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue(mockDiscovered);
    vi.mocked(aiServices.updateAiProvider).mockResolvedValue(mockProvider);
  });

  it("fetches live models on open and renders the list with selection", async () => {
    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(aiServices.syncAiProviderModels).toHaveBeenCalledWith(
        "prov-1",
        false,
        "agentic",
        "agentic"
      );
      expect(screen.getAllByText("3.5 Flash-Lite")[0]).toBeInTheDocument();
      expect(screen.getAllByText("3.8 Flash")[0]).toBeInTheDocument();
      expect(screen.getAllByText("3.1 Pro")[0]).toBeInTheDocument();
    });
  });

  it("hides missing context and requires an explicit default model instead of choosing a recommendation", async () => {
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ ...mockDiscovered,
      models: [{ ...mockDiscovered.models[0], contextWindow: undefined, capabilities: [] }] });
    const user = userEvent.setup();
    renderWithClient(<SyncModelsModal open provider={{ ...mockProvider, fields: { selected_model: "" } }} isOperational onClose={() => {}} />);
    await screen.findByTestId("model-card-gemini-flash-lite");
    expect(screen.queryByText(/128K|Tokens|tokens/)).not.toBeInTheDocument();
    expect(screen.getByText("Seleccionar modelo por defecto...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Seleccionar modelo por defecto..." }));
    await user.click(screen.getAllByText("3.5 Flash-Lite").at(-1)!);
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeEnabled();
  });

  it("keeps a reset curated Agentic connection unassigned until the user selects a model", async () => {
    const model = { ...mockDiscovered.models[0], displayName: "Modelo autorizado" };
    const provider = { ...mockProvider, default_mode: "agentic" as const, fields: {
      agentic: { allowed_model_ids: [model.id], available_models: [] },
      api_key: { selected_model: "fixture-api", available_models: [{ id: "fixture-api" }] },
    } };
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ ...mockDiscovered, models: [model] });
    const user = userEvent.setup();
    renderWithClient(<SyncModelsModal open provider={provider} isOperational onClose={() => {}} />);

    const activation = await screen.findByRole("checkbox", { name: model.displayName });
    expect(activation).not.toBeChecked();
    expect(screen.queryByText("3.8 Flash")).not.toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Guardar Modelos" });
    expect(save).toBeDisabled();
    await user.click(activation);
    expect(save).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Seleccionar modelo por defecto..." }));
    await user.click(screen.getAllByText(model.displayName).at(-1)!);
    await user.click(save);

    expect(aiServices.updateAiProvider).toHaveBeenCalledWith(provider.id, {
      fields: expect.objectContaining({ agentic: expect.objectContaining({
        available_models: [model], selected_model: model.id,
      }) }),
    });
    const patch = vi.mocked(aiServices.updateAiProvider).mock.calls.at(-1)?.[1].fields;
    expect(patch).not.toHaveProperty("api_key");
  });

  it("submits curated models with primary and ocr selections", async () => {
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();
    const user = userEvent.setup();

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getAllByText("3.8 Flash")[0]).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole("button", { name: "Guardar Modelos" });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(aiServices.updateAiProvider).toHaveBeenCalledWith(
        "prov-1",
        expect.objectContaining({
          fields: expect.objectContaining({
            available_models: expect.arrayContaining([
              expect.objectContaining({ id: "gemini-flash" }),
            ]),
            selected_model: expect.any(String),
          }),
        })
      );
      expect(handleClose).toHaveBeenCalled();
      expect(handleSuccess).toHaveBeenCalled();
    });
  });

  it("renders vertical role cards with default model required and OCR model optional starting in null", async () => {
    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Asignación de roles de modelo")).toBeInTheDocument();
      expect(screen.getByText("Modelo Principal por Defecto")).toBeInTheDocument();
      expect(screen.getByText("Obligatorio")).toBeInTheDocument();
      expect(screen.getByText("Modelo Enfocado en OCR")).toBeInTheDocument();
      expect(screen.getByText("Opcional")).toBeInTheDocument();
    });

    // Default model is set (e.g. gemini-flash because isRecommended is true)
    // OCR model placeholder should be visible because it starts in null/empty
    expect(screen.getByText("Seleccionar modelo para OCR (Opcional)...")).toBeInTheDocument();
  });

  it("disables save button and displays warning when web session is not operational", async () => {
    const webProvider: AiProviderEntity = {
      ...mockProvider,
      mode: "agentic",
    };

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={webProvider}
        isOperational={false}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Modo no operativo")).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole("button", { name: "Guardar Modelos" });
    expect(submitBtn).toBeDisabled();
  });

  it("blocks discovery and save for a legacy API key configuration", async () => {
    const apiKeyProvider: AiProviderEntity = {
      ...mockProvider,
      mode: "api_key",
    };

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={apiKeyProvider}
        onClose={() => {}}
      />
    );

    expect(aiServices.syncAiProviderModels).not.toHaveBeenCalled();

    const submitBtn = screen.getByRole("button", { name: "Guardar Modelos" });
    expect(submitBtn).toBeDisabled();
  });

  it("calls syncAiProviderModels exactly once on open and does not loop on parent re-renders", async () => {
    const queryClient = createTestQueryClient();
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <SyncModelsModal
          open={true}
          provider={{ ...mockProvider }}
          isOperational={true}
          onClose={() => {}}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(aiServices.syncAiProviderModels).toHaveBeenCalledTimes(1);
      expect(aiServices.syncAiProviderModels).toHaveBeenCalledWith(
        "prov-1",
        false,
        "agentic",
        "agentic"
      );
    });

    rerender(
      <QueryClientProvider client={queryClient}>
        <SyncModelsModal
          open={true}
          provider={{ ...mockProvider, fields: { ...mockProvider.fields } }}
          isOperational={true}
          onClose={() => {}}
        />
      </QueryClientProvider>
    );

    expect(aiServices.syncAiProviderModels).toHaveBeenCalledTimes(1);
  });

  it("isolates agentic mode: queries agentic engine and saves models into fields.agentic", async () => {
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();
    const user = userEvent.setup();

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={{
          ...mockProvider,
          default_mode: "agentic",
          fields: {
            agentic: { selected_model: "gemini-flash" },
          },
        }}
        mode="agentic"
        isOperational={true}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(aiServices.syncAiProviderModels).toHaveBeenCalledWith(
        "prov-1",
        false,
        "agentic",
        "agentic"
      );
    });

    const submitBtn = screen.getByRole("button", { name: "Guardar Modelos" });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(aiServices.updateAiProvider).toHaveBeenCalledWith(
        "prov-1",
        expect.objectContaining({
          fields: expect.objectContaining({
            agentic: expect.objectContaining({
              available_models: expect.any(Array),
              selected_model: expect.any(String),
            }),
          }),
        })
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("renders select all and deselect all as secondary catalog actions", async () => {
    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getAllByText("3.8 Flash")[0]).toBeInTheDocument();
    });

    const selectAllBtn = screen.getByRole("button", { name: "Seleccionar todos" });
    const deselectAllBtn = screen.getByRole("button", { name: "Deseleccionar todos" });

    expect(selectAllBtn).toHaveClass("MuiButton-outlined");
    expect(selectAllBtn).toHaveClass("MuiButton-colorPrimary");
    expect(deselectAllBtn).toHaveClass("MuiButton-outlined");
    expect(deselectAllBtn).toHaveClass("MuiButton-colorPrimary");
  });

  it("filters models locally via InputSearch without calling syncAiProviderModels again", async () => {
    const user = userEvent.setup();

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("model-card-gemini-flash-lite")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-flash")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-pro")).toBeInTheDocument();
    });

    expect(aiServices.syncAiProviderModels).toHaveBeenCalledTimes(1);

    const searchInput = screen.getByPlaceholderText("Buscar modelos por nombre, ID o capacidad...");
    await user.type(searchInput, "Pro");

    await waitFor(() => {
      expect(screen.getByTestId("model-card-gemini-pro")).toBeInTheDocument();
      expect(screen.queryByTestId("model-card-gemini-flash-lite")).not.toBeInTheDocument();
      expect(screen.queryByTestId("model-card-gemini-flash")).not.toBeInTheDocument();
    });

    // Verify it didn't call the endpoint again
    expect(aiServices.syncAiProviderModels).toHaveBeenCalledTimes(1);
  });

  it("shows empty state when no models match the search query and restores on clear", async () => {
    const user = userEvent.setup();

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getAllByText("3.8 Flash")[0]).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText("Buscar modelos por nombre, ID o capacidad...");
    await user.type(searchInput, "nonexistent-model-xyz");

    await waitFor(() => {
      expect(
        screen.getByText("No se encontraron modelos que coincidan con la búsqueda.")
      ).toBeInTheDocument();
      expect(screen.queryByTestId("model-card-gemini-flash-lite")).not.toBeInTheDocument();
      expect(screen.queryByTestId("model-card-gemini-flash")).not.toBeInTheDocument();
      expect(screen.queryByTestId("model-card-gemini-pro")).not.toBeInTheDocument();
    });

    await user.clear(searchInput);

    await waitFor(() => {
      expect(screen.getByTestId("model-card-gemini-flash-lite")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-flash")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-pro")).toBeInTheDocument();
    });
  });

  it("selects and deselects only filtered models when search query is active", async () => {
    const user = userEvent.setup();

    renderWithClient(
      <SyncModelsModal
        open={true}
        provider={mockProvider}
        isOperational={true}
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getAllByText("3.8 Flash")[0]).toBeInTheDocument();
    });

    // Deselect all models first
    const deselectAllBtn = screen.getByRole("button", { name: "Deseleccionar todos" });
    await user.click(deselectAllBtn);

    await waitFor(() => {
      expect(screen.getByText("0 seleccionados")).toBeInTheDocument();
    });

    // Filter by "Pro" (matches only gemini-pro)
    const searchInput = screen.getByPlaceholderText("Buscar modelos por nombre, ID o capacidad...");
    await user.type(searchInput, "Pro");

    await waitFor(() => {
      expect(screen.getByTestId("model-card-gemini-pro")).toBeInTheDocument();
      expect(screen.queryByTestId("model-card-gemini-flash-lite")).not.toBeInTheDocument();
    });

    // Click select all - should select only the filtered model (gemini-pro)
    const selectAllBtn = screen.getByRole("button", { name: "Seleccionar todos" });
    await user.click(selectAllBtn);

    await waitFor(() => {
      expect(screen.getByText("1 seleccionados")).toBeInTheDocument();
    });

    // Clear search to show all models
    await user.clear(searchInput);

    await waitFor(() => {
      expect(screen.getByText("1 seleccionados")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-flash-lite")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-flash")).toBeInTheDocument();
      expect(screen.getByTestId("model-card-gemini-pro")).toBeInTheDocument();
    });
  });
  it("preserves discovered selections and modal when saving fails", async () => {
    const onClose = vi.fn();
    const error = new AxiosError("request failed");
    Object.assign(error, { response: { data: { message: "Model unavailable" } } });
    vi.mocked(aiServices.updateAiProvider).mockRejectedValueOnce(error);
    renderWithClient(<SyncModelsModal open provider={mockProvider} isOperational onClose={onClose} />);
    await screen.findAllByText("3.8 Flash");
    await userEvent.click(screen.getByRole("button", { name: "Guardar Modelos" }));
    await waitFor(() => expect(sileo.error).toHaveBeenCalledWith(expect.objectContaining({ description: "Model unavailable" })));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeEnabled();
    expect(screen.getByText("3 seleccionados")).toBeInTheDocument();
  });
  it("does not discover or enable saving when engine availability is unknown", () => {
    renderWithClient(<SyncModelsModal open provider={mockProvider} onClose={() => {}} />);
    expect(aiServices.syncAiProviderModels).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
  });

  it("groups discovery and roles, saves an exact effort without moving OCR, and retains the draft on failure", async () => {
    const variants = ["high", "medium", "low"].map(effort => ({
      id: `fixture-family-${effort}`, name: `Fixture Family (${effort})`,
    }));
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ ...mockDiscovered, models: variants });
    const error = new AxiosError("request failed");
    Object.assign(error, { response: { data: { message: "Fixture save rejected" } } });
    vi.mocked(aiServices.updateAiProvider).mockRejectedValueOnce(error).mockResolvedValueOnce(mockProvider);
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithClient(<SyncModelsModal open isOperational onClose={onClose} provider={{ ...mockProvider,
      default_mode: "agentic", fields: { agentic: { available_models: [variants[0]],
        selected_model: variants[0].id, ocr_model: variants[0].id, thinking_level: "high" } },
    }} />);
    await screen.findByRole("checkbox", { name: "Fixture Family" });
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByText("Modelos descubiertos (1)")).toBeInTheDocument();
    expect(screen.getByText("1 seleccionados")).toBeInTheDocument();
    const effortControls = screen.getAllByRole("button", { name: "Razonamiento de Fixture Family" });
    await user.click(effortControls[0]);
    await user.click(screen.getByRole("option", { name: "Medium" }));
    await user.click(screen.getByRole("button", { name: "Guardar Modelos" }));
    await waitFor(() => expect(sileo.error).toHaveBeenCalledWith(expect.objectContaining({ description: "Fixture save rejected" })));
    const expected = expect.objectContaining({ fields: expect.objectContaining({ agentic: expect.objectContaining({
      available_models: variants, selected_model: variants[1].id, ocr_model: variants[0].id,
      thinking_levels: { [variants[1].id]: "medium", [variants[0].id]: "high" }, thinking_level: "medium",
    }) }) });
    expect(aiServices.updateAiProvider).toHaveBeenLastCalledWith("prov-1", expected);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: "Razonamiento de Fixture Family" })[0]).toHaveTextContent("Medium");
    await user.click(screen.getByRole("button", { name: "Guardar Modelos" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(aiServices.updateAiProvider).toHaveBeenLastCalledWith("prov-1", expected);
  });

  it("selects a filtered family as a whole and clears its roles when deselected", async () => {
    const variants = ["high", "medium", "low"].map(effort => ({
      id: `fixture-family-${effort}`, name: `Fixture Family (${effort})`,
    }));
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ ...mockDiscovered, models: [...variants, mockDiscovered.models[0]] });
    const user = userEvent.setup();
    renderWithClient(<SyncModelsModal open isOperational onClose={() => {}} provider={{ ...mockProvider,
      fields: { selected_model: variants[0].id, ocr_model: variants[1].id, available_models: variants },
    }} />);
    await screen.findByRole("checkbox", { name: "Fixture Family" });
    await user.type(screen.getByPlaceholderText("Buscar modelos por nombre, ID o capacidad..."), "family-low");
    await waitFor(() => expect(screen.getAllByRole("checkbox")).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: "Deseleccionar todos" }));
    expect(screen.getByText("0 seleccionados")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Seleccionar todos" }));
    expect(screen.getByText("1 seleccionados")).toBeInTheDocument();
    expect(screen.getByText("Seleccionar modelo por defecto...")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Seleccionar modelo por defecto..." }));
    await user.click(screen.getByRole("option", { name: "Fixture Family" }));
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Razonamiento de Fixture Family" }));
    await user.click(screen.getByRole("option", { name: "Low" }));
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Guardar Modelos" }));
    await waitFor(() => expect(aiServices.updateAiProvider).toHaveBeenCalled());
    expect(aiServices.updateAiProvider).toHaveBeenCalledWith("prov-1", expect.objectContaining({ fields: expect.objectContaining({
      agentic: expect.objectContaining({ available_models: variants, selected_model: variants[2].id, ocr_model: null, ocr_focus_model: null }),
    }) }));
  });

  it("warns about the OCR's actual inherited historical effort without repairing it on read", async () => {
    const variants = ["high", "medium", "low"].map(effort => ({ id: `fixture-family-${effort}`, name: `Fixture Family (${effort})` }));
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ ...mockDiscovered, models: variants });
    renderWithClient(<SyncModelsModal open isOperational onClose={() => {}} provider={{ ...mockProvider,
      fields: { agentic: { selected_model: variants[1].id, thinking_level: "medium", ocr_model: variants[0].id } },
    }} />);
    await screen.findByRole("checkbox", { name: "Fixture Family" });
    expect(screen.getByText(/La configuración guardada de fixture-family-high usa medium/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
    expect(aiServices.updateAiProvider).not.toHaveBeenCalled();
  });

  it.each(["missing", "invalid", "offline"])("recovers locally from %s discovery without accepting a guessed catalog", async kind => {
    if (kind === "offline") vi.mocked(aiServices.syncAiProviderModels).mockRejectedValueOnce(new Error("offline"));
    else vi.mocked(aiServices.syncAiProviderModels).mockResolvedValueOnce({ ...mockDiscovered,
      models: (kind === "missing" ? undefined : [{ id: 42, name: "Invalid fixture" }]) as unknown as SyncModelsResult["models"],
    });
    const user = userEvent.setup();
    renderWithClient(<SyncModelsModal open provider={mockProvider} isOperational onClose={() => {}} />);
    await screen.findByText("No se pudieron obtener los modelos");
    expect(sileo.error).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByTestId("model-card-gemini-flash");
    expect(aiServices.syncAiProviderModels).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeEnabled();
  });

  it("reports empty discovery and keeps save disabled", async () => {
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ ...mockDiscovered, models: [] });
    renderWithClient(<SyncModelsModal open provider={mockProvider} isOperational onClose={() => {}} />);
    await screen.findByText("El proveedor no devolvió modelos disponibles.");
    expect(screen.getByRole("button", { name: "Guardar Modelos" })).toBeDisabled();
  });

  it("keeps focus and Escape in the dialog when a discovery retry returns an empty catalog", async () => {
    vi.mocked(aiServices.syncAiProviderModels)
      .mockRejectedValueOnce(new Error("Fixture discovery failure"))
      .mockResolvedValueOnce({ models: [] });
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithClient(<SyncModelsModal open provider={mockProvider} isOperational onClose={onClose} />);
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    const empty = await screen.findByText("El proveedor no devolvió modelos disponibles.");
    await waitFor(() => expect(empty.closest('[role="status"]')).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("requires explicitly resolving a historical OCR assignment before saving a replacement", async () => {
    const user = userEvent.setup();
    const provider: AiProviderEntity = {
      ...mockProvider,
      default_mode: "api_key",
      fields: {
        api_key: { selected_model: "retired-primary", ocr_model: "retired-ocr" },
        agentic: { selected_model: "separate-agentic" },
      },
    };
    renderWithClient(<SyncModelsModal open mode="api_key" provider={provider} isOperational onClose={vi.fn()} />);
    await screen.findByText(/retired-primary/);
    expect(screen.getByText(/retired-ocr/)).toBeVisible();
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /seleccionar modelo por defecto/i }));
    await user.click(screen.getByRole("option", { name: /3\.8 Flash/ }));
    const save = within(dialog).getByRole("button", { name: "Guardar Modelos" });
    expect(save).toBeDisabled();
    expect(save).toHaveAccessibleDescription(/asignación de OCR/i);
    expect(aiServices.updateAiProvider).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Quitar la asignación de OCR guardada" }));
    await user.click(save);
    await waitFor(() => expect(aiServices.updateAiProvider).toHaveBeenCalledOnce());
    const payload = vi.mocked(aiServices.updateAiProvider).mock.calls[0][1];
    expect(payload.fields).toMatchObject({
      api_key: { selected_model: "gemini-flash", ocr_model: null, ocr_focus_model: null },
    });
    expect(payload.fields).not.toHaveProperty("agentic");
  });

  it("uses the discovered Codex effort on the exact model and preserves a separate OCR preference", async () => {
    const user = userEvent.setup();
    const main = { id: "fixture-codex-exact", name: "Exact Codex model", supportedReasoningEfforts: ["medium", "high"] };
    const ocr = { id: "fixture-codex-ocr", name: "Independent OCR model", supportedReasoningEfforts: ["low"] };
    vi.mocked(aiServices.syncAiProviderModels).mockResolvedValue({ models: [main, ocr] });
    renderWithClient(<SyncModelsModal open mode="agentic" provider={{
      ...mockProvider,
      key: "openai",
      default_mode: "agentic",
      fields: {
        agentic: { available_models: [main, ocr], selected_model: main.id, ocr_model: ocr.id, thinking_level: "low" },
        api_key: { selected_model: "separate-api-model" },
      },
    }} isOperational onClose={vi.fn()} />);
    const reasoning = await screen.findByRole("button", { name: /razonamiento.*Exact Codex model/i });
    await user.click(reasoning);
    expect(screen.queryByRole("option", { name: "Low" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Medium" }));
    await user.click(screen.getByRole("button", { name: "Guardar Modelos" }));
    await waitFor(() => expect(aiServices.updateAiProvider).toHaveBeenCalledOnce());
    const payload = vi.mocked(aiServices.updateAiProvider).mock.calls[0][1];
    expect(payload.fields).toMatchObject({
      agentic: {
        selected_model: main.id,
        ocr_model: ocr.id,
        thinking_level: "medium",
        thinking_levels: { [main.id]: "medium", [ocr.id]: "low" },
      },
    });
    expect(payload.fields).not.toHaveProperty("api_key");
  });

  it("admits one pending save and ignores its old UI callbacks after changing connection", async () => {
    let resolveSave!: (value: AiProviderEntity) => void;
    vi.mocked(aiServices.updateAiProvider).mockImplementationOnce(() => new Promise(resolve => { resolveSave = resolve; }));
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    const queryClient = createTestQueryClient();
    const editor = (provider: AiProviderEntity) => <QueryClientProvider client={queryClient}>
      <SyncModelsModal open provider={provider} isOperational onClose={onClose} onSuccess={onSuccess} />
    </QueryClientProvider>;
    const { rerender } = render(editor(mockProvider));
    await screen.findByTestId("model-card-gemini-flash");
    const form = document.getElementById("sync-models-form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(aiServices.updateAiProvider).toHaveBeenCalledOnce());
    rerender(editor({ ...mockProvider, id: "provider-b", name: "Fixture B" }));
    await screen.findByText("Fixture B");
    await act(async () => { resolveSave(mockProvider); });
    expect(onClose).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByText("Fixture B")).toBeInTheDocument();
    expect(aiServices.updateAiProvider).toHaveBeenCalledTimes(1);
  });

});
