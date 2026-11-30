import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ConfigurationDrawer from "../../../../../modules/nodiaAi/components/ConfigurationDrawer";
import type { ConfigurationDrawerProps } from "../../../../../modules/nodiaAi/components/ConfigurationDrawer";
import type { NodiaAiConnection, NodiaAiEligibility, NodiaAiSelection } from "../../../../../modules/nodiaAi/infrastructure/types";
import i18n from "../../../../../translate";

// Synthetic catalog and observations; these never describe an operational provider.
const api: NodiaAiSelection = { connection_id: "22", mode: "api_key", model_id: "fixture-api", effort_id: null };
const agentic: NodiaAiSelection = { connection_id: "22", mode: "agentic", model_id: "fixture-agent", effort_id: "deep" };
const connections: NodiaAiConnection[] = [{
  connection_id: "22", label: "Fixture connection", provider_key: "gemini", is_active: true,
  modes: [
    { mode: "api_key", configuration: "configured", authentication: "unknown", inference: "unknown", tools: "unknown", observed_at: null, block_reason: null, configured_selection: api, models: [
      { model_id: "fixture-api", label: "API configured", efforts: [] },
      { model_id: "fixture-other", label: "Other discovered model", efforts: [{ effort_id: "brief", label: "Brief observed" }] },
    ] },
    { mode: "agentic", configuration: "configured", authentication: "unknown", inference: "unknown", tools: "unknown", observed_at: null, block_reason: null, configured_selection: agentic, models: [
      { model_id: "fixture-agent", label: "Agent configured", efforts: [{ effort_id: "deep", label: "Deep observed" }] },
    ] },
  ],
}];
const eligibility: NodiaAiEligibility = {
  selection: api, available: true, reason: null, observed_at: null, supports_mcp: false,
  routing_target: { selection: { ...agentic, mode: "agentic" }, configuration_generation: "fixture-configuration", session_generation: "fixture-session" },
};

// A second, independent account with synthetic dynamically discovered options.
const codexSelection: NodiaAiSelection = { connection_id: "9007199254740993", mode: "agentic", model_id: "fixture-codex-discovered", effort_id: "extended-fixture" };
const codexConnection: NodiaAiConnection = {
  connection_id: codexSelection.connection_id, label: "Synthetic Codex account", provider_key: "openai", is_active: true,
  modes: [{ ...connections[0].modes[1], configured_selection: codexSelection, models: [
    { model_id: codexSelection.model_id, label: "Codex discovered model", efforts: [{ effort_id: "extended-fixture", label: "Extended observed" }, { effort_id: "new-fixture-effort", label: "New observed intensity" }] },
  ] }],
};
const codexEligibility: NodiaAiEligibility = { selection: codexSelection, available: true, reason: null, observed_at: "2026-10-22T12:00:00.000Z", supports_mcp: false, routing_target: null };

