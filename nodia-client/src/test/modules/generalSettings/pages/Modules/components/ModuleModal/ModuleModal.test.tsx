import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ModuleModal from "../../../../../../../modules/generalSettings/pages/Modules/components/ModuleModal";

let mockModulesData: Array<Record<string, unknown>> = [];
let mockRoutesError = false;
let mockRoutesLoading = false;
const mockRefetchRoutes = vi.fn();

vi.mock(
  "../../../../../../../modules/generalSettings/pages/Modules/infrastructure/useServices",
  () => ({
    useModuleGroups: () => ({
      data: {
        data: [
          {
            id: "grp-admin",
            key: "administration",
            translates: [
              { key: "key", es: "Administración", en: "Administration" },
            ],
          },
          {
            id: "grp-reports",
            key: "reports_group",
            translates: [{ key: "key", es: "Reportes", en: "Reports" }],
          },
        ],
      },
      isLoading: false,
    }),
    useModules: () => ({
      data: mockRoutesError || mockRoutesLoading ? undefined : { data: mockModulesData },
      isLoading: mockRoutesLoading,
      isError: mockRoutesError,
      refetch: mockRefetchRoutes,
    }),
  })
);

describe("ModuleModal", () => {
  beforeEach(() => {
    mockModulesData = [];
    mockRoutesError = false;
    mockRoutesLoading = false;
    mockRefetchRoutes.mockReset();
  });

  it("renders create modal with empty fields, active switch enabled, and disabled submit button", () => {
    render(
      <ModuleModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText("Nuevo Módulo")).toBeInTheDocument();
    expect(screen.getByText("Activo")).toBeInTheDocument();
    expect(screen.getByText("Identificador")).toBeInTheDocument();
    expect(screen.getByText("Ruta")).toBeInTheDocument();
    expect(screen.getByText("Grupo")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Descripción (Español)" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Descripción (English)" })).toHaveValue("");

    const submitBtn = screen.getByRole("button", { name: "Crear Módulo" });
    expect(submitBtn).toBeDisabled();
  });

  it("enables submit button when key, link, and group are selected, and submits properly", async () => {
    const handleSubmit = vi.fn();
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ModuleModal
        open={true}
        onClose={handleClose}
        onSubmit={handleSubmit}
      />
    );

    const submitBtn = screen.getByRole("button", { name: "Crear Módulo" });
    expect(submitBtn).toBeDisabled();

    const keyInput = screen.getByPlaceholderText(/users, roles, settings/i);
    await user.type(keyInput, "analytics");

    // Still disabled without group and link
    expect(submitBtn).toBeDisabled();

    // Select group via SelectSingleInput
    const groupSelectTrigger = screen.getByRole("button", { name: "Grupo" });
    await user.click(groupSelectTrigger);

    await waitFor(() => {
      expect(
        screen.getByText("Reportes (reports_group)")
      ).toBeInTheDocument();
    });

    const reportOption = screen.getByText("Reportes (reports_group)");
    await user.click(reportOption);

    // Still disabled without link
    expect(submitBtn).toBeDisabled();

    // Select link via SelectSingleInput
    const linkSelectTrigger = screen.getByRole("button", { name: "Ruta" });
    await user.click(linkSelectTrigger);

    await waitFor(() => {
      expect(screen.getByText(/Usuarios \(\/users\)/i)).toBeInTheDocument();
    });

    const routeOption = screen.getByText(/Usuarios \(\/users\)/i);
    await user.click(routeOption);
    await user.type(screen.getByRole("textbox", { name: "Descripción (Español)" }), "Revisa tus reportes");
    await user.type(screen.getByRole("textbox", { name: "Descripción (English)" }), "Review your reports");

    // Enabled now
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    expect(handleSubmit).toHaveBeenCalledWith({
      key: "analytics",
      module_group_id: "grp-reports",
      link: "/users",
      icon: null,
      isActive: true,
      nameTranslations: { es: "", en: "" },
      translates: [
        {
          key: "key",
          es: "analytics",
          en: "analytics",
        },
        { key: "description", es: "Revisa tus reportes", en: "Review your reports" },
      ],
    });
    expect(handleClose).not.toHaveBeenCalled();
  });

  it("loads saved descriptions in edit and sends empty translations when both are cleared", async () => {
    const handleSubmit = vi.fn();
    const user = userEvent.setup();
    render(
      <ModuleModal
        open
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        initialData={{
          id: "mod-users",
          key: "users",
          link: "/users",
          module_group_id: "grp-admin",
          isActive: true,
          nameTranslations: { es: "Usuarios", en: "Users" },
          descriptionTranslations: { es: "Gestiona las cuentas", en: "Manage accounts" },
        }}
      />,
    );

    const spanish = screen.getByRole("textbox", { name: "Descripción (Español)" });
    const english = screen.getByRole("textbox", { name: "Descripción (English)" });
    expect(spanish).toHaveValue("Gestiona las cuentas");
    expect(english).toHaveValue("Manage accounts");
    await user.clear(spanish);
    await user.clear(english);
    await user.click(screen.getByRole("button", { name: /actualizar módulo/i }));

    expect(handleSubmit).toHaveBeenCalledWith(expect.objectContaining({
      id: "mod-users",
      translates: [
        { key: "key", es: "Usuarios", en: "Users" },
        { key: "description", es: "", en: "" },
      ],
    }));
  });

  it("does not offer a second identity for an occupied route, including stale aliases", async () => {
    mockModulesData = [
      { id: "mod-1", link: "/settings/users" },
      { id: "mod-2", link: "/general-settings/roles" },
    ];

    const user = userEvent.setup();

    render(
      <ModuleModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const linkSelectTrigger = screen.getByRole("button", { name: "Ruta" });
    await user.click(linkSelectTrigger);

    await waitFor(() => {
      expect(screen.getByText(/Acciones \(\/actions\)/i)).toBeInTheDocument();
    });

    // Occupied routes should NOT be in the document
    expect(screen.queryByText(/Inicio \(\/\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Usuarios \(\/users\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Roles \(\/roles\)/i)).not.toBeInTheDocument();
    // Free route should be available
    expect(screen.getByText(/Acciones \(\/actions\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Proveedores de IA \(\/ai-providers\)/i)).toBeInTheDocument();
  });

  it("calls onClose when cancel button is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    render(
      <ModuleModal
        open={true}
        onClose={handleClose}
        onSubmit={vi.fn()}
      />
    );

    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    await user.click(cancelBtn);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("renders edit modal with pre-populated data and allows updating", async () => {
    mockModulesData = [
      { id: "mod-123", link: "/users" },
      { id: "mod-456", link: "/roles" },
    ];

    const handleSubmit = vi.fn();
    const user = userEvent.setup();

    render(
      <ModuleModal
        open={true}
        onClose={vi.fn()}
        onSubmit={handleSubmit}
        initialData={{
          id: "mod-123",
          key: "users",
          link: "/settings/users",
          module_group_id: "grp-admin",
          nameTranslations: {
            es: "Usuarios",
            en: "Users",
          },
          isActive: false,
        }}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Actualizar Módulo" })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("users")).toBeInTheDocument();
    expect(screen.getByText(/Usuarios \(\/users\)/i)).toBeInTheDocument();
    expect(
      screen.getByText("Administración (administration)")
    ).toBeInTheDocument();

    const updateBtn = screen.getByRole("button", { name: "Actualizar Módulo" });
    expect(updateBtn).toBeEnabled();

    await user.click(updateBtn);

    expect(handleSubmit).toHaveBeenCalledWith({
      id: "mod-123",
      key: "users",
      link: "/users",
      module_group_id: "grp-admin",
      icon: null,
      nameTranslations: {
        es: "Usuarios",
        en: "Users",
      },
      isActive: false,
      translates: [
        {
          key: "key",
          es: "Usuarios",
          en: "Users",
        },
      ],
    });
  });

  it("disables Cancel and Submit buttons when isSubmitting is true", () => {
    render(
      <ModuleModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={true}
        initialData={{
          id: "mod-123",
          key: "users",
          link: "/users",
          module_group_id: "grp-admin",
          nameTranslations: { es: "", en: "" },
          isActive: true,
        }}
      />
    );

    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    const submitBtn = screen.getByRole("button", {
      name: "Actualizar Módulo",
    });

    expect(cancelBtn).toBeDisabled();
    expect(submitBtn).toBeDisabled();
  });

  it("blocks route selection until the failed catalogue recovers and returns keyboard focus", async () => {
    const user = userEvent.setup();
    const renderEditor = () => <ModuleModal open onClose={vi.fn()} onSubmit={vi.fn()} />;
    mockRoutesLoading = true;
    const view = render(renderEditor());
    const route = screen.getByRole("button", { name: "Ruta" });
    expect(route).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByRole("status").some(node => node.textContent === "Cargando rutas disponibles")).toBe(true);

    mockRoutesLoading = false;
    mockRoutesError = true;
    view.rerender(renderEditor());
    const retry = screen.getByRole("button", { name: "Reintentar catálogo de rutas" });
    expect(route).toHaveAttribute("aria-disabled", "true");
    mockRefetchRoutes.mockImplementation(async () => {
      mockModulesData = [{ id: "existing", link: "/settings/roles" }];
      mockRoutesError = false;
      view.rerender(renderEditor());
    });
    await user.click(retry);

    await waitFor(() => expect(route).toHaveFocus());
    await user.keyboard("{Enter}");
    expect(screen.getByRole("option", { name: /Usuarios \(\/users\)/i })).toBeVisible();
    expect(screen.queryByRole("option", { name: /Roles \(\/roles\)/i })).not.toBeInTheDocument();
  });

  it("preserves the exact stored key and current historic route on edit", async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(
      <ModuleModal open onClose={vi.fn()} onSubmit={submit} initialData={{
        id: "9007199254740993", key: "Historic_Module", link: "/previous-module?view=qa",
        isActive: true, module_group_id: "grp-admin", nameTranslations: {},
      }} />,
    );

    expect(screen.getByDisplayValue("Historic_Module")).toHaveAttribute("readonly");
    expect(screen.getByText("/previous-module?view=qa (Actual)")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Actualizar Módulo" }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({
      id: "9007199254740993", key: "Historic_Module", link: "/previous-module?view=qa",
    }));
  });

  it("keeps the route draft if revalidation finds the route occupied and blocks the write", async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    const renderEditor = () => <ModuleModal open onClose={vi.fn()} onSubmit={submit} initialData={{
      id: "9007199254740993", key: "own_key", link: "/nodia-teacher",
      isActive: true, module_group_id: "grp-admin", nameTranslations: {},
    }} />;
    const view = render(renderEditor());
    await user.click(screen.getByRole("button", { name: "Ruta" }));
    await user.click(screen.getByRole("option", { name: /Roles \(\/roles\)/i }));
    const save = screen.getByRole("button", { name: "Actualizar Módulo" });
    expect(save).toBeEnabled();

    mockModulesData = [{ id: "other", link: "/settings/roles?tab=old#record" }];
    view.rerender(renderEditor());
    expect(screen.getByText("Esta ruta ahora pertenece a otro módulo. Selecciona otra ruta.")).toBeVisible();
    expect(screen.getByText("Roles (/roles)")).toBeVisible();
    expect(save).toBeDisabled();
    expect(submit).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Ruta" }));
    expect(screen.queryByRole("option", { name: /Roles \(\/roles\)/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /Nodia Teacher/ }));
    expect(save).toBeEnabled();
  });
});
