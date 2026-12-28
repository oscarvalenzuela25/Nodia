import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import { sileo } from "sileo";
import ProviderConnectionForm from "../../../../../../../modules/generalSettings/pages/AiProviders/components/ProviderConnectionForm/ProviderConnectionForm";
import * as services from "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/services";
import type { AiProviderHealthItem } from "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/types";

vi.mock("../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/services", () => ({
  getAiProviderCatalog: vi.fn(), createAiProvider: vi.fn(), updateAiProvider: vi.fn(),
}));
vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));

const catalog = {
  id: "catalog-google", key: "gemini", name: "Google Gemini", is_active: true,
  can_use_api_key: true, can_use_agentic: true,
  created_at: "", updated_at: "",
};
const provider: AiProviderHealthItem = {
  id: "second-connection", key: "gemini", name: "Secondary", catalog_id: catalog.id, catalog,
  isActive: true, status: "healthy", statusBadge: "", serviceState: "", lastCheck: "",
  latencyMs: 0, mode: "agentic", use_agentic: true,
  default_mode: "agentic", hasConnection: true,
};
const renderForm = (onClose: () => void, editing = false) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <ProviderConnectionForm provider={editing ? provider : undefined} onClose={onClose} totalProviders={2} />
  </QueryClientProvider>,
);

