import { webcrypto } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosHeaders, type AxiosAdapter } from "axios";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import CvLinkedInContentDialog from "../../../../../modules/nodiaCv/components/CvLinkedInContentDialog";
import type { CvModelSelectorProps } from "../../../../../modules/nodiaCv/components/CvModelSelector/CvModelSelector";
import type { LinkedInContent } from "../../../../../modules/nodiaCv/infrastructure/linkedinContentSchema";
import type { LinkedInTranslationInput, LinkedInTranslationReceipt } from "../../../../../modules/nodiaCv/infrastructure/linkedinTranslationSchema";
import type { ProfileSummary } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
import useAuthStore from "../../../../../store/authStore";
import i18n from "../../../../../translate";

const model = { connection_id: "12", mode: "agentic", model_id: "fixture", effort_id: "medium" } as const;
const profile: ProfileSummary = {
  id: "00000000-0000-4000-8000-000000000010",
  revision: 2,
  profile_name: "Perfil de prueba",
  full_name: "Nombre de prueba",
  professional_title: "Titular de perfil",
};
const saved: LinkedInContent = {
  profile_id: profile.id, revision: 1, profile_revision: profile.revision, primary_language: "es",
  variants: { es: { headline: "Desarrolladora", about: "", reviewed_profile_revision: null } },
};
const adapter = mainInstance.defaults.adapter;
let client: QueryClient;

vi.mock("../../../../../modules/nodiaCv/components/CvModelSelector", () => ({
  default: ({ onApply }: CvModelSelectorProps) => (
    <button type="button" onClick={() => { void onApply(model); }}>Aplicar modelo de prueba</button>
  ),
}));

beforeEach(async () => {
  await i18n.changeLanguage("es");
  vi.stubGlobal("crypto", webcrypto);
  sessionStorage.clear();
  client = new QueryClient();
  const claims = btoa(JSON.stringify({
    sub: "42", sid: "00000000-0000-4000-8000-000000000020", token_use: "access",
  })).replace(/=+$/, "");
  useAuthStore.setState({
    user: { id: "42", name: "Fixture" }, token: `fixture.${claims}.fixture`, sessionVersion: 4,
    sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 120_000,
  });
});

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  vi.unstubAllGlobals();
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
  mainInstance.defaults.adapter = adapter;
});

