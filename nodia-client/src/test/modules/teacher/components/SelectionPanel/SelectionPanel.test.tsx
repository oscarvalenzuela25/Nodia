import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SelectionPanel from "../../../../../modules/teacher/components/SelectionPanel";
import type { ConnectionCatalog, ConnectionModelsObservation } from "../../../../../modules/teacher/infrastructure/selection";
import type { Selection } from "../../../../../modules/teacher/infrastructure/schemas";
import i18n from "../../../../../translate";

const mocks = vi.hoisted(() => ({ query: vi.fn(), catalogRefetch: vi.fn(), modelsRefetch: vi.fn(), eligibilityRefetch: vi.fn() }));
vi.mock("../../../../../modules/teacher/infrastructure/useServices", () => ({ useTeacherQuery: mocks.query }));
const exact: Selection = { connection_id: "2", mode: "agentic", model_id: "fixture-native-model", effort_id: "high" };
const catalogFixture = (): ConnectionCatalog => ({ items: [
  { connection_id: "1", label: "Other fixture", is_default: false, is_active: true, default_mode: "api_key", modes: [] },
  { connection_id: "2", label: "Default fixture", is_default: true, is_active: true, default_mode: "agentic", modes: [
    { mode: "agentic", configuration: "configured", configured_selection: exact, models: [{ model_id: exact.model_id, label: "Native fixture", efforts: [{ effort_id: "high", label: "high" }] }] },
    { mode: "api_key", configuration: "incomplete", configured_selection: null, models: [{ model_id: "other-fixture-model", label: "Other fixture model", efforts: [] }] },
  ] },
], next_cursor: null });
let catalog: ConnectionCatalog;
let eligible: boolean;
let failed: boolean;
let fetching: boolean;
let observed: Selection;
let modelData: ConnectionModelsObservation | undefined;
let modelsFetching: boolean;
let modelsFailed: boolean;
let eligibilityFetching: boolean;
let reasonCode: string;
const onSave = vi.fn(async () => {});
beforeEach(() => {
  catalog = catalogFixture(); eligible = true; failed = false; fetching = false; observed = exact; onSave.mockReset(); onSave.mockResolvedValue(undefined);
  mocks.catalogRefetch.mockReset(); mocks.eligibilityRefetch.mockReset();
  mocks.modelsRefetch.mockReset(); modelData = undefined; modelsFetching = false; modelsFailed = false; eligibilityFetching = false;
  reasonCode = "adapter_unqualified";
  mocks.query.mockImplementation((path: string) => path.endsWith("/models")
    ? { data: modelData, isLoading: modelsFetching && !modelData, isFetching: modelsFetching, isError: modelsFailed, refetch: mocks.modelsRefetch }
    : { data: path === "connections" ? catalog : { selection: observed, eligible, reason_code: eligible ? null : reasonCode, checked_at: null }, isLoading: false, isFetching: fetching || (path !== "connections" && eligibilityFetching), isError: failed, refetch: path === "connections" ? mocks.catalogRefetch : mocks.eligibilityRefetch });
});

