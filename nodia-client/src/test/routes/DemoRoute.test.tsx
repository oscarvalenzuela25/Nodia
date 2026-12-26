import type { ReactNode } from "react";
import type { AxiosAdapter } from "axios";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../config/api";
import { queryClient } from "../../config/reactQuery";
import { readDemoWorkspace } from "../../demo/demoStorage";
import Topbar from "../../layouts/components/Topbar/Topbar";
import { useGoogleSignIn } from "../../modules/auth/infrastructure/useServices";
import router from "../../routes";
import useAuthStore from "../../store/authStore";
// Keep the lazy routes' first transformation outside the navigation assertions.
import "../../components/DemoRoutePreview";
import "../../modules/home/pages/Home";
import "../../modules/home/pages/Home/DemoHome";

vi.mock("../../layouts/BaseLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <><Topbar onDrawerToggle={() => undefined} /><main>{children}</main></>,
}));
vi.mock("../../layouts/components/Topbar/components/AiProviderIndicators", () => ({ default: () => null }));
vi.mock("@react-oauth/google", () => ({ googleLogout: vi.fn() }));
vi.mock("../../demo/demoStorage", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../demo/demoStorage")>(),
  readDemoWorkspace: vi.fn(),
}));
vi.mock("../../modules/nodiaAi/pages/NodiaAI", () => ({ default: () => <p>Private chat</p> }));
vi.mock("../../modules/generalSettings/pages/EcommerceSettings", () => ({ default: () => <p>Private Ecommerce</p> }));
vi.mock("../../modules/finances/pages/DemoPersonalFinance", () => ({ default: () => <h1>Local finance</h1> }));
vi.mock("../../modules/finances/pages/PersonalFinance", () => ({ default: () => <h1>Private finance</h1> }));
vi.mock("../../modules/business/pages/DemoBusiness", () => ({ default: () => <h1>Local business</h1> }));
vi.mock("../../modules/business/pages/Business", () => ({ default: () => <h1>Account businesses</h1> }));
vi.mock("../../modules/business/pages/BusinessDetail", () => ({ default: () => <h1>Account business detail</h1> }));
vi.mock("../../modules/rentals/pages/DemoRentalReservations", () => ({ default: () => <h1>Local rentals</h1> }));
vi.mock("../../modules/rentals/pages/RentalReservations", () => ({ default: () => <h1>Private rentals</h1> }));
vi.mock("../../modules/teacher/pages/Teacher", () => ({ default: () => <p>Private Teacher</p> }));
vi.mock("../../modules/teacher/pages/TeacherNew", () => ({ default: () => <p>Private generator</p> }));
vi.mock("../../modules/notifications/pages/NotificationSettings/NotificationSettings", () => ({
  default: () => <p>Private notifications</p>,
}));
vi.mock("../../modules/auth/pages/Login", () => ({
  default: function LoginFixture() {
    const signIn = useGoogleSignIn();
    return <><h1>Login fixture</h1><button type="button" onClick={() => signIn.mutate("synthetic-credential")}>Sign in fixture</button></>;
  },
}));

