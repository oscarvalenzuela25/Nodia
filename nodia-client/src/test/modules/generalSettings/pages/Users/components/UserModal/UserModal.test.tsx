import useAuthStore from "../../../../../../../store/authStore";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import type {
  PaginatedResponse,
  Role,
} from "../../../../../../../modules/generalSettings/pages/Roles/types";
import UserModal from "../../../../../../../modules/generalSettings/pages/Users/components/UserModal";
import * as rolesServices from "../../../../../../../modules/generalSettings/pages/Roles/infrastructure/services";
import * as modulesServices from "../../../../../../../modules/generalSettings/pages/Modules/infrastructure/services";

vi.mock(
  "../../../../../../../modules/generalSettings/pages/Roles/infrastructure/services",
  () => ({
    getRoles: vi.fn(),
  })
);

vi.mock(
  "../../../../../../../modules/generalSettings/pages/Modules/infrastructure/services",
  () => ({
    getModules: vi.fn(),
  })
);

const mockRolesResponse: PaginatedResponse<Role> = {
  data: [
    {
      id: "r1",
      key: "Admin",
      is_active: true,
      translates: [{ key: "key", es: "Super Administrador", en: "Admin" }],
    },
    {
      id: "r2",
      key: "User",
      is_active: true,
      translates: [{ key: "key", es: "Usuario Estándar", en: "User" }],
    },
  ],
  meta: { page: 1, limit: 10, total_items: 2, total_pages: 1 },
};

const mockModulesResponse = {
  data: [
    {
      id: "mod-1",
      key: "users",
      group_by: "system",
      is_active: true,
      translates: [{ key: "key", es: "Usuarios", en: "Users" }],
    },
    {
      id: "mod-2",
      key: "roles",
      group_by: "system",
      is_active: true,
      translates: [{ key: "key", es: "Roles de Sistema", en: "Roles" }],
    },
  ],
  meta: { page: 1, limit: 10, total_items: 2, total_pages: 1 },
};

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

const testClients = new Set<QueryClient>();

