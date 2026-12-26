import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InternalAxiosRequestConfig } from "axios";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import Home from "../../../../../modules/home/pages/Home";
import MUIProvider from "../../../../../providers/MUIProvider";
import { authorizationKeys } from "../../../../../services/authorizationService";
import useAuthStore from "../../../../../store/authStore";
import type { AuthorizationContextResponse } from "../../../../../store/generalSettings/types";
import i18n from "../../../../../translate";

const loadDemoPanel = vi.hoisted(() => vi.fn());

vi.mock("sileo", () => ({ Toaster: () => null, sileo: { error: vi.fn() } }));
vi.mock("../../../../../modules/home/pages/Home/components/DemoWorkspacePanel", () => {
  loadDemoPanel();
  return { default: () => null };
});

it("keeps the focused catalog link during revalidation and moves focus if its destination is revoked", async () => {
  const queryClient = new QueryClient();
  const originalAdapter = mainInstance.defaults.adapter;
  let resolveNext!: (context: AuthorizationContextResponse) => void;
  const next = new Promise<AuthorizationContextResponse>(resolve => { resolveNext = resolve; });
  const initial: AuthorizationContextResponse = { roles: ["reader"], actions: [], modules: [{
    module_group_key: "core", translates: [], modules: [{ key: "users", link: "/users", translates: [] }],
  }] };
  useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000,
    user: { id: "home-qa", name: "Test" } });
  const queryKey = [...authorizationKeys.context(), "home-qa"];
  queryClient.setQueryData(queryKey, initial);
  mainInstance.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
    config, data: await next, status: 200, statusText: "OK", headers: {},
  });
  const view = render(
    <MemoryRouter><QueryClientProvider client={queryClient}><MUIProvider><Home /></MUIProvider></QueryClientProvider></MemoryRouter>,
  );

  try {
    const link = await screen.findByRole("link", { name: i18n.t("home:users_title") });
    expect(loadDemoPanel).not.toHaveBeenCalled();
    expect(queryClient.getQueryCache().find({ queryKey, exact: true })?.getObserversCount()).toBe(1);
    link.focus();
    act(() => { void queryClient.invalidateQueries({ queryKey: authorizationKeys.context() }); });
    await screen.findByRole("progressbar", { name: i18n.t("home:loading_modules") });
    expect(screen.getByRole("link", { name: i18n.t("home:users_title") })).toBe(link);
    expect(link).toHaveFocus();

    resolveNext({ ...initial, modules: [] });
    const region = screen.getByRole("region", { name: i18n.t("home:module_catalog") });
    await waitFor(() => expect(region).toHaveFocus());
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: i18n.t("home:no_modules_title") })).toBeVisible();
  } finally {
    resolveNext(initial);
    view.unmount();
    await queryClient.cancelQueries();
    queryClient.clear();
    mainInstance.defaults.adapter = originalAdapter;
    useAuthStore.getState().logout();
  }
});
