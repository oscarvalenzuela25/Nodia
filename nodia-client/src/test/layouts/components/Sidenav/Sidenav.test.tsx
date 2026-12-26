import useAuthStore from "../../../../store/authStore";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Sidenav from "../../../../../src/layouts/components/Sidenav/Sidenav";
import useGeneralSettingsStore from "../../../../../src/store/generalSettings/generalSettingsStore";

import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { useState } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import i18n from "../../../../translate";

// UI tests provide the current synthetic context explicitly. Actor/query
// isolation is exercised with the real transport in useVisibleModules tests.
vi.mock("../../../../services/authorizationService", () => ({
  useAuthorizationContext: () => ({ data: useGeneralSettingsStore() }),
}));

function matchDesktop(desktop = true) {
  return vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    matches: desktop && query.includes("min-width:1200px"), media: query,
    onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
}

describe("Sidenav", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  beforeEach(() => {
    useAuthStore.getState().logout();
    useAuthStore.getState().login({ token: "jwt", expiresAt: Date.now() + 900_000, user: { id: "42", name: "Test" } });
    act(() => {
      useGeneralSettingsStore.getState().clearContext();
    });
  });

  it.each([
    { mode: "demo", demo: true, desktop: false },
    { mode: "authenticated", demo: false, desktop: true },
  ])("keeps Nodia DB and Portfolio below Home in $mode", ({ demo, desktop }) => {
    if (demo) {
      vi.stubEnv("VITE_DEMO_MODE", "true");
      useAuthStore.getState().logout();
    }
    matchDesktop(desktop);
    const router = createMemoryRouter([{
      path: "*", element: <Sidenav mobileOpen={!desktop} desktopCollapsed={desktop} onDrawerClose={vi.fn()} />,
    }]);
    render(<RouterProvider router={router} />);
    const home = screen.getByRole("link", { name: "Inicio" });
    const db = screen.getByRole("link", { name: "Nodia DB" });
    const portfolio = screen.getByRole("link", { name: "Portafolio" });
    expect(home).toHaveAttribute("href", "/");
    expect(db).toHaveAttribute("href", "https://db.nodia-tools.cv/");
    expect(db).toHaveAttribute("target", "_blank");
    expect(db).toHaveAttribute("rel", "noopener noreferrer");
    expect(portfolio).toHaveAttribute("href", "https://portfolio.nodia-tools.cv");
    expect(portfolio).toHaveAttribute("target", "_blank");
    expect(portfolio).toHaveAttribute("rel", "noopener noreferrer");
    expect(home.closest("li")?.nextElementSibling).toBe(db.closest("li"));
    expect(db.closest("li")?.nextElementSibling).toBe(portfolio.closest("li"));
    expect(home).toHaveAttribute("aria-current", "page");
    expect(db).not.toHaveAttribute("aria-current");
  });

  it("exposes visitor routes as links and closes the demo drawer on entry", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    useAuthStore.getState().logout();
    const toggle = vi.fn();
    const router = createMemoryRouter([{ path: "*", element: <Sidenav mobileOpen onDrawerClose={toggle} /> }]);
    render(<RouterProvider router={router} />);
    const providers = screen.getByRole("link", { name: "Proveedores de IA" });
    const ecommerce = screen.getByRole("link", { name: "Ecommerce" });
    expect(ecommerce).toHaveAttribute("href", "/ecommerce-settings");
    expect(ecommerce).toHaveAccessibleDescription("Esta sección solo está disponible para usuarios con sesión iniciada.");
    expect(providers).toHaveAttribute("href", "/ai-providers");
    const teacher = screen.getByRole("link", { name: "Nodia Teacher" });
    expect(teacher).toHaveAttribute("href", "/nodia-teacher");
    expect(teacher).not.toHaveAttribute("target");
    await userEvent.click(providers);
    expect(router.state.location.pathname).toBe("/ai-providers");
    expect(toggle).toHaveBeenCalledOnce();
    expect(providers).toHaveAttribute("aria-current", "page");
    await userEvent.click(ecommerce);
    expect(router.state.location.pathname).toBe("/ecommerce-settings");
    expect(ecommerce).toHaveAttribute("aria-current", "page");
    expect(toggle).toHaveBeenCalledTimes(2);
    await userEvent.click(teacher);
    expect(router.state.location.pathname).toBe("/nodia-teacher");
    expect(teacher).toHaveAttribute("aria-current", "page");
    expect(toggle).toHaveBeenCalledTimes(3);
  });

  it("names the editorial drawer and restores focus from its visible close action", async () => {
    const editorialTheme = Object.assign(createTheme(), { editorial: true });
    const user = userEvent.setup();
    function Fixture() {
      const [open, setOpen] = useState(false);
      return <>
        <button onClick={() => setOpen(true)}>Abrir</button>
        <Sidenav mobileOpen={open} onDrawerClose={() => setOpen(false)} mobileDrawerId="fixture-drawer" />
      </>;
    }
    const router = createMemoryRouter([{ path: "/", element: <Fixture /> }]);
    render(<ThemeProvider theme={editorialTheme}><RouterProvider router={router} /></ThemeProvider>);

    const open = screen.getByRole("button", { name: "Abrir" });
    await user.click(open);
    expect(screen.getByRole("dialog", { name: "Navegación principal" })).toHaveAttribute("id", "fixture-drawer");
    const close = screen.getByRole("button", { name: "Cerrar" });
    expect(close).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(open).toHaveFocus();
  });

  it("omits unresolvable destinations and their empty navigation groups", () => {
    act(() => useGeneralSettingsStore.getState().setContext({ roles: [], actions: [], modules: [{
      module_group_key: "legacy", translates: [{ key: "name", es: "Grupo legado", en: "Legacy group" }],
      modules: [
        { key: "legacy_without_destination", translates: [{ key: "name", es: "Módulo legado", en: "Legacy module" }] },
        { key: "malformed_path", link: "\\legacy.invalid", translates: [{ key: "name", es: "Módulo con ruta inválida", en: "Module with invalid path" }] },
      ],
    }] }));
    const router = createMemoryRouter([{ path: "/", element: <Sidenav mobileOpen onDrawerClose={vi.fn()} /> }]);
    render(<RouterProvider router={router} />);

    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Módulo legado" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Módulo con ruta inválida" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Grupo legado" })).not.toBeInTheDocument();
  });

  it("retains the canonical parent selection on internal pages and selects only a more specific module when present", async () => {
    const modules = [
      { key: "nodia_teacher", link: "/nodia-teacher", translates: [{ key: "key", es: "Nodia Teacher", en: "Nodia Teacher" }] },
      { key: "businesses", link: "/business", translates: [{ key: "key", es: "Negocios", en: "Business" }] },
      { key: "business-reports", link: "/business/reports", translates: [{ key: "key", es: "Informes de negocios", en: "Business reports" }] },
    ];
    act(() => useGeneralSettingsStore.getState().setContext({ roles: [], actions: [], modules: [
      { module_group_key: "original-group", translates: [], modules },
    ] }));
    const onDrawerClose = vi.fn();
    const router = createMemoryRouter([{ path: "*", element: <Sidenav mobileOpen onDrawerClose={onDrawerClose} /> }],
      { initialEntries: ["/nodia-teacher/new"] });
    render(<RouterProvider router={router} />);
    const teacher = screen.getByRole("link", { name: "Nodia Teacher" });
    expect(teacher).toHaveAttribute("href", "/nodia-teacher");
    expect(teacher).not.toHaveAttribute("target");
    expect(teacher).toHaveAttribute("aria-current", "page");
    expect(teacher).toHaveClass("Mui-selected");
    expect(screen.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");

    await userEvent.click(teacher);
    expect(router.state.location.pathname).toBe("/nodia-teacher");
    expect(onDrawerClose).toHaveBeenCalledOnce();

    await act(() => router.navigate("/business/fixture-business/products"));
    expect(screen.getByRole("link", { name: "Negocios" })).toHaveAttribute("aria-current", "page");
    expect(teacher).not.toHaveAttribute("aria-current");

    await act(() => router.navigate("/business/reports/monthly"));
    expect(screen.getByRole("link", { name: "Informes de negocios" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Negocios" })).not.toHaveClass("Mui-selected");
    act(() => useGeneralSettingsStore.getState().setContext({ roles: [], actions: [], modules: [
      { module_group_key: "renamed-and-moved", translates: [], modules: [modules[2], modules[0], modules[1]] },
    ] }));
    expect(screen.getByRole("link", { name: "Informes de negocios" })).toHaveAttribute("aria-current", "page");
    await act(() => router.navigate("/businesses/fixture-business"));
    expect(screen.getByRole("link", { name: "Negocios" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");
  });

  it("shows NodiaAI only after the ordinary user's current context assigns its module", async () => {
    const router = createMemoryRouter([{ path: "*", element: <Sidenav mobileOpen onDrawerClose={vi.fn()} /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.queryByRole("link", { name: "NodiaAI" })).not.toBeInTheDocument();
    act(() => useGeneralSettingsStore.getState().setContext({ roles: ["admin"], actions: [], modules: [{
      module_group_key: "tools", translates: [], modules: [{ key: "nodia_ai", link: "/nodia-ai",
        translates: [{ key: "key", es: "NodiaAI", en: "NodiaAI" }] }],
    }] }));
    expect(await screen.findByRole("link", { name: "NodiaAI" })).toHaveAttribute("href", "/nodia-ai");
    act(() => useGeneralSettingsStore.getState().setContext({ roles: ["admin"], actions: [], modules: [] }));
    expect(screen.queryByRole("link", { name: "NodiaAI" })).not.toBeInTheDocument();
  });

  it.each([
    { language: "es", home: "Inicio", portfolio: "Portafolio", section: "Informes personalizados" },
    { language: "en", home: "Home", portfolio: "Portfolio", section: "Custom reports" },
  ])("identifies collapsed icons on hover and keeps keyboard navigation in $language", async ({ language, home, portfolio, section }) => {
    const user = userEvent.setup();
    matchDesktop();
    await act(async () => { await i18n.changeLanguage(language); });
    act(() => {
      useGeneralSettingsStore.getState().setContext({
        roles: [], actions: [], modules: [{
          module_group_key: "custom-group", translates: [], modules: [{
            key: "custom-reports", link: "/custom/reports",
            translates: [{ key: "key", es: "Informes personalizados", en: "Custom reports" }],
          }],
        }],
      });
    });
    const renderNavigation = (collapsed: boolean) => (
      <Sidenav mobileOpen onDrawerClose={vi.fn()} desktopCollapsed={collapsed} />
    );
    const router = createMemoryRouter([{ path: "*", element: renderNavigation(true) }]);
    const view = render(<RouterProvider router={router} />);
    const homeIcon = screen.getByRole("link", { name: home });
    const dbIcon = screen.getByRole("link", { name: "Nodia DB" });
    const portfolioIcon = screen.getByRole("link", { name: portfolio });
    const sectionIcon = screen.getByRole("link", { name: section });
    expect(sectionIcon).toHaveAttribute("href", "/custom/reports");

    await user.hover(sectionIcon);
    expect(await screen.findByRole("tooltip", { name: section })).toHaveTextContent(section);
    await user.unhover(sectionIcon);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());

    await user.hover(homeIcon);
    expect(await screen.findByRole("tooltip", { name: home })).toHaveTextContent(home);
    await user.unhover(homeIcon);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    await user.click(homeIcon);
    await user.unhover(homeIcon);
    await user.tab();
    expect(dbIcon).toHaveFocus();
    await user.hover(dbIcon);
    expect(await screen.findByRole("tooltip", { name: "Nodia DB" })).toBeVisible();
    await user.keyboard("{Escape}");
    await user.unhover(dbIcon);
    await user.tab();
    expect(portfolioIcon).toHaveFocus();
    await user.tab();
    expect(sectionIcon).toHaveFocus();
    // Native :focus-visible tooltip opening is verified in the browser QA.
    await user.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/custom/reports");
    view.unmount();

    const expandedRouter = createMemoryRouter([{ path: "*", element: renderNavigation(false) }]);
    render(<RouterProvider router={expandedRouter} />);
    expect(screen.getByText(section)).toBeVisible();
    await user.hover(screen.getByRole("link", { name: section }));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("previews sections without navigation and restores the route's authorized section after navigation", async () => {
    matchDesktop();
    const user = userEvent.setup();
    const tools = {
      module_group_key: "tools",
      translates: [{ key: "key", es: "Herramientas", en: "Tools" }],
      modules: [{ key: "nodia_cv", link: "/nodia-cv", translates: [
        { key: "key", es: "Nodia CV", en: "Nodia CV" },
      ] }],
    };
    const admin = {
      module_group_key: "settings",
      translates: [{ key: "key", es: "Administración", en: "Administration" }],
      modules: [{ key: "roles", link: "/roles", translates: [
        { key: "key", es: "Roles", en: "Roles" },
      ] }],
    };
    await act(async () => { await i18n.changeLanguage("es"); });
    act(() => useGeneralSettingsStore.getState().setContext({ roles: [], actions: [], modules: [tools, admin] }));
    const toggle = vi.fn();
    const router = createMemoryRouter([{ path: "*", element: <Sidenav mobileOpen={false} onDrawerClose={toggle} /> }],
      { initialEntries: ["/roles/detail"] });
    render(<RouterProvider router={router} />);

    const toolsButton = screen.getByRole("button", { name: "Herramientas" });
    const adminButton = screen.getByRole("button", { name: "Administración" });
    expect(adminButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("region", { name: "Administración" })).toHaveAttribute("id", adminButton.getAttribute("aria-controls"));
    expect(screen.getByRole("link", { name: "Roles" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Nodia CV" })).not.toBeInTheDocument();

    toolsButton.focus();
    await user.keyboard("{Enter}");
    expect(toolsButton).toHaveFocus();
    expect(router.state.location.pathname).toBe("/roles/detail");
    expect(toolsButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("link", { name: "Roles" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Nodia CV" }));
    expect(router.state.location.pathname).toBe("/nodia-cv");
    expect(toggle).not.toHaveBeenCalled();

    await act(() => router.navigate(-1));
    expect(adminButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "Roles" })).toHaveAttribute("aria-current", "page");
    act(() => useGeneralSettingsStore.getState().setContext({ roles: [], actions: [], modules: [tools] }));
    expect(screen.queryByRole("button", { name: "Administración" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Roles" })).not.toBeInTheDocument();
    expect(toolsButton).toHaveAttribute("aria-pressed", "true");
  });

  it("hides administrative links for a visitor even if stale assignments remain in memory", () => {
    useAuthStore.getState().logout();
    useGeneralSettingsStore.getState().setContext({ roles: [], actions: [], modules: [{
      module_group_key: "settings", translates: [], modules: [{ key: "users", translates: [] }],
    }] });
    const router = createMemoryRouter([{ path: "/", element: <Sidenav mobileOpen onDrawerClose={vi.fn()} /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();
    expect(screen.queryByText("users")).not.toBeInTheDocument();
    expect(screen.queryByText("Ajustes Generales")).not.toBeInTheDocument();
  });

  it("should render Inicio by default when store is empty without dummy modules", () => {
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <Sidenav
              mobileOpen={true}
              onDrawerClose={vi.fn()}
              desktopCollapsed={false}
            />
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    // The brand is visible and leaves the page heading to the route content.
    expect(screen.getByText("Nodia", { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nodia", level: 1 })).not.toBeInTheDocument();

    // Inicio is ALWAYS present by default
    expect(screen.getByText("Inicio")).toBeInTheDocument();

    // No hardcoded module groups when store is empty
    expect(screen.queryByText("Ajustes Generales")).not.toBeInTheDocument();
    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();
  });

  it("should render dynamic module groups and toggle collapsible submodules when populated in store", async () => {
    const user = userEvent.setup();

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
                key: "usuarios",
                link: "/users",
                translates: [
                  { key: "key", es: "Usuarios", en: "Users" },
                ],
              },
              {
                key: "roles",
                link: "/roles",
                translates: [
                  { key: "key", es: "Roles", en: "Roles" },
                ],
              },
            ],
          },
        ],
      });
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <Sidenav
              mobileOpen={true}
              onDrawerClose={vi.fn()}
              desktopCollapsed={false}
            />
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    // Inicio is ALWAYS present by default
    expect(screen.getByText("Inicio")).toBeInTheDocument();

    for (const list of screen.getAllByRole("list")) {
      expect([...list.children].every((child) => child.tagName === "LI")).toBe(true);
    }

    // Check for module group header
    const moduleHeader = screen.getByText("Ajustes Generales");
    expect(moduleHeader).toBeInTheDocument();

    // Submodules initially visible
    expect(screen.getByText("Usuarios")).toBeInTheDocument();
    expect(screen.getByText("Roles")).toBeInTheDocument();

    // Click module header to collapse
    await user.click(moduleHeader);

    // After collapsing, submodules are unmounted from DOM (unmountOnExit)
    expect(screen.queryByText("Usuarios")).not.toBeInTheDocument();

    // Click module header again to expand
    await user.click(moduleHeader);
    expect(screen.getByText("Usuarios")).toBeInTheDocument();
  });

  it("should render dynamic module groups and submodules with custom paths", async () => {
    act(() => {
      useGeneralSettingsStore.getState().setContext({
        roles: ["admin"],
        actions: [],
        modules: [
          {
            module_group_key: "custom-group",
            translates: [
              { key: "key", es: "Grupo Personalizado", en: "Custom Group" },
            ],
            modules: [
              {
                key: "custom-module",
                link: "/custom/path",
                translates: [
                  { key: "key", es: "Módulo Custom", en: "Custom Module" },
                ],
              },
            ],
          },
        ],
      });
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <Sidenav
              mobileOpen={true}
              onDrawerClose={vi.fn()}
              desktopCollapsed={false}
            />
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(screen.getByText("Grupo Personalizado")).toBeInTheDocument();
    expect(screen.getByText("Módulo Custom")).toBeInTheDocument();
  });

  it("preserves server group and module order instead of prioritizing names", () => {
    act(() => {
      useGeneralSettingsStore.getState().setContext({
        roles: ["admin"],
        actions: [],
        modules: [
          {
            module_group_key: "general_settings",
            translates: [
              { key: "key", es: "Ajustes Generales", en: "General Settings" },
            ],
            modules: [
              { key: "roles", link: "/roles", translates: [{ key: "key", es: "Roles primero", en: "Roles first" }] },
              {
                key: "users",
                link: "/users",
                translates: [{ key: "key", es: "Usuarios", en: "Users" }],
              },
            ],
          },
          {
            module_group_key: "business",
            translates: [
              { key: "key", es: "Negocios", en: "Business" },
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

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <Sidenav
              mobileOpen={true}
              onDrawerClose={vi.fn()}
              desktopCollapsed={false}
            />
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    const businessHeader = screen.getByText("Negocios");
    const settingsHeader = screen.getByText("Ajustes Generales");

    expect(businessHeader).toBeInTheDocument();
    expect(settingsHeader).toBeInTheDocument();

    // The server supplied Settings first; names must not override that order.
    expect(
      Boolean(
        settingsHeader.compareDocumentPosition(businessHeader) &
          Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);
    expect(screen.getByText("Roles primero").compareDocumentPosition(screen.getByText("Usuarios"))
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("renders clickable submodules with a padding-left of 24px", () => {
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
                key: "usuarios",
                link: "/users",
                translates: [{ key: "key", es: "Usuarios", en: "Users" }],
              },
            ],
          },
        ],
      });
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <Sidenav
              mobileOpen={true}
              onDrawerClose={vi.fn()}
              desktopCollapsed={false}
            />
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    const users = screen.getByRole("link", { name: "Usuarios" });
    expect(users).toHaveAttribute("href", "/users");
    expect(users).toHaveStyle({ paddingLeft: "24px" });
  });

  it("calls onDrawerToggle when a navigation item is clicked on mobile", async () => {
    const user = userEvent.setup();
    const handleDrawerToggle = vi.fn();

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <Sidenav
              mobileOpen={true}
              onDrawerClose={handleDrawerToggle}
              desktopCollapsed={false}
            />
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    const homeItem = screen.getByText("Inicio");
    await user.click(homeItem);

    expect(handleDrawerToggle).toHaveBeenCalledTimes(1);
  });
});