describe("ProviderConnectionForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(services.getAiProviderCatalog).mockResolvedValue([catalog, { ...catalog, id: "api-only", name: "API only", can_use_agentic: false }]);
    vi.mocked(services.createAiProvider).mockResolvedValue({ id: "created", key: "gemini", is_active: true, created_at: "", updated_at: "" });
    vi.mocked(services.updateAiProvider).mockResolvedValue({ id: provider.id, key: "gemini", is_active: true, created_at: "", updated_at: "" });
  });

  it("shows API and subscription connections permitted by the catalog", async () => {
    const user = userEvent.setup(), close = vi.fn();
    renderForm(close);
    await waitFor(() => expect(screen.getByRole("button", { name: "Proveedor" })).toHaveAttribute("aria-disabled", "false"));
    await user.click(screen.getByRole("button", { name: "Proveedor" }));
    expect(screen.getByText("API only")).toBeInTheDocument();
    await user.click(screen.getByText("Google Gemini"));
    expect(screen.getByRole("switch", { name: "Agentic" })).toBeEnabled();
    expect(screen.queryByRole("switch", { name: /Web/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Agentic" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(services.createAiProvider).toHaveBeenCalledWith(expect.objectContaining({
      catalog_id: catalog.id, use_api_key: false, auto_rotate_api_keys: false,
      use_agentic: true, default_mode: "agentic",
    })));
    expect(close).toHaveBeenCalledOnce();
    expect(sileo.success).toHaveBeenCalledOnce();
  });

  it("keeps the native switch dimensions inside a larger clickable label", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(
      <QueryClientProvider client={queryClient}>
        <ProviderConnectionForm provider={provider} onClose={vi.fn()} />
      </QueryClientProvider>,
    );
    try {
      const input = screen.getByRole("switch", { name: /^API key$/ });
      await waitFor(() => expect(input).toBeEnabled());
      expect(input.closest("label")).toHaveStyle({ minHeight: "44px" });
      expect(input.closest(".MuiSwitch-root")).not.toHaveStyle({ minHeight: "44px" });
      expect(input).not.toBeChecked();
      await user.click(screen.getByText("API key", { exact: true }));
      expect(input).toBeChecked();
      await user.keyboard(" ");
      expect(input).not.toBeChecked();
      expect(services.updateAiProvider).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      await queryClient.cancelQueries();
      queryClient.clear();
    }
  });

  it("creates an OpenAI API connection without offering unsupported subscription modes", async () => {
    const user = userEvent.setup(), close = vi.fn();
    vi.mocked(services.getAiProviderCatalog).mockResolvedValue([{ ...catalog, id: "openai-catalog", key: "openai", name: "OpenAI", can_use_agentic: false, }]);
    renderForm(close);
    await waitFor(() => expect(screen.getByRole("button", { name: "Proveedor" })).toHaveAttribute("aria-disabled", "false"));
    await user.click(screen.getByRole("button", { name: "Proveedor" })); await user.click(screen.getByText("OpenAI"));
    expect(screen.getByRole("switch", { name: "API key" })).toBeChecked();
    expect(screen.queryByRole("switch", { name: /Web/i })).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Agentic" })).toBeDisabled();
    const defaultSwitch = screen.getByRole("switch", { name: "Predeterminado" });
    expect(defaultSwitch.compareDocumentPosition(screen.getByRole("switch", { name: "Activo" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(defaultSwitch);
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(services.createAiProvider).toHaveBeenCalledWith(expect.objectContaining({ catalog_id: "openai-catalog", use_api_key: true, default_mode: "api_key", use_agentic: false, is_default: true })));
  });

  it("clears and disables the provider default when an inactive connection is created", async () => {
    const user = userEvent.setup();
    renderForm(vi.fn());
    const catalogButton = await screen.findByRole("button", { name: "Proveedor" });
    await waitFor(() => expect(catalogButton).toHaveAttribute("aria-disabled", "false"));
    await user.click(catalogButton);
    await user.click(screen.getByText("Google Gemini"));
    const providerDefault = screen.getByRole("switch", { name: "Predeterminado" });
    await user.click(providerDefault);
    await user.click(screen.getByRole("switch", { name: "Activo" }));
    expect(providerDefault).not.toBeChecked();
    expect(providerDefault).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(services.createAiProvider).toHaveBeenCalledWith(expect.objectContaining({ is_active: false, is_default: false })));
  });

  it("keeps API enabled and rotation intact when editing a historical connection", async () => {
    const user = userEvent.setup(), close = vi.fn();
    const historical = { ...provider, use_api_key: true, auto_rotate_api_keys: true, default_mode: "api_key" as const };
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ProviderConnectionForm provider={historical} onClose={close} /></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled());
    await user.type(screen.getByRole("textbox"), " edited");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(services.updateAiProvider).toHaveBeenCalledWith(provider.id, expect.objectContaining({ use_api_key: true, auto_rotate_api_keys: true, default_mode: "api_key" })));
    const payload = vi.mocked(services.updateAiProvider).mock.calls[0]?.[1];
    expect(payload).not.toHaveProperty("is_active");
    expect(payload).not.toHaveProperty("is_default");
  });

  it("updates the selected instance and preserves form data when saving fails", async () => {
    const user = userEvent.setup(), close = vi.fn();
    vi.mocked(services.updateAiProvider).mockRejectedValue(new AxiosError("Network error"));
    renderForm(close, true);
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled());
    const input = screen.getByRole("textbox");
    await user.clear(input);
    await user.type(input, "Secondary edited");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(sileo.error).toHaveBeenCalledOnce());
    expect(services.updateAiProvider).toHaveBeenCalledWith(provider.id, expect.objectContaining({ name: "Secondary edited", use_api_key: false }));
    expect(close).not.toHaveBeenCalled();
    expect(input).toHaveValue("Secondary edited");
    expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
  });

  it("can cancel while the provider catalog is still loading without writing", async () => {
    let finishCatalog!: (items: typeof catalog[]) => void;
    const close = vi.fn();
    const user = userEvent.setup();
    vi.mocked(services.getAiProviderCatalog).mockReturnValue(new Promise((resolve) => { finishCatalog = resolve; }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={queryClient}>
      <ProviderConnectionForm onClose={close} />
    </QueryClientProvider>);
    try {
      await waitFor(() => expect(services.getAiProviderCatalog).toHaveBeenCalledOnce());
      expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(close).toHaveBeenCalledOnce();
      expect(services.createAiProvider).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      await queryClient.cancelQueries();
      queryClient.clear();
      finishCatalog?.([]);
    }
  });
});
