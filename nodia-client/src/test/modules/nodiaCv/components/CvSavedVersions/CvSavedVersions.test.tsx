import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import CvSavedVersions from "../../../../../modules/nodiaCv/components/CvSavedVersions/CvSavedVersions";
import useAuthStore from "../../../../../store/authStore";
import i18n from "../../../../../translate";

const createdAt = "2026-12-18T12:00:00.000Z";
const published = {
  id: "875d1570-b160-40a4-8ec0-09215cd436de",
  name: "CV bilingüe de prueba",
  version_number: 4,
  profile_name: "Perfil de prueba",
  vacancy_title: null,
  vacancy_company: null,
  language: "en",
  available_languages: ["en", "es"],
  template: "classic",
  created_at: createdAt,
  published_at: createdAt,
  public_slug: "b9138413-c1c3-4344-be49-0f6efdca1bbf",
};
const unpublished = {
  ...published,
  id: "7ba486ff-dbf2-4f7b-8d7d-f4198eeb819b",
  name: "CV retirado",
  version_number: 3,
  published_at: null,
  public_slug: "85412a96-3594-41fb-bcdb-1938b07257a7",
};
const historical = {
  ...published,
  id: "898d014c-b03c-4d8e-964c-deacd280adfb",
  name: "CV histórico",
  version_number: 2,
  published_at: undefined,
  public_slug: undefined,
};
const publicPath = `/cv/${published.public_slug}?default-language=en`;
const adapter = mainInstance.defaults.adapter;
let client: QueryClient;

beforeEach(async () => {
  await i18n.changeLanguage("es");
  client = new QueryClient();
  useAuthStore.setState({
    user: { id: "42", name: "Synthetic owner" }, token: "synthetic",
    sessionVersion: 1, sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60_000,
  });
});

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  useAuthStore.setState({ user: null, token: null, sessionStatus: "anonymous" });
  mainInstance.defaults.adapter = adapter;
  vi.restoreAllMocks();
});

function renderVersions(items: () => unknown[] | Promise<unknown[]>, returnTarget?: { id: string; page: number }) {
  const read = vi.fn<AxiosAdapter>(async config => {
    try {
      const records = await items();
      const page = config.params.page as number;
      return { config, data: { items: records, page, limit: 10, total: (page - 1) * 10 + records.length }, status: 200, statusText: "OK", headers: new AxiosHeaders() };
    } catch {
      throw new AxiosError("Service unavailable", undefined, config, undefined, {
        config, data: {}, status: 503, statusText: "Unavailable", headers: new AxiosHeaders(),
      });
    }
  });
  mainInstance.defaults.adapter = read;
  render(<MemoryRouter><QueryClientProvider client={client}>
    <CvSavedVersions onDenial={vi.fn()} onGoToGeneration={vi.fn()} onEdit={vi.fn()} returnTarget={returnTarget} />
  </QueryClientProvider></MemoryRouter>);
  return read;
}

it("replaces the first loading panel with saved CVs and keeps them visible during revalidation", async () => {
  let release!: () => void;
  let response = new Promise<void>(resolve => { release = resolve; });
  const read = renderVersions(async () => {
    await response;
    return [published];
  });

  try {
    expect(await screen.findByTestId("table-skeleton")).toBeVisible();
    expect(screen.queryByText(i18n.t("nodiaCv:versions_empty"))).not.toBeInTheDocument();
    expect(screen.queryByText(published.name)).not.toBeInTheDocument();

    release();
    const savedCv = await screen.findByText(published.name);
    expect(screen.queryByTestId("table-skeleton")).not.toBeInTheDocument();

    response = new Promise<void>(resolve => { release = resolve; });
    const refreshing = client.invalidateQueries({ queryKey: ["nodiaCv", "42", 1, "versions"] });
    const progress = await screen.findByRole("progressbar", { name: i18n.t("nodiaCv:versions_refreshing") });
    expect(read).toHaveBeenCalledTimes(2);
    expect(savedCv).toBeVisible();
    expect(screen.queryByTestId("table-skeleton")).not.toBeInTheDocument();

    await act(async () => {
      release();
      await refreshing;
    });
    await waitFor(() => expect(progress).not.toBeInTheDocument());
    expect(savedCv).toBeVisible();
  } finally {
    release();
  }
});

it("restores the exact preview button on the page that opened the editor", async () => {
  const read = renderVersions(() => [unpublished, historical], { id: historical.id, page: 2 });
  const button = await screen.findByRole("button", { name: `Abrir vista previa de ${historical.name}` });
  await waitFor(() => expect(button).toHaveFocus());
  expect(read).toHaveBeenCalledTimes(1);
  expect(read.mock.calls[0][0].params).toEqual({ page: 2, limit: 10 });
});

it("links only the currently published row and removes its stale destination when revalidation fails", async () => {
  let records = () => [published, unpublished, historical];
  const read = renderVersions(() => records());
  const link = await screen.findByRole("link", { name: `Ver CV publicado de ${published.name}` });
  expect(link).toHaveAttribute("href", publicPath);
  expect(link).toHaveAttribute("target", "_blank");
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(read).toHaveBeenCalledTimes(1);

  records = () => { throw new Error("Test transport failure"); };
  await client.invalidateQueries({ queryKey: ["nodiaCv", "42", 1, "versions"] });
  await screen.findByRole("alert");
  expect(screen.getByText(published.name)).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();

  const user = userEvent.setup();
  const retry = await screen.findByRole("button", { name: i18n.t("core:retry") });
  records = () => [{ ...published, public_slug: "invalid" }, unpublished, historical];
  await user.click(retry);
  await waitFor(() => {
    expect(read).toHaveBeenCalledTimes(3);
    expect(retry).toBeEnabled();
  });
  expect(screen.getByRole("alert")).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();

  records = () => [{ ...published, published_at: null }, unpublished, historical];
  await user.click(retry);
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(screen.getByText(published.name)).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("opens the same public destination from the mobile Actions menu and omits it for a withdrawn CV", async () => {
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation(query => Object.defineProperty(
    matchMedia(query), "matches", { value: query.includes("max-width") },
  ));
  renderVersions(() => [published, unpublished]);
  const user = userEvent.setup();
  const card = await screen.findByRole("article", { name: published.name });
  const actions = within(card).getByRole("button", { name: i18n.t("layout:mobile_cards.actions", { name: published.name }) });
  await user.click(actions);

  const link = await screen.findByRole("menuitem", { name: "Ver CV publicado" });
  expect(link).toHaveAttribute("href", publicPath);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await user.keyboard("{Enter}");
  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  expect(actions).toHaveFocus();

  const withdrawnCard = screen.getByRole("article", { name: unpublished.name });
  await user.click(within(withdrawnCard).getByRole("button", { name: i18n.t("layout:mobile_cards.actions", { name: unpublished.name }) }));
  expect(await screen.findByRole("menuitem", { name: "Eliminar CV" })).toBeVisible();
  expect(screen.queryByRole("menuitem", { name: "Ver CV publicado" })).not.toBeInTheDocument();
});