describe("Teacher composer selection", () => {
  it("shows an inactive historical connection as unavailable and only lists active replacements", async () => {
    catalog.items[1].is_active = false;
    catalog.items[0].is_default = true;
    const changed = vi.fn();
    render(<SelectionPanel intent="create" initial={exact} busy={false} onSelectionChange={changed} />);

    const provider = screen.getByRole("button", { name: "Conexión" });
    expect(provider).toHaveTextContent("Default fixture");
    expect(screen.getByText(i18n.t("teacher:selection_issues.mode_disabled"))).toBeInTheDocument();
    await userEvent.setup().click(provider);
    expect(screen.queryByRole("option", { name: "Default fixture" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Other fixture" })).toBeInTheDocument();
    expect(changed).toHaveBeenLastCalledWith({ selection: null, ready: false });
  });

  it("keeps unapplied changes when closed and restores focus without saving on Escape", async () => {
    const user = userEvent.setup();
    const dirty = vi.fn();
    catalog.items[1].modes[0].models[0].efforts.push({ effort_id: "low", label: "low" });
    render(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onDirtyChange={dirty} />);
    const trigger = screen.getByRole("button", { name: "Selección de IA" });
    expect(trigger).toHaveTextContent("Native fixture");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modelo" })).not.toBeInTheDocument();
    trigger.focus(); await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Razonamiento" }));
    await user.click(screen.getByRole("option", { name: "low" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
    expect(dirty).toHaveBeenLastCalledWith(true);
    expect(onSave).not.toHaveBeenCalled();
    await user.click(trigger);
    expect(screen.getByRole("button", { name: "Razonamiento" })).toHaveTextContent("low");
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("explains the public Codex failure without treating configured reasoning as runtime availability", () => {
    eligible = false; reasonCode = "codex_session_required";
    const changed = vi.fn();
    render(<SelectionPanel intent="create" initial={exact} busy={false} onSelectionChange={changed} />);
    expect(changed).toHaveBeenLastCalledWith({ selection: exact, ready: false });
    expect(screen.getByRole("button", { name: "Razonamiento" })).toHaveTextContent("high");
    expect(screen.getByRole("alert")).toHaveTextContent(i18n.t("teacher:reasons.codex_session_required"));
    expect(screen.queryByText(i18n.t("teacher:reasons.unknown"))).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    for (const code of ["codex_host_unconfigured", "codex_host_unverified", "codex_runtime_unavailable", "codex_session_required",
      "codex_model_unavailable", "codex_profile_busy", "codex_protocol_invalid", "agentic_connection_unavailable",
      "agentic_model_unavailable", "agentic_runtime_unavailable", "agentic_protocol_invalid", "configuration_changed", "runtime_busy"]) {
      for (const lng of ["es", "en"]) expect(i18n.exists(`teacher:reasons.${code}`, { lng })).toBe(true);
    }
  });

  it("recovers historical Codex options without saving provider configuration and enables only exact eligibility", async () => {
    catalog.items[1].provider_key = "openai";
    catalog.items[1].modes[0].models[0].efforts = [];
    modelsFetching = true;
    const changed = vi.fn();
    const props = { intent: "create" as const, initial: exact, busy: false, onSelectionChange: changed };
    const { rerender } = render(<SelectionPanel {...props} />);
    expect(screen.getByRole("status")).toHaveTextContent("Comprobando selección");
    expect(mocks.query).toHaveBeenCalledWith("connections/2/models", expect.anything(), { mode: "agentic" }, true,
      { staleTime: 30_000, refetchOnWindowFocus: false, refetchOnReconnect: false });
    expect(mocks.query).toHaveBeenLastCalledWith("connections/2/eligibility", expect.anything(), { mode: "agentic", model_id: exact.model_id, effort_id: "high" }, false);
    modelData = { connection_id: "2", mode: "agentic", models: [{ model_id: exact.model_id, label: "Live fixture", efforts: ["high", "future"].map(effort_id => ({ effort_id, label: effort_id })) }] };
    modelsFetching = false; eligibilityFetching = true;
    rerender(<SelectionPanel {...props} />);
    expect(screen.getByRole("button", { name: "Razonamiento" })).toHaveAttribute("aria-disabled", "false");
    expect(screen.queryByText(/El modelo elegido ya no aparece/)).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Razonamiento" }));
    await user.click(screen.getByRole("option", { name: "future" }));
    expect(changed).toHaveBeenLastCalledWith({ selection: { ...exact, effort_id: "future" }, ready: false });
    eligibilityFetching = false;
    rerender(<SelectionPanel {...props} />);
    expect(changed).toHaveBeenLastCalledWith({ selection: { ...exact, effort_id: "future" }, ready: false });
    observed = { ...exact, effort_id: "future" };
    rerender(<SelectionPanel {...props} />);
    expect(changed).toHaveBeenLastCalledWith({ selection: observed, ready: true });
    expect(onSave).not.toHaveBeenCalled();
    expect(catalog.items[1].modes[0].models[0].efforts).toEqual([]);
  });

  it("keeps reasoning editable while an eligibility check is pending", async () => {
    eligibilityFetching = true;
    catalog.items[1].modes[0].models[0].efforts.push({ effort_id: "low", label: "low" });
    const changed = vi.fn();
    render(<SelectionPanel intent="create" initial={exact} busy={false} onSelectionChange={changed} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Razonamiento" }));
    await user.click(screen.getByRole("option", { name: "low" }));
    expect(changed).toHaveBeenLastCalledWith({ selection: { ...exact, effort_id: "low" }, ready: false });
  });

  it("reports missing metadata as an incomplete selection rather than an endless check or missing model", () => {
    catalog.items[1].modes[0].models[0].efforts = [];
    render(<SelectionPanel intent="create" initial={exact} busy={false} onSelectionChange={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Completa la selección de IA");
    expect(screen.queryByText(/Comprobando selección/)).not.toBeInTheDocument();
    expect(screen.queryByText(/El modelo elegido ya no aparece/)).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("El catálogo recibido no incluye opciones de razonamiento");
  });

  it("reports live metadata failure and allows a local retry without losing the selected identity", async () => {
    catalog.items[1].provider_key = "openai"; modelsFailed = true;
    const changed = vi.fn();
    render(<SelectionPanel intent="create" initial={exact} busy={false} onSelectionChange={changed} />);
    expect(screen.getByRole("status")).toHaveTextContent("No se pudo comprobar la selección");
    expect(changed).toHaveBeenLastCalledWith({ selection: exact, ready: false });
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Native fixture");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(mocks.modelsRefetch).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not observe or retry native options while a generation or write owns the session", async () => {
    catalog.items[1].provider_key = "openai"; modelsFailed = true;
    render(<SelectionPanel intent="create" initial={exact} busy onSelectionChange={vi.fn()} />);
    expect(mocks.query).toHaveBeenCalledWith("connections/2/models", expect.anything(), { mode: "agentic" }, false, expect.anything());
    expect(mocks.query).toHaveBeenLastCalledWith("connections/2/eligibility", expect.anything(), { mode: "agentic", model_id: exact.model_id, effort_id: "high" }, false);
    const retry = screen.getByRole("button", { name: "Reintentar" });
    expect(retry).toBeDisabled();
    fireEvent.click(retry);
    expect(mocks.modelsRefetch).not.toHaveBeenCalled();
    expect(mocks.eligibilityRefetch).not.toHaveBeenCalled();
    expect(mocks.catalogRefetch).not.toHaveBeenCalled();
  });

  it("does not qualify or save a grouped model until its intensity is explicitly assigned", async () => {
    const ready = vi.fn();
    catalog.items[1].provider_key = "gemini";
    const initial = { ...exact, model_id: "fixture-next-high", effort_id: null };
    observed = initial;
    catalog.items[1].modes[0].models = ["high", "low"].map(effort => ({ model_id: `fixture-next-${effort}`, label: `Fixture Next (${effort})`, efforts: [{ effort_id: effort, label: effort }] }));
    render(<SelectionPanel presentation="composer" initial={initial} busy={false} onSave={onSave} onReadyChange={ready} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Selección de IA" }));
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Fixture Next");
    expect(ready).toHaveBeenLastCalledWith(false);
    expect(mocks.query).toHaveBeenLastCalledWith("connections/2/eligibility", expect.anything(), { mode: "agentic", model_id: initial.model_id }, false);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("groups reported Gemini variants and qualifies the explicit intensity using its real ID", async () => {
    const user = userEvent.setup(); const ready = vi.fn();
    const connection = catalog.items[1]; connection.provider_key = "gemini";
    const high = { ...exact, model_id: "fixture-next-high" };
    const low = { ...exact, model_id: "fixture-next-low", effort_id: "low" };
    connection.modes[0].configured_selection = high;
    connection.modes[0].models = ["high", "medium", "low"].map(effort => ({ model_id: `fixture-next-${effort}`, label: `Fixture Next (${effort})`, efforts: ["high", "medium", "low"].map(effort_id => ({ effort_id, label: effort_id })) }));
    observed = high;
    const { rerender } = render(<SelectionPanel presentation="composer" initial={high} busy={false} onSave={onSave} onReadyChange={ready} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Selección de IA" }));
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Fixture Next");
    await user.click(screen.getByRole("button", { name: "Modelo" }));
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: "Fixture Next" })).toBeVisible();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Razonamiento" }));
    await user.click(screen.getByRole("option", { name: "low" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(ready).toHaveBeenLastCalledWith(false);
    expect(mocks.query).toHaveBeenLastCalledWith("connections/2/eligibility", expect.anything(), { mode: "agentic", model_id: low.model_id, effort_id: "low" }, true);
    expect(screen.getByRole("button", { name: "Guardar selección" })).toBeDisabled();
    observed = low;
    rerender(<SelectionPanel presentation="composer" initial={high} busy={false} onSave={onSave} onReadyChange={ready} />);
    await user.click(screen.getByRole("button", { name: "Guardar selección" }));
    expect(onSave).toHaveBeenCalledExactlyOnceWith(low);
  });

  it("opens four accessible popover selectors and exposes only persisted readiness", async () => {
    const ready = vi.fn(); const dirty = vi.fn();
    const { rerender } = render(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Selección de IA" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeEnabled();
    for (const name of ["Conexión", "Modo", "Modelo", "Razonamiento"]) expect(screen.getByRole("button", { name })).toBeEnabled();
    await waitFor(() => expect(ready).toHaveBeenLastCalledWith(true));
    expect(dirty).toHaveBeenLastCalledWith(false);
    fetching = true;
    rerender(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Native fixture");
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveAttribute("aria-disabled", "true");
    expect(ready).toHaveBeenLastCalledWith(false);
    fetching = false;
    rerender(<SelectionPanel presentation="composer" initial={exact} busy onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.setup().click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("requires exact eligibility and explicit apply, preserving changes after a failed write", async () => {
    const ready = vi.fn(); const dirty = vi.fn(); const user = userEvent.setup();
    catalog.items[1].modes[0].models[0].efforts.push({ effort_id: "low", label: "low" });
    const low = { ...exact, effort_id: "low" };
    const { rerender } = render(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Selección de IA" }));
    await user.click(screen.getByRole("button", { name: "Razonamiento" }));
    await user.click(screen.getByRole("option", { name: "low" }));
    expect(ready).toHaveBeenLastCalledWith(false); expect(dirty).toHaveBeenLastCalledWith(true);
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Guardar selección" })).toBeDisabled();
    observed = low;
    rerender(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    onSave.mockRejectedValueOnce(new Error("fixture rejected write"));
    await user.click(screen.getByRole("button", { name: "Guardar selección" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar selección" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "Razonamiento" })).toHaveTextContent("low");
    expect(onSave).toHaveBeenCalledExactlyOnceWith(low);
    rerender(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    expect(onSave).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Guardar selección" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    expect(ready).toHaveBeenLastCalledWith(false);
    rerender(<SelectionPanel presentation="composer" initial={low} busy={false} onSave={onSave} onReadyChange={ready} onDirtyChange={dirty} />);
    await waitFor(() => expect(ready).toHaveBeenLastCalledWith(true));
    expect(dirty).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("button", { name: "Guardar selección" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Selección de IA" })).toHaveFocus());
  });

  it("allows canceling an unsaved selection without a mutation", async () => {
    const ready = vi.fn(); const user = userEvent.setup();
    render(<SelectionPanel presentation="composer" initial={exact} busy={false} onSave={onSave} onReadyChange={ready} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Selección de IA" }));
    await user.click(screen.getByRole("button", { name: "Modo" }));
    await user.click(screen.getByRole("option", { name: "API key" }));
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Sin modelo asignado");
    expect(ready).toHaveBeenLastCalledWith(false);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Modo" })).toHaveTextContent("Agentic");
    expect(ready).toHaveBeenLastCalledWith(true); expect(onSave).not.toHaveBeenCalled();
  });

  it("keeps a missing historical selection unavailable without substituting a default", async () => {
    const ready = vi.fn();
    render(<SelectionPanel presentation="composer" initial={{ ...exact, model_id: "retired-fixture-model" }} busy={false} onSave={onSave} onReadyChange={ready} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Selección de IA" }));
    expect(ready).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("retired-fixture-model");
    expect(screen.getByRole("alert")).toHaveTextContent(/El modelo elegido ya no aparece/);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not replay a rejected initial default and retains its explicit retry", async () => {
    onSave.mockRejectedValueOnce(new Error("fixture rejected write"));
    const { rerender } = render(<SelectionPanel presentation="composer" initial={null} busy={false} onSave={onSave} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar selección" })).toBeEnabled());
    expect(onSave).toHaveBeenCalledExactlyOnceWith(exact);
    rerender(<SelectionPanel presentation="composer" initial={null} busy={false} onSave={onSave} />);
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Native fixture");
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
const header = () => screen.getByRole("button", { name: /Selección de IA/ });

describe("Teacher exact selection", () => {
  it("provides a qualified configured default to the creation form without a separate save or PATCH", async () => {
    const changed = vi.fn();
    render(<SelectionPanel intent="create" initial={null} busy={false} onSelectionChange={changed} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: exact, ready: true }));
    expect(screen.getByRole("region", { name: "Selección de IA" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Selección de IA" })).toBeVisible();
    for (const name of ["Conexión", "Modo", "Modelo", "Razonamiento"]) expect(screen.getByRole("button", { name })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Selección de IA/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar selección" })).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
  it("keeps creation controls visible and not ready when the default is unqualified or missing", async () => {
    const changed = vi.fn(); eligible = false;
    const { rerender } = render(<SelectionPanel intent="create" initial={null} busy={false} onSelectionChange={changed} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: exact, ready: false }));
    expect(screen.getByRole("heading", { name: "Selección de IA" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Razonamiento" })).toBeVisible();
    catalog.items[1].is_default = false; catalog = { ...catalog };
    rerender(<SelectionPanel intent="create" initial={null} busy={false} onSelectionChange={changed} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: null, ready: false }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("lets an ineligible creation tuple change to a reported effort and waits for that exact eligibility", async () => {
    const changed = vi.fn(); const user = userEvent.setup();
    eligible = false;
    catalog.items[1].modes[0].models[0].efforts.push({ effort_id: "low", label: "low" });
    const low = { ...exact, effort_id: "low" };
    const props = { intent: "create" as const, initial: exact, busy: false, onSelectionChange: changed };
    const { rerender } = render(<SelectionPanel {...props} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: exact, ready: false }));
    const effort = screen.getByRole("button", { name: "Razonamiento" });
    expect(effort).toHaveAttribute("aria-disabled", "false");
    await user.click(effort);
    expect(screen.getAllByRole("option").map(option => option.textContent)).toEqual(["high", "low"]);
    await user.click(screen.getByRole("option", { name: "low" }));
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: low, ready: false }));
    expect(mocks.query).toHaveBeenLastCalledWith("connections/2/eligibility", expect.anything(), { mode: "agentic", model_id: exact.model_id, effort_id: "low" }, true);
    eligible = true;
    rerender(<SelectionPanel {...props} />);
    expect(changed).toHaveBeenLastCalledWith({ selection: low, ready: false });
    observed = low;
    rerender(<SelectionPanel {...props} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: low, ready: true }));
    expect(screen.queryByRole("button", { name: "Guardar selección" })).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("explains absent effort metadata and explicitly refetches the catalog without fabricating or saving a selection", async () => {
    const changed = vi.fn(); const user = userEvent.setup();
    catalog.items[1].modes[0].models[0].efforts = [];
    const props = { intent: "create" as const, initial: exact, busy: false, onSelectionChange: changed };
    const { rerender } = render(<SelectionPanel {...props} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: null, ready: false }));
    expect(screen.getByText(/El catálogo recibido no incluye opciones de razonamiento/).closest("[role=alert]")).toBeVisible();
    const effort = screen.getByRole("button", { name: "Razonamiento" });
    expect(effort).toHaveAttribute("aria-disabled", "true");
    await user.click(effort);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Actualizar conexiones" }));
    expect(mocks.catalogRefetch).toHaveBeenCalledOnce();
    expect(mocks.eligibilityRefetch).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
    catalog = catalogFixture();
    rerender(<SelectionPanel {...props} />);
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith({ selection: exact, ready: true }));
    expect(screen.getByRole("button", { name: "Razonamiento" })).toHaveTextContent("high");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("prefills the persisted designated default and saves it once, including under StrictMode", async () => {
    render(<StrictMode><SelectionPanel initial={null} busy={false} onSave={onSave} /></StrictMode>);
    await waitFor(() => expect(onSave).toHaveBeenCalledExactlyOnceWith(exact));
    expect(screen.getByRole("button", { name: "Modo" })).toHaveTextContent("Agentic");
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Native fixture");
    expect(screen.getByRole("button", { name: "Razonamiento" })).toHaveTextContent("high");
  });
  it("collapses only after the selection is confirmed by its owner and supports keyboard expansion", async () => {
    const { rerender } = render(<SelectionPanel initial={null} busy={false} onSave={onSave} />);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(header()).toHaveAttribute("aria-expanded", "true");
    rerender(<SelectionPanel initial={exact} busy={false} onSave={onSave} />);
    expect(header()).toHaveAttribute("aria-expanded", "false");
    const user = userEvent.setup(); header().focus(); await user.keyboard("{Enter}");
    expect(header()).toHaveAttribute("aria-expanded", "true");
    await user.click(header()); expect(header()).toHaveAttribute("aria-expanded", "false");
  });
  it("keeps a saved qualified selection collapsed without replacing it with the global default", () => {
    catalog.items[1].is_default = false; catalog.items[0].is_default = true;
    render(<SelectionPanel initial={exact} busy={false} onSave={onSave} />);
    expect(header()).toHaveAttribute("aria-expanded", "false"); expect(header()).toHaveTextContent("Default fixture");
    expect(onSave).not.toHaveBeenCalled();
  });
  it("blocks a historical model missing from discovery instead of selecting a new one", () => {
    render(<SelectionPanel initial={{ ...exact, model_id: "retired-fixture-model" }} busy={false} onSave={onSave} />);
    expect(screen.getByText(/El modelo elegido ya no aparece/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar selección" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("retired-fixture-model");
    expect(onSave).not.toHaveBeenCalled();
  });
  it.each(["none", "ambiguous", "disabled", "missing-model", "missing-effort"])("does not invent a usable default when configuration is %s", scenario => {
    if (scenario === "none") catalog.items[1].is_default = false;
    if (scenario === "ambiguous") catalog.items[0].is_default = true;
    if (scenario === "disabled") catalog.items[1].is_active = false;
    if (scenario === "missing-model") catalog.items[1].modes[0].configured_selection = null;
    if (scenario === "missing-effort") catalog.items[1].modes[0].models[0].efforts = [];
    render(<SelectionPanel initial={null} busy={false} onSave={onSave} />);
    expect(header()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Guardar selección" })).toBeDisabled(); expect(onSave).not.toHaveBeenCalled();
  });
  it("expands an unqualified saved selection and never auto-saves it", () => {
    eligible = false;
    render(<SelectionPanel initial={exact} busy={false} onSave={onSave} />);
    expect(header()).toHaveAttribute("aria-expanded", "true"); expect(screen.getByText(/Esta selección aún no/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
  it("preserves the draft after a rejected save and does not automatically retry on refetch", async () => {
    const { rerender } = render(<SelectionPanel initial={null} busy={false} onSave={onSave} />);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    catalog = catalogFixture(); rerender(<SelectionPanel initial={null} busy={false} onSave={onSave} />);
    expect(header()).toHaveAttribute("aria-expanded", "true"); expect(onSave).toHaveBeenCalledTimes(1);
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar selección" }));
    expect(onSave).toHaveBeenCalledTimes(2); expect(onSave).toHaveBeenLastCalledWith(exact);
  });
  it("does not auto-save while paused/busy, after a read error, or with eligibility for a different selection", () => {
    const { rerender } = render(<SelectionPanel initial={null} busy onSave={onSave} />);
    expect(onSave).not.toHaveBeenCalled(); failed = true;
    rerender(<SelectionPanel initial={null} busy={false} onSave={onSave} />); expect(onSave).not.toHaveBeenCalled();
    failed = false; observed = { ...exact, effort_id: null };
    rerender(<SelectionPanel initial={null} busy={false} onSave={onSave} />); expect(onSave).not.toHaveBeenCalled();
  });
  it("uses the chosen mode's own configured selection and leaves an unconfigured mode empty", async () => {
    render(<SelectionPanel initial={exact} busy={false} onSave={onSave} />);
    const user = userEvent.setup(); await user.click(header());
    await user.click(screen.getByRole("button", { name: "Modo" }));
    await user.click(screen.getByRole("option", { name: "API key" }));
    expect(screen.getByRole("button", { name: "Modelo" })).toHaveTextContent("Sin modelo asignado");
    expect(screen.getByRole("button", { name: "Guardar selección" })).toBeDisabled(); expect(onSave).not.toHaveBeenCalled();
  });
});
