import useAuthStore from "../../../../../store/authStore";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { MemoryRouter } from "react-router";
import Home from "../../../../../modules/home/pages/Home";
import DemoHome from "../../../../../modules/home/pages/Home/DemoHome";
import MUIProvider from "../../../../../providers/MUIProvider";
import useGeneralSettingsStore from "../../../../../store/generalSettings/generalSettingsStore";
import * as authService from "../../../../../services/authorizationService";
import i18n from "../../../../../translate";

vi.mock("../../../../../services/authorizationService", () => ({
  useAuthorizationContext: vi.fn(),
}));
vi.mock("../../../../../modules/home/pages/Home/components/DemoWorkspacePanel", () => ({
  default: () => <h2>Demo workspace fixture</h2>,
}));

describe("Home", () => {
  const mockRefetch = vi.fn();

  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    useAuthStore.getState().logout();
    useAuthStore.getState().login({ token: "jwt", expiresAt: Date.now() + 900_000, user: { id: "42", name: "Test" } });
    vi.clearAllMocks();
    act(() => {
      useGeneralSettingsStore.getState().clearContext();
    });
    // Current synthetic query data drives navigation; stale-store isolation is
    // covered with the real transport in useVisibleModules tests.
    vi.mocked(authService.useAuthorizationContext).mockImplementation(() => ({
      data: useGeneralSettingsStore(),
      isLoading: false,
      isError: false,
      error: null,
      refetch: mockRefetch,
    } as unknown as ReturnType<typeof authService.useAuthorizationContext>));
  });

  it("renders the localized headline and module groups from the current authorization context", () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    act(() => {
      useGeneralSettingsStore.getState().setContext({
        roles: ["admin"],
        actions: [],
        modules: [
          {
            module_group_key: "ajustes-generales",
            translates: [
              { key: "key", es: "Ajustes Generales", en: "General Settings" },
            ],
            modules: [
              {
                key: "users",
                link: "/users",
                translates: [{ key: "key", es: "Usuarios", en: "Users" }],
              },
              {
                key: "roles",
                link: "/roles",
                translates: [{ key: "key", es: "Roles", en: "Roles" }],
              },
            ],
          },
        ],
      });
    });

    render(
      <MemoryRouter>
        <MUIProvider>
          <Home />
        </MUIProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: i18n.t("home:welcome") })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: /ajustes generales|general settings/i })
    ).toBeInTheDocument();

    expect(screen.getByText("Usuarios")).toBeInTheDocument();
    expect(screen.getByText("Roles")).toBeInTheDocument();
    expect(screen.getByTestId("card-icon-users")).toBeInTheDocument();
    expect(screen.getByTestId("card-icon-roles")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Demo workspace fixture" })).not.toBeInTheDocument();
  });

  it("uses public demo links without opening authorization queries", () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    useAuthStore.getState().logout();
    render(<MemoryRouter><MUIProvider><DemoHome /></MUIProvider></MemoryRouter>);

    expect(screen.getByRole("link", { name: i18n.t("modules:routes.business") })).toHaveAttribute("href", "/business");
    expect(screen.getByRole("link", { name: i18n.t("modules:routes.nodia_ai") })).toHaveAttribute("href", "/nodia-ai");
    expect(screen.getByRole("link", { name: i18n.t("modules:routes.nodia_ai") })).toHaveAccessibleDescription(i18n.t("home:demo_destination.preview"));
    expect(screen.getByRole("link", { name: i18n.t("modules:routes.business") })).not.toHaveAccessibleDescription();
    expect(screen.getByRole("link", { name: i18n.t("notifications:title") })).toHaveAttribute("href", "/notifications");
    expect(screen.getByRole("heading", { name: "Demo workspace fixture" })).toBeInTheDocument();
    expect(authService.useAuthorizationContext).not.toHaveBeenCalled();
  });

  it("shows the saved description in the active language and honors a cleared description", async () => {
    const originalLanguage = i18n.language;
    await act(() => i18n.changeLanguage("es"));
    act(() => {
      useGeneralSettingsStore.getState().setContext({
        roles: ["super_admin"],
        actions: [],
        modules: [{
          module_group_key: "general_settings",
          translates: [],
          modules: [
            {
              key: "users",
              link: "/users",
              translates: [
                { key: "comment", es: "Usuarios anterior", en: "Old users" },
                { key: "description", es: "Gestiona cuentas", en: "Manage accounts" },
              ],
            },
            {
              key: "roles",
              link: "/roles",
              translates: [
                { key: "comment", es: "Permisos anteriores", en: "Old permissions" },
                { key: "description", es: "", en: "" },
              ],
            },
          ],
        }],
      });
    });
    render(<MemoryRouter><MUIProvider><Home /></MUIProvider></MemoryRouter>);

    try {
      const users = screen.getByRole("link", { name: "Usuarios" });
      expect(users).toHaveAccessibleDescription("Gestiona cuentas");
      expect(screen.getByRole("link", { name: "Roles" })).not.toHaveAccessibleDescription();
      await act(() => i18n.changeLanguage("en"));
      expect(screen.getByRole("link", { name: "Users" })).toBe(users);
      expect(users).toHaveAccessibleDescription("Manage accounts");
      expect(screen.getByRole("link", { name: "Roles" })).not.toHaveAccessibleDescription();
    } finally {
      await act(() => i18n.changeLanguage(originalLanguage));
    }
  });

  it("renders error alert with retry button when isError is true", async () => {
    const user = userEvent.setup();

    vi.mocked(authService.useAuthorizationContext).mockReturnValue({
      isLoading: false,
      isError: true,
      error: new Error("Failed to fetch"),
      refetch: mockRefetch,
    } as unknown as ReturnType<typeof authService.useAuthorizationContext>);

    render(
      <MemoryRouter>
        <MUIProvider>
          <Home />
        </MUIProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("home-auth-error")).toBeInTheDocument();
    expect(screen.getByText(/error al cargar información/i)).toBeInTheDocument();
    expect(
      screen.getByText(/hubo un error al obtener la información de su usuario/i)
    ).toBeInTheDocument();

    const retryButton = screen.getByRole("button", { name: /reintentar/i });
    expect(retryButton).toBeInTheDocument();

    await user.click(retryButton);
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it("renders empty state when user has no modules assigned and no error", () => {
    render(
      <MemoryRouter>
        <MUIProvider>
          <Home />
        </MUIProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/sin módulos disponibles/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /sin módulos disponibles/i, level: 2 })).toBeVisible();
    expect(
      screen.getByText(/actualmente no tienes módulos asignados/i)
    ).toBeInTheDocument();
  });

  it("treats groups without navigable destinations as empty", () => {
    act(() => useGeneralSettingsStore.getState().setContext({
      roles: ["reader"], actions: [],
      modules: [{ module_group_key: "legacy", translates: [], modules: [
        { key: "legacy_without_destination", translates: [] },
        { key: "home_duplicate", link: "/?from=legacy", translates: [] },
      ] }],
    }));
    render(<MemoryRouter><MUIProvider><Home /></MUIProvider></MemoryRouter>);
    expect(screen.getByRole("heading", { name: i18n.t("home:no_modules_title") })).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("does not render description on card when module has no description", () => {
    act(() => {
      useGeneralSettingsStore.getState().setContext({
        roles: ["admin"],
        actions: [],
        modules: [
          {
            module_group_key: "negocios",
            translates: [
              { key: "key", es: "Negocios", en: "Businesses" },
            ],
            modules: [
              {
                key: "businesses",
                link: "/business",
                translates: [{ key: "key", es: "Mis Negocios", en: "My Businesses" }],
              },
            ],
          },
        ],
      });
    });

    render(
      <MemoryRouter>
        <MUIProvider>
          <Home />
        </MUIProvider>
      </MemoryRouter>
    );

    expect(screen.getByText("Mis Negocios")).toBeInTheDocument();
    expect(screen.getByTestId("card-icon-businesses")).toBeInTheDocument();
    expect(screen.queryByText(/businesses_desc/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/acceder al módulo/i)).not.toBeInTheDocument();
  });

  it("hides administrative cards without a validated session", () => {
    useAuthStore.getState().logout();
    useGeneralSettingsStore.getState().setContext({
      roles: [],
      actions: [],
      modules: [
        {
          module_group_key: "settings",
          translates: [],
          modules: [{ key: "users", translates: [] }],
        },
      ],
    });
    render(
      <MemoryRouter>
        <MUIProvider>
          <Home />
        </MUIProvider>
      </MemoryRouter>
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText(/sin módulos disponibles/i)).toBeInTheDocument();
  });
});