const renderWithClient = (ui: ReactElement) => {
  const queryClient = createTestQueryClient();
  testClients.add(queryClient);
  return render(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

describe("UserModal", () => {
  beforeEach(() => {
    useAuthStore.getState().login({ token: "test-jwt", expiresAt: Date.now() + 900_000, user: { id: "42", name: "Test user" } });
    vi.clearAllMocks();
    vi.mocked(rolesServices.getRoles).mockResolvedValue(mockRolesResponse);
    vi.mocked(modulesServices.getModules).mockResolvedValue(mockModulesResponse);
  });

  afterEach(async () => {
    cleanup();
    await Promise.all([...testClients].map((client) => client.cancelQueries()));
    testClients.forEach((client) => client.clear());
    testClients.clear();
  });

  it("renders create modal with empty fields and default active switch", () => {
    renderWithClient(
      <UserModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText("Nuevo Usuario")).toBeInTheDocument();
    expect(screen.getByText("Activo")).toBeInTheDocument();
    expect(screen.getByText("Nombre")).toBeInTheDocument();
    expect(screen.getByText("Correo Electrónico")).toBeInTheDocument();
    expect(screen.getByText("Roles")).toBeInTheDocument();
    expect(screen.getByText("Módulos")).toBeInTheDocument();
    expect(screen.getByText("URL de imagen")).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: "Crear Usuario" });
    expect(submitBtn).toBeDisabled();
  });

  it("enables submit button when email is provided and submits form", async () => {
    const handleSubmit = vi.fn();
    const handleClose = vi.fn();
    const user = userEvent.setup();

    renderWithClient(
      <UserModal
        open={true}
        onClose={handleClose}
        onSubmit={handleSubmit}
      />
    );

    const emailInput = screen.getByPlaceholderText("correo@ejemplo.com");
    await user.type(emailInput, "nuevo@ejemplo.com");

    const nameInput = screen.getByPlaceholderText("Ingresa el nombre");
    await user.type(nameInput, "Carlos Lopez");

    const submitBtn = screen.getByRole("button", { name: "Crear Usuario" });
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    expect(handleSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "nuevo@ejemplo.com",
        name: "Carlos Lopez",
        isActive: true,
      })
    );
    expect(handleClose).not.toHaveBeenCalled();
  });

  it("calls onClose when cancel button is clicked", async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();

    renderWithClient(
      <UserModal
        open={true}
        onClose={handleClose}
        onSubmit={vi.fn()}
      />
    );

    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    await user.click(cancelBtn);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("renders update modal when initialData is provided", async () => {
    const handleSubmit = vi.fn();
    const handleClose = vi.fn();
    const user = userEvent.setup();

    renderWithClient(
      <UserModal
        open={true}
        onClose={handleClose}
        onSubmit={handleSubmit}
        initialData={{
          id: "123",
          name: "Existing User",
          email: "existing@example.com",
          roles: ["Admin"],
          modules: ["mod-1"],
          isActive: false,
          imageUrl: "https://example.com/pic.jpg",
        }}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Actualizar Usuario" })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Existing User")).toBeInTheDocument();
    expect(screen.getByDisplayValue("existing@example.com")).toBeInTheDocument();

    const updateBtn = screen.getByRole("button", { name: "Actualizar Usuario" });
    expect(updateBtn).toBeEnabled();

    await user.click(updateBtn);

    expect(handleSubmit).toHaveBeenCalledWith({
      id: "123",
      name: "Existing User",
      email: "existing@example.com",
      roles: ["Admin"],
      modules: ["mod-1"],
      isActive: false,
      imageUrl: "https://example.com/pic.jpg",
    });
  });

  it("fetches roles and modules with all=true and includes=false when modal is opened", async () => {
    renderWithClient(
      <UserModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(rolesServices.getRoles).toHaveBeenCalledWith({
        all: true,
        includes: false,
      });
      expect(modulesServices.getModules).toHaveBeenCalledWith({
        all: true,
        includes: false,
      });
    });
  });

  it("renders role and module options formatted as Translate (key)", async () => {
    const user = userEvent.setup();

    renderWithClient(
      <UserModal
        open={true}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const rolesSelect = screen.getByRole("button", { name: "Roles" });
    await waitFor(() => expect(rolesSelect).toBeEnabled());
    await user.click(rolesSelect);

    await waitFor(() => {
      expect(
        screen.getByText("Super Administrador (Admin)")
      ).toBeInTheDocument();
      expect(
        screen.getByText("Usuario Estándar (User)")
      ).toBeInTheDocument();
    });

    await user.keyboard("{Escape}");

    const modulesSelect = screen.getByRole("button", { name: "Módulos" });
    await waitFor(() => expect(modulesSelect).toBeEnabled());
    await user.click(modulesSelect);

    await waitFor(() => {
      expect(screen.getByText("Usuarios (users)")).toBeInTheDocument();
      expect(screen.getByText("Roles de Sistema (roles)")).toBeInTheDocument();
    });
  });

  it("associates the email error after interaction and submits the corrected value", async () => {
    const submit = vi.fn();
    const user = userEvent.setup();
    renderWithClient(<UserModal open onClose={vi.fn()} onSubmit={submit} />);

    const email = screen.getByRole("textbox", { name: "Correo Electrónico" });
    expect(email).toHaveAttribute("aria-required", "true");
    expect(email).not.toHaveAccessibleDescription("Ingresa un correo electrónico válido.");
    await user.type(email, "sin-dominio@example");
    await user.tab();
    await waitFor(() => expect(email).toHaveAccessibleDescription("Ingresa un correo electrónico válido."));
    expect(email).toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByRole("button", { name: "Crear Usuario" }));
    expect(submit).not.toHaveBeenCalled();
    await waitFor(() => expect(email).toHaveFocus());

    await user.clear(email);
    await user.type(email, "valido@example.test");
    await user.click(screen.getByRole("button", { name: "Crear Usuario" }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ email: "valido@example.test" })));
    expect(email).not.toHaveAccessibleDescription("Ingresa un correo electrónico válido.");
  });

  it("allows retrying a failed catalog without losing assigned roles or loading the other catalog again", async () => {
    const submit = vi.fn();
    const user = userEvent.setup();
    vi.mocked(rolesServices.getRoles).mockRejectedValueOnce(new Error("Roles unavailable"));
    renderWithClient(
      <UserModal
        open
        onClose={vi.fn()}
        onSubmit={submit}
        initialData={{ id: "123", email: "user@example.test", roles: ["legacy"], modules: ["mod-1"], isActive: true }}
        assignmentLabels={{ roles: [{ id: "legacy", key: "legacy", translates: [{ key: "key", es: "Rol anterior" }] }], modules: [] }}
      />,
    );
    const modules = screen.getByRole("button", { name: "Módulos" });
    const retry = await screen.findByRole("button", { name: "Reintentar carga de roles" });
    expect(screen.getByRole("button", { name: "Roles" })).toBeDisabled();
    expect(screen.getByText("Rol anterior (legacy)")).toBeInTheDocument();
    await waitFor(() => expect(modules).toBeEnabled());

    await user.click(retry);
    const roles = screen.getByRole("button", { name: "Roles" });
    await waitFor(() => expect(roles).toBeEnabled());
    expect(roles).toHaveFocus();
    await user.click(roles);
    expect(await screen.findByText("Super Administrador (Admin)")).toBeVisible();
    expect(screen.queryByText("Manager", { exact: true })).not.toBeInTheDocument();
    expect(modulesServices.getModules).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Actualizar Usuario" }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ roles: ["legacy"], modules: ["mod-1"] })));
  });

  it("locks header, Escape and duplicate submission until the save settles and keeps the draft", async () => {
    const close = vi.fn();
    let finishSave: () => void = () => undefined;
    const pendingSave = new Promise<void>((resolve) => { finishSave = resolve; });
    const submit = vi.fn(() => pendingSave);
    const user = userEvent.setup();
    renderWithClient(<UserModal open onClose={close} onSubmit={submit} />);
    const email = screen.getByRole("textbox", { name: "Correo Electrónico" });
    await user.type(email, "valido@example.test");
    const save = screen.getByRole("button", { name: "Crear Usuario" });

    try {
      await user.click(save);
      await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
      const closeButton = screen.getByRole("button", { name: "Cerrar" });
      expect(closeButton).toBeDisabled();
      expect(save).toBeDisabled();
      await user.keyboard("{Escape}");
      fireEvent.submit(email.closest("form")!);
      expect(close).not.toHaveBeenCalled();
      expect(submit).toHaveBeenCalledTimes(1);
    } finally {
      finishSave();
    }
    await waitFor(() => expect(save).toBeEnabled());
    expect(email).toHaveValue("valido@example.test");
    screen.getByRole("button", { name: "Cerrar" }).focus();
    await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledTimes(1);
  });
});