it("applies a translation as a draft, asks before replacement, and locks the editor and navigation during admission", async () => {
  let current = saved;
  const requests: LinkedInTranslationInput[] = [];
  const put = vi.fn();
  let release: (() => void) | undefined;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  const close = vi.fn();
  mainInstance.defaults.adapter = (async config => {
    const url = config.url ?? "";
    const response = (data: unknown) => ({ status: 200, statusText: "OK", data, headers: new AxiosHeaders(), config });
    if (url.endsWith("/linkedin-content")) {
      if (config.method === "put") put(config.data);
      return response(current);
    }
    if (url.endsWith("/ai-selection/catalog")) {
      return response({ items: [{
        connection_id: "12", label: "Fixture", provider_key: "openai", is_active: true, modes: [],
      }], next_cursor: null });
    }
    if (url.endsWith("/ai-selection/eligibility")) {
      return response({ selection: model, eligible: true, configured: true, qualified: false, reason_code: "available", checked_at: null });
    }
    if (url.endsWith("/linkedin-translations") && config.method === "post") {
      const { source, ...intent } = JSON.parse(String(config.data)) as LinkedInTranslationInput;
      requests.push({ ...intent, source });
      const english = intent.source_language === "es";
      if (!english) await delayed;
      return response({
        ...intent, profile_id: profile.id,
        id: english ? "00000000-0000-4000-8000-000000000030" : "00000000-0000-4000-8000-000000000031",
        state: "ready", language: english ? "en" : "es", result: { headline: english ? "Developer" : "Programadora" },
        error_code: null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 60_000).toISOString(),
      } satisfies LinkedInTranslationReceipt);
    }
    throw new Error(`Unexpected request ${config.method} ${url}`);
  }) satisfies AxiosAdapter;
  const router = createMemoryRouter([
    { path: "/", element: <CvLinkedInContentDialog profile={profile} demo={false} onClose={close} /> },
    { path: "/other", element: <p>Otra pantalla</p> },
  ]);
  const user = userEvent.setup();
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const english = await screen.findByRole("button", { name: "Traducir al inglés" });
  await waitFor(() => expect(english).toBeEnabled());
  await user.click(english);
  const config = await screen.findByRole("dialog", { name: "Configurar traducción" });
  await user.click(within(config).getByRole("button", { name: "Aplicar modelo de prueba" }));
  const start = within(config).getByRole("button", { name: "Traducir" });
  await waitFor(() => expect(start).toBeEnabled());
  await user.click(start);
  await waitFor(() => expect(screen.getByRole("tab", { name: "Inglés" })).toHaveAttribute("aria-selected", "true"));
  expect(screen.getByRole("textbox", { name: "Titular" })).toHaveValue("Developer");
  expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  expect(requests).toEqual([expect.objectContaining({ source: { headline: "Desarrolladora" }, selection: model })]);
  expect(put).not.toHaveBeenCalled();

  const spanish = screen.getByRole("button", { name: "Traducir al español" });
  await waitFor(() => expect(spanish).toBeEnabled());
  await user.click(spanish);
  let confirm = await screen.findByRole("dialog", { name: /reemplazar el contenido/i });
  await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));
  expect(requests).toHaveLength(1);
  await user.click(spanish);
  confirm = await screen.findByRole("dialog", { name: /reemplazar el contenido/i });
  await user.click(within(confirm).getByRole("button", { name: "Traducir y reemplazar" }));
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[1]).toMatchObject({ source_language: "en", source: { headline: "Developer" } });
  expect(screen.getByRole("textbox", { name: "Titular" })).toBeDisabled();
  expect(screen.getByRole("tab", { name: "Español" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Quitar Español" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Quitar Inglés" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Enlace de Acerca de" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  await user.keyboard("{Escape}");
  await act(async () => { await router.navigate("/other"); });
  expect(close).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe("/");

  current = { ...saved, revision: 2 };
  await act(async () => { release?.(); });
  expect(await screen.findByText(i18n.t("nodiaCv:linkedin_translation.stale"))).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Titular" })).toHaveValue("Developer");
  expect(screen.getByRole("textbox", { name: "Titular" })).toBeEnabled();
  expect(put).not.toHaveBeenCalled();
});

it("manages languages from the toolbar and preserves the editable link when it folds", async () => {
  const record: LinkedInContent = {
    ...saved,
    variants: {
      es: { headline: "Desarrolladora", about: "Diseño interfaces.", reviewed_profile_revision: null,
        about_link: { label: "Portafolio", url: "https://example.com/portfolio" } },
    },
  };
  mainInstance.defaults.adapter = (async config => {
    if (config.method !== "get" || !config.url?.endsWith("/linkedin-content")) throw new Error("Unexpected LinkedIn request");
    return { status: 200, statusText: "OK", data: record, headers: new AxiosHeaders(), config };
  }) satisfies AxiosAdapter;
  const user = userEvent.setup();
  const router = createMemoryRouter([
    { path: "/", element: <CvLinkedInContentDialog profile={profile} demo={false} onClose={vi.fn()} /> },
  ]);
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const addLanguage = await screen.findByRole("button", { name: "Agregar Inglés" });
  await waitFor(() => expect(addLanguage).toBeEnabled());
  await user.click(addLanguage);
  expect(screen.getByRole("tab", { name: "Inglés" })).toHaveAttribute("aria-selected", "true");
  const removeSpanish = screen.getByRole("button", { name: "Quitar Español" });
  await user.click(removeSpanish);
  const confirm = await screen.findByRole("dialog", { name: "Quitar Español" });
  await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(removeSpanish).toHaveFocus());
  await user.click(screen.getByRole("tab", { name: "Español" }));
  expect(screen.getByRole("textbox", { name: "Titular" })).toHaveValue("Desarrolladora");

  const disclosure = screen.getByRole("button", { name: "Enlace de Acerca de" });
  expect(disclosure).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("textbox", { name: /Etiqueta/ })).not.toBeInTheDocument();
  await user.click(disclosure);
  const label = screen.getByRole("textbox", { name: /Etiqueta/ });
  await user.clear(label);
  await user.type(label, "Proyectos");
  await user.click(disclosure);
  expect(label).not.toBeVisible();
  await user.click(screen.getByRole("button", { name: "Copiar Acerca de" }));
  expect(await navigator.clipboard.readText()).toBe("Diseño interfaces.\n\nProyectos: https://example.com/portfolio");
  await user.click(disclosure);
  expect(label).toHaveValue("Proyectos");
});

it("restores the mobile editor and preview scroll positions independently", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query, matches: /max-width/.test(query),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  mainInstance.defaults.adapter = (async config => {
    if (config.method !== "get" || !config.url?.endsWith("/linkedin-content")) throw new Error("Unexpected LinkedIn request");
    return { status: 200, statusText: "OK", data: saved, headers: new AxiosHeaders(), config };
  }) satisfies AxiosAdapter;
  const router = createMemoryRouter([
    { path: "/", element: <CvLinkedInContentDialog profile={profile} demo={false} onClose={vi.fn()} /> },
  ]);
  const user = userEvent.setup();
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  const editor = await screen.findByRole("tabpanel");
  const about = screen.getByRole("textbox", { name: "Acerca de" });
  await user.type(about, "Diseño interfaces.");
  const preview = screen.getByRole("button", { name: "Vista previa" });
  const edit = screen.getByRole("button", { name: "Editar" });

  editor.scrollTop = 120;
  await user.click(preview);
  expect(editor.scrollTop).toBe(0);
  editor.scrollTop = 65;
  await user.click(edit);
  expect(editor.scrollTop).toBe(120);
  expect(about).toHaveValue("Diseño interfaces.");
  await user.click(preview);
  expect(editor.scrollTop).toBe(65);
});
