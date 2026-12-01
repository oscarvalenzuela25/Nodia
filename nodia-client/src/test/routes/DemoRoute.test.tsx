import type { ReactNode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../config/api";
import { queryClient } from "../../config/reactQuery";
import router from "../../routes";
import useAuthStore from "../../store/authStore";
// Keep the lazy route's first transformation outside the navigation assertions.
import "../../components/DemoRoutePreview";

vi.mock("../../layouts/BaseLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("../../modules/nodiaAi/pages/NodiaAI", () => ({ default: () => <p>Private chat</p> }));
vi.mock("../../modules/finances/pages/DemoPersonalFinance", () => ({ default: () => <h1>Local finance</h1> }));
vi.mock("../../modules/finances/pages/PersonalFinance", () => ({ default: () => <h1>Private finance</h1> }));
vi.mock("../../modules/business/pages/DemoBusiness", () => ({ default: () => <h1>Local business</h1> }));
vi.mock("../../modules/business/pages/Business", () => ({ default: () => <h1>Account businesses</h1> }));
vi.mock("../../modules/business/pages/BusinessDetail", () => ({ default: () => <h1>Account business detail</h1> }));
vi.mock("../../modules/rentals/pages/DemoRentalReservations", () => ({ default: () => <h1>Local rentals</h1> }));
vi.mock("../../modules/rentals/pages/RentalReservations", () => ({ default: () => <h1>Private rentals</h1> }));
vi.mock("../../modules/teacher/pages/Teacher", () => ({ default: () => <p>Private Teacher</p> }));
vi.mock("../../modules/teacher/pages/TeacherNew", () => ({ default: () => <p>Private generator</p> }));
vi.mock("../../modules/news/pages/News", () => ({ default: () => <p>Private news</p> }));
vi.mock("../../modules/auth/pages/Login", () => ({ default: () => <h1>Login fixture</h1> }));

const originalAdapter = mainInstance.defaults.adapter;
const transport = vi.fn(async config => ({
  config,
  data: { roles: [] as string[], actions: [], modules: [] },
  status: 200,
  statusText: "OK",
  headers: {},
}));
let memory: ReturnType<typeof createMemoryRouter>;

function openRoute(path: string) {
  memory = createMemoryRouter(router.routes, { initialEntries: [path] });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={memory} /></QueryClientProvider>);
}

beforeEach(() => {
  useAuthStore.getState().logout();
  vi.stubEnv("VITE_DEMO_MODE", "true");
  transport.mockClear();
  mainInstance.defaults.adapter = transport;
});

afterEach(() => {
  memory?.dispose();
  useAuthStore.getState().logout();
  mainInstance.defaults.adapter = originalAdapter;
  vi.unstubAllEnvs();
});

describe("public demo route boundary", () => {
  it("opens a demo business directly and removes its local identifier upon account entry", async () => {
    openRoute("/business/demo-58db1490-7836-4d21-9837-1f10c27416fb?section=pos");
    expect(await screen.findByRole("heading", { name: "Local business" })).toBeVisible();
    expect(transport).not.toHaveBeenCalled();

    transport.mockImplementationOnce(async config => ({
      config, status: 200, statusText: "OK", headers: {},
      data: { roles: ["super_admin"], actions: [], modules: [] },
    }));
    act(() => {
      useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    });
    expect(await screen.findByRole("heading", { name: "Account businesses" })).toBeVisible();
    expect(memory.state.location.pathname).toBe("/business");
    expect(memory.state.location.search).toBe("");
    expect(screen.queryByRole("heading", { name: "Account business detail" })).not.toBeInTheDocument();
    expect(transport.mock.calls.every(([config]) => !config.url?.includes("demo-"))).toBe(true);
  });

  it.each([
    ["/tools/finances-personal", "/finances-personal", "Local finance", "Private finance"],
    ["/tools/reservations", "/reservations", "Local rentals", "Private rentals"],
  ])("opens the local product at the canonical destination of %s", async (alias, destination, local, authenticated) => {
    openRoute(alias);
    expect(await screen.findByRole("heading", { name: local })).toBeVisible();
    expect(memory.state.location.pathname).toBe(destination);
    expect(screen.queryByRole("heading", { name: authenticated })).not.toBeInTheDocument();
    expect(transport).not.toHaveBeenCalled();

    act(() => {
      useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    });
    await waitFor(() => expect(memory.state.location.pathname).toBe("/"));
    expect(screen.queryByRole("heading", { name: local })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: authenticated })).not.toBeInTheDocument();
    expect(transport).toHaveBeenCalledOnce();
  });

  it.each([
    ["/tools/nodia-ai?from=menu#preview", "/nodia-ai", "/nodia-ai"],
    ["/news/", "/news/", "/news"],
    ["/nodia-teacher", "/nodia-teacher", "/nodia-teacher"],
    ["/nodia-teacher/new", "/nodia-teacher/new", "/nodia-teacher/new"],
    ["/nodia-teacher/private-plan", "/nodia-teacher/private-plan", "/nodia-teacher"],
    ["/ai-providers", "/ai-providers", "/ai-providers"],
    ["/notifications", "/notifications", "/notifications"],
  ])("opens %s as a preview and offers a safe return", async (url, pathname, target) => {
    openRoute(url);
    const signIn = await screen.findByRole("link", { name: "Iniciar sesión" });
    expect(memory.state.location.pathname).toBe(pathname);
    if (url.startsWith("/tools/")) {
      expect(memory.state.location.search).toBe("?from=menu");
      expect(memory.state.location.hash).toBe("#preview");
    }
    expect(screen.queryByText(/^Private /u)).not.toBeInTheDocument();
    expect(transport).not.toHaveBeenCalled();

    await userEvent.click(signIn);
    expect(await screen.findByRole("heading", { name: "Login fixture" })).toBeVisible();
    expect(memory.state.location.state).toEqual({ demoReturnPath: target });
    expect(transport).not.toHaveBeenCalled();
  });

  it("checks actual module access after signing in from the preview", async () => {
    openRoute("/nodia-ai");
    await userEvent.click(await screen.findByRole("link", { name: "Iniciar sesión" }));
    await screen.findByRole("heading", { name: "Login fixture" });

    act(() => {
      useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    });
    await waitFor(() => expect(memory.state.location.pathname).toBe("/"));
    expect(screen.queryByText("Private chat")).not.toBeInTheDocument();
    expect(transport).toHaveBeenCalledOnce();
    expect(transport.mock.calls[0][0].url).toContain("/authorization/context");
  });

  it("returns a validated user to News and restores the preview on sign-out", async () => {
    openRoute("/news");
    await userEvent.click(await screen.findByRole("link", { name: "Iniciar sesión" }));
    await screen.findByRole("heading", { name: "Login fixture" });

    act(() => {
      useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    });
    expect(await screen.findByText("Private news")).toBeVisible();
    expect(memory.state.location.pathname).toBe("/news");

    act(() => useAuthStore.getState().logout());
    expect(await screen.findByRole("link", { name: "Iniciar sesión" })).toBeVisible();
    expect(screen.queryByText("Private news")).not.toBeInTheDocument();
  });

  it("keeps recovery distinct from visiting anonymously", () => {
    useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    useAuthStore.getState().setSessionStatus("unavailable");
    openRoute("/news");

    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Iniciar sesión" })).not.toBeInTheDocument();
    expect(screen.queryByText("Private news")).not.toBeInTheDocument();
    expect(transport).not.toHaveBeenCalled();
  });

  it("restores the existing anonymous redirect with the switch off", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "false");
    openRoute("/news");
    expect(await screen.findByRole("heading", { name: "Login fixture" })).toBeVisible();
    expect(memory.state.location.pathname).toBe("/login");
    expect(transport).not.toHaveBeenCalled();
  });
});