const key = (name: string) => i18n.t(`nodiaAi:configuration.${name}`);
function props(overrides: Partial<ConfigurationDrawerProps> = {}): ConfigurationDrawerProps {
  return {
    open: true, onClose: vi.fn(), connections, selection: api, routingEnabled: false,
    onSelectionChange: vi.fn(), eligibility, eligibilityBusy: false, eligibilityError: null,
    onRetryEligibility: vi.fn(), isLoading: false, isFetching: false, isSaving: false,
    readOnly: false, error: null, onRetry: vi.fn(), hasMore: false, onLoadMore: vi.fn(),
    onApply: vi.fn().mockResolvedValue(undefined), ...overrides,
  };
}
async function choose(field: string, option: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: key(field) }));
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("NodiaAI ConfigurationDrawer", () => {
  it("omits an inactive saved provider from the list without applying another connection", async () => {
    const settings = props({ connections: [{ ...connections[0], is_active: false }, codexConnection] });
    render(<ConfigurationDrawer {...settings} />);
    const provider = screen.getByRole("button", { name: key("connection") });
    expect(provider).toHaveTextContent(connections[0].label);
    expect(screen.getByText(key("mode_disabled"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    await userEvent.setup().click(provider);
    expect(screen.queryByRole("option", { name: connections[0].label })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: codexConnection.label })).toBeInTheDocument();
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(api);
    expect(settings.onApply).not.toHaveBeenCalled();
  });

  it("shows one Gemini family while preserving exact effort IDs and requiring a new eligibility observation", async () => {
    const models = ["high", "medium", "low"].map(effort_id => ({ model_id: `fixture-family-${effort_id}`,
      label: `Fixture Family (${effort_id.toUpperCase()})`, efforts: [{ effort_id, label: effort_id }] }));
    const selected = { ...agentic, model_id: models[1].model_id, effort_id: "medium" };
    const settings = props({ connections: [{ ...connections[0], modes: [{ ...connections[0].modes[1], models, configured_selection: selected }] }],
      selection: selected, eligibility: { ...eligibility, selection: selected } });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("Fixture Family");
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(selected);
    await choose("model", "Fixture Family");
    expect(settings.onSelectionChange).toHaveBeenCalledTimes(1);
    await choose("effort", i18n.t("nodiaAi:effort_levels.low"));
    const changed = { ...selected, model_id: models[2].model_id, effort_id: "low" };
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(changed);
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...eligibility, selection: changed }} />);
    await userEvent.setup().click(screen.getByRole("button", { name: key("apply") }));
    expect(settings.onApply).toHaveBeenCalledExactlyOnceWith({ selection: changed, routingEnabled: false });
  });

  it("requires an explicit effort when a newly selected family has no configured tuple", async () => {
    const models = ["high", "low"].map(effort_id => ({ model_id: `fixture-family-${effort_id}`,
      label: `Fixture Family (${effort_id.toUpperCase()})`, efforts: [{ effort_id, label: effort_id }] }));
    const settings = props({ connections: [{ ...connections[0], modes: [{ ...connections[0].modes[1], models: [...connections[0].modes[1].models, ...models] }] }],
      selection: agentic, eligibility: { ...eligibility, selection: agentic } });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    await choose("model", "Fixture Family");
    const incomplete = { ...agentic, model_id: models[0].model_id, effort_id: null };
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(incomplete);
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...eligibility, selection: incomplete }} />);
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    await choose("effort", i18n.t("nodiaAi:effort_levels.low"));
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith({ ...incomplete, model_id: models[1].model_id, effort_id: "low" });
  });

  it.each(["es", "en"])("applies an exact API chat selection with verified tools without claiming MCP (%s)", async language => {
    await i18n.changeLanguage(language);
    try {
      const user = userEvent.setup();
      const settings = props({ eligibility: { ...eligibility, supports_tools: true, supports_mcp: false, routing_target: null } });
      render(<ConfigurationDrawer {...settings} />);
      expect(screen.getByText(key("api_available"))).toBeInTheDocument();
      expect(screen.getByText(key("tools_supported"))).toBeInTheDocument();
      expect(screen.queryByText(/\bMCP\b/)).not.toBeInTheDocument();
      expect(screen.queryByRole("switch")).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: key("apply") }));
      await waitFor(() => expect(settings.onApply).toHaveBeenCalledExactlyOnceWith({ selection: api, routingEnabled: false }));
    } finally {
      await i18n.changeLanguage("es");
    }
  });

  it("does not borrow MCP support when tools support is explicitly false", () => {
    const settings = props({ connections: [codexConnection], selection: codexSelection,
      eligibility: { ...codexEligibility, supports_tools: false, supports_mcp: true },
    });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    expect(screen.getByText(key("tools_unverified"))).toBeInTheDocument();
    expect(screen.queryByText(key("tools_supported"))).not.toBeInTheDocument();
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...eligibility, supports_tools: true }} />);
    expect(screen.queryByText(key("tools_supported"))).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
  });

  it("selects Codex explicitly by connection ID and uses only discovered model and effort options", async () => {
    const settings = props({ connections: [...connections, codexConnection] });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    await choose("connection", codexConnection.label);
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(null);
    expect(settings.onApply).not.toHaveBeenCalled();
    await choose("mode", i18n.t("nodiaAi:modes.agentic"));
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(codexSelection);
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("Codex discovered model");
    expect(screen.getByRole("button", { name: key("effort") })).toHaveTextContent("Extended observed");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    rerender(<ConfigurationDrawer {...settings} eligibility={codexEligibility} />);
    expect(screen.getByText(key("tools_unverified"))).toBeInTheDocument();
    await choose("effort", "New observed intensity");
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith({ ...codexSelection, effort_id: "new-fixture-effort" });
    expect(screen.queryByText(key("tools_unverified"))).not.toBeInTheDocument();
    expect(settings.onApply).not.toHaveBeenCalled();
  });

  it("shows verified tools only for the exact current observation and does not confuse chat availability with tools", () => {
    const settings = props({ connections: [codexConnection], selection: codexSelection, eligibility: codexEligibility });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    expect(screen.getByText(key("available"))).toBeInTheDocument();
    expect(screen.getByText(key("tools_unverified"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeEnabled();
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...codexEligibility, supports_mcp: true }} />);
    expect(screen.getByText(key("tools_supported"))).toBeInTheDocument();
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...codexEligibility, supports_mcp: true }} eligibilityBusy />);
    expect(screen.queryByText(key("tools_supported"))).not.toBeInTheDocument();
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...codexEligibility, supports_mcp: true }} eligibilityError="Synthetic failure" />);
    expect(screen.queryByText(key("tools_supported"))).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
  });

  it("opens only the exact Codex account management route in another tab when authorized", () => {
    const settings = props({ connections: [codexConnection], selection: codexSelection, eligibility: codexEligibility });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    expect(screen.queryByRole("link", { name: key("codex_manage") })).not.toBeInTheDocument();
    rerender(<ConfigurationDrawer {...settings} canManageConnection />);
    const link = screen.getByRole("link", { name: key("codex_manage") });
    expect(link).toHaveAttribute("href", `/ai-providers?provider=${codexSelection.connection_id}&mode=agentic`);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(key("codex_private_login"))).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(settings.onApply).not.toHaveBeenCalled();
  });

  it("does not apply disabled Codex configuration even when a previous observation was available", () => {
    render(<ConfigurationDrawer {...props({ connections: [{ ...codexConnection, modes: codexConnection.modes.map(item => ({ ...item, configuration: "disabled" })) }], selection: codexSelection, eligibility: codexEligibility })} />);
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("Codex discovered model");
    expect(screen.getByText(key("mode_disabled"))).toBeInTheDocument();
    expect(screen.queryByText(key("available"))).not.toBeInTheDocument();
    expect(screen.queryByText(key("tools_unverified"))).not.toBeInTheDocument();
  });

  it("does not treat configured models as availability or silently substitute a missing model", () => {
    const settings = props({ selection: { ...agentic, model_id: "old-fixture-model" }, eligibility: null });
    render(<ConfigurationDrawer {...settings} />);
    expect(settings.onSelectionChange).toHaveBeenCalledWith({ ...agentic, model_id: "old-fixture-model" });
    expect(screen.getByText(key("selection_missing"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent(i18n.t("nodiaAi:configuration.missing_model", { id: "old-fixture-model" }));
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
  });

  it("ignores an observation for another selection and a routing target from another connection", () => {
    const { rerender } = render(<ConfigurationDrawer {...props({ eligibility: { ...eligibility, selection: agentic } })} />);
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    rerender(<ConfigurationDrawer {...props({ eligibility: { ...eligibility, routing_target: {
      ...eligibility.routing_target!, selection: { ...agentic, connection_id: "99", mode: "agentic" },
    } } })} />);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: key("check_again") })).not.toBeInTheDocument();
  });

  it("rechecks a successful unavailable observation and preserves the edited draft until explicitly applied", async () => {
    const user = userEvent.setup();
    const settings = props({ eligibility: { ...eligibility, available: false, routing_target: null, reason: "nodia_ai:runtime_busy" } });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    await choose("model", "Other discovered model");
    const changed = { ...api, model_id: "fixture-other" };
    expect(screen.queryByRole("button", { name: key("check_again") })).not.toBeInTheDocument();
    const unavailable = { ...eligibility, selection: changed, available: false, routing_target: null, reason: "nodia_ai:runtime_busy" };
    rerender(<ConfigurationDrawer {...settings} eligibility={unavailable} />);
    const dialog = screen.getByRole("dialog");
    const model = screen.getByRole("button", { name: key("model") });
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: key("check_again") }));
    expect(settings.onRetryEligibility).toHaveBeenCalledTimes(1);
    const cancel = screen.getByRole("button", { name: key("cancel") });
    cancel.focus();
    rerender(<ConfigurationDrawer {...settings} eligibility={unavailable} eligibilityBusy />);
    expect(screen.getByRole("button", { name: key("check_again") })).toBeDisabled();
    expect(screen.getByText(key("checking"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("model") })).toBe(model);
    expect(model).toHaveTextContent("Other discovered model");
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(cancel).toHaveFocus();
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...unavailable, available: true, reason: null }} />);
    expect(screen.getByText(key("api_available"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: key("check_again") })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("model") })).toBe(model);
    expect(settings.onApply).not.toHaveBeenCalled();
    expect(settings.onClose).not.toHaveBeenCalled();
    expect(settings.onSelectionChange).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: key("apply") }));
    await waitFor(() => expect(settings.onApply).toHaveBeenCalledExactlyOnceWith({ selection: changed, routingEnabled: false }));
  });

  it("blocks concurrent eligibility rechecks and disables retry while the chat is read only", async () => {
    const user = userEvent.setup();
    const unavailable = { ...eligibility, available: false, routing_target: null };
    const retry = vi.fn(() => rerender(<ConfigurationDrawer {...settings} eligibilityBusy />));
    const settings = props({ eligibility: unavailable, onRetryEligibility: retry });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    await user.dblClick(screen.getByRole("button", { name: key("check_again") }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: key("check_again") })).toBeDisabled();
    rerender(<ConfigurationDrawer {...settings} readOnly />);
    expect(screen.getByRole("button", { name: key("check_again") })).toBeDisabled();
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("API configured");
  });

  it("uses the chosen mode's persisted model and effort without inheriting Web configuration", async () => {
    const settings = props(); render(<ConfigurationDrawer {...settings} />);
    await choose("mode", i18n.t("nodiaAi:modes.agentic"));
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(agentic);
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("Agent configured");
    expect(screen.getByRole("button", { name: key("effort") })).toHaveTextContent("Deep observed");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
  });

  it("does not reset configuration when the already selected option is clicked", async () => {
    const settings = props({ routingEnabled: true }); render(<ConfigurationDrawer {...settings} />);
    await choose("connection", "Fixture connection");
    await choose("mode", i18n.t("nodiaAi:modes.api_key"));
    await choose("model", "API configured");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("API configured");
    expect(settings.onSelectionChange).toHaveBeenCalledTimes(1);
  });

  it("keeps an unassigned API mode empty without inventing a model", async () => {
    const connection = { ...connections[0], modes: connections[0].modes.map(item => item.mode === "api_key" ? { ...item, configuration: "incomplete" as const, configured_selection: null, models: [] } : item) };
    const settings = props({ connections: [connection], selection: null, eligibility: null }); render(<ConfigurationDrawer {...settings} />);
    await choose("connection", "Fixture connection");
    await choose("mode", i18n.t("nodiaAi:modes.api_key"));
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent(key("unassigned_model"));
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
  });

  it("preserves the edited model through refetch and save failure, then permits a manual retry", async () => {
    const user = userEvent.setup(); const apply = vi.fn().mockRejectedValueOnce(new Error("synthetic failure")).mockResolvedValue(undefined);
    const settings = props({ onApply: apply });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    await choose("model", "Other discovered model");
    const changed = { ...api, model_id: "fixture-other" };
    expect(settings.onSelectionChange).toHaveBeenLastCalledWith(changed);
    rerender(<ConfigurationDrawer {...settings} isFetching />);
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("Other discovered model");
    expect(screen.getByRole("button", { name: key("model") })).toHaveAttribute("aria-disabled", "true");
    rerender(<ConfigurationDrawer {...settings} eligibility={{ ...eligibility, selection: changed }} />);
    await user.click(screen.getByRole("button", { name: key("apply") }));
    await waitFor(() => expect(apply).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("Other discovered model");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(settings.onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: key("apply") }));
    await waitFor(() => expect(apply).toHaveBeenCalledTimes(2));
    expect(apply).toHaveBeenLastCalledWith({ selection: changed, routingEnabled: false });
  });

  it("locks repeated submissions and Escape while a save is unresolved", async () => {
    let finish: (() => void) | undefined;
    const settings = props({ onApply: vi.fn(() => new Promise<void>(resolve => { finish = resolve; })) });
    const user = userEvent.setup(); render(<ConfigurationDrawer {...settings} />);
    await user.dblClick(screen.getByRole("button", { name: key("apply") }));
    expect(settings.onApply).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    expect(settings.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: key("cancel") })).toBeDisabled();
    await act(async () => { finish?.(); });
    await waitFor(() => expect(screen.getByRole("button", { name: key("cancel") })).toBeEnabled());
  });

  it("applies the exact API selection with retired delegation disabled", async () => {
    const user = userEvent.setup(); const settings = props({ routingEnabled: true });
    render(<ConfigurationDrawer {...settings} />);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: key("apply") }));
    await waitFor(() => expect(settings.onApply).toHaveBeenCalledWith({ selection: api, routingEnabled: false }));
  });

  it("distinguishes an empty catalog from an error and exposes retry without resetting the draft", async () => {
    const user = userEvent.setup(); const settings = props({ connections: [], selection: null, eligibility: null });
    const { rerender } = render(<ConfigurationDrawer {...settings} />);
    expect(screen.getByText(key("no_connections"))).toBeInTheDocument();
    rerender(<ConfigurationDrawer {...settings} error="Synthetic server error" />);
    expect(screen.queryByText(key("no_connections"))).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Synthetic server error");
    await user.click(screen.getByRole("button", { name: key("retry") }));
    expect(settings.onRetry).toHaveBeenCalledTimes(1);
  });

  it("blocks edits for read-only conversations without losing the current selection", () => {
    render(<ConfigurationDrawer {...props({ readOnly: true })} />);
    expect(screen.getByRole("button", { name: key("connection") })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: key("apply") })).toBeDisabled();
    expect(screen.getByRole("button", { name: key("model") })).toHaveTextContent("API configured");
  });
});