const originalAdapter = mainInstance.defaults.adapter;
const transport = vi.fn<AxiosAdapter>(async config => ({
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
  vi.mocked(readDemoWorkspace).mockReset().mockResolvedValue({ shortcutKey: "business", revision: "a".repeat(32) });
});

afterEach(() => {
  memory?.dispose();
  useAuthStore.getState().logout();
  mainInstance.defaults.adapter = originalAdapter;
  vi.unstubAllEnvs();
});

describe("public demo route boundary", () => {
  it("restores the saved browser shortcut after signing out from the account menu", async () => {
    transport.mockImplementationOnce(async config => ({
      config, status: 200, statusText: "OK", headers: {},
      data: { token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "isolation-test", name: "Synthetic account" } },
    })).mockImplementationOnce(async config => ({
      config, status: 200, statusText: "OK", headers: {},
      data: {
        roles: ["super_admin"], actions: [], modules: [{ module_group_key: "account-qa", translates: [], modules: [{
          key: "business", link: "/business", translates: [{ key: "name", es: "Negocios de la cuenta", en: "Account businesses" }],
        }] }],
      },
    }));

    const user = userEvent.setup();
    openRoute("/");
    expect(await screen.findByRole("link", { name: "Abrir Negocios" })).toHaveAttribute("href", "/business");
    expect(screen.queryByRole("link", { name: "Negocios de la cuenta" })).not.toBeInTheDocument();
    expect(transport).not.toHaveBeenCalled();
    const readsBeforeLogin = vi.mocked(readDemoWorkspace).mock.calls.length;

    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    await user.click(await screen.findByRole("button", { name: "Sign in fixture" }));
    expect(await screen.findByRole("link", { name: "Negocios de la cuenta" })).toHaveAttribute("href", "/business");
    expect(screen.queryByRole("link", { name: "Abrir Negocios" })).not.toBeInTheDocument();
    expect(readDemoWorkspace).toHaveBeenCalledTimes(readsBeforeLogin);

    await user.click(screen.getByRole("button", { name: "Abrir menú de cuenta" }));
    await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));
    expect(await screen.findByRole("link", { name: "Abrir Negocios" })).toHaveAttribute("href", "/business");
    expect(screen.queryByRole("link", { name: "Negocios de la cuenta" })).not.toBeInTheDocument();
    expect(vi.mocked(readDemoWorkspace).mock.calls.length).toBeGreaterThan(readsBeforeLogin);
    await waitFor(() => expect(transport.mock.calls.map(([request]) => [request.method, request.url])).toEqual([
      ["post", expect.stringMatching(/\/auth\/login$/u)],
      ["get", expect.stringMatching(/\/authorization\/context$/u)],
      ["post", expect.stringMatching(/\/auth\/logout$/u)],
    ]));
  });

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
    ["/nodia-teacher", "/nodia-teacher", "/nodia-teacher"],
    ["/nodia-teacher/new", "/nodia-teacher/new", "/nodia-teacher/new"],
    ["/nodia-teacher/private-plan", "/nodia-teacher/private-plan", "/nodia-teacher"],
    ["/ai-providers", "/ai-providers", "/ai-providers"],
    ["/ecommerce-settings", "/ecommerce-settings", "/ecommerce-settings"],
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

  it.each([
    ["/nodia-ai", "Private chat"],
    ["/ecommerce-settings", "Private Ecommerce"],
  ])("checks actual module access after signing in from %s", async (path, privateSurface) => {
    openRoute(path);
    await userEvent.click(await screen.findByRole("link", { name: "Iniciar sesión" }));
    await screen.findByRole("heading", { name: "Login fixture" });

    act(() => {
      useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    });
    await waitFor(() => expect(memory.state.location.pathname).toBe("/"));
    expect(screen.queryByText(privateSurface)).not.toBeInTheDocument();
    expect(transport).toHaveBeenCalledOnce();
    expect(transport.mock.calls[0][0].url).toContain("/authorization/context");
  });

  it("returns a validated user to Notifications and restores the preview on sign-out", async () => {
    openRoute("/notifications");
    await userEvent.click(await screen.findByRole("link", { name: "Iniciar sesión" }));
    await screen.findByRole("heading", { name: "Login fixture" });

    act(() => {
      useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    });
    expect(await screen.findByText("Private notifications")).toBeVisible();
    expect(memory.state.location.pathname).toBe("/notifications");

    act(() => useAuthStore.getState().logout());
    expect(await screen.findByRole("link", { name: "Iniciar sesión" })).toBeVisible();
    expect(screen.queryByText("Private notifications")).not.toBeInTheDocument();
  });

  it("keeps recovery distinct from visiting anonymously", () => {
    useAuthStore.getState().login({ token: "synthetic", expiresAt: Date.now() + 900_000, user: { id: "visitor-test", name: "Synthetic visitor" } });
    useAuthStore.getState().setSessionStatus("unavailable");
    openRoute("/notifications");

    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Iniciar sesión" })).not.toBeInTheDocument();
    expect(screen.queryByText("Private notifications")).not.toBeInTheDocument();
    expect(transport).not.toHaveBeenCalled();
  });

  it("restores the existing anonymous redirect with the switch off", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "false");
    openRoute("/notifications");
    expect(await screen.findByRole("heading", { name: "Login fixture" })).toBeVisible();
    expect(memory.state.location.pathname).toBe("/login");
    expect(transport).not.toHaveBeenCalled();
  });

  it.each(["true", "false"])("retires the old News URL when demo mode is %s", async (demoMode) => {
    vi.stubEnv("VITE_DEMO_MODE", demoMode);
    openRoute("/news");
    await waitFor(() => expect(memory.state.location.pathname).toBe("/404"));
    expect(await screen.findByRole("heading", { level: 1, name: "404 - No encontrado" })).toBeVisible();
    expect(transport).not.toHaveBeenCalled();
  });
});
