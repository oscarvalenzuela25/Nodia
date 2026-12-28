import useAuthStore from "../../../../../store/authStore";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import Users from "../../../../../modules/generalSettings/pages/Users/Users";
import * as services from "../../../../../modules/generalSettings/pages/Users/infrastructure/services";
import * as rolesServices from "../../../../../modules/generalSettings/pages/Roles/infrastructure/services";
import * as modulesServices from "../../../../../modules/generalSettings/pages/Modules/infrastructure/services";
import type {
  PaginatedResponse,
  User,
} from "../../../../../modules/generalSettings/pages/Users/types";
import type { Role } from "../../../../../modules/generalSettings/pages/Roles/types";

vi.mock(
  "../../../../../modules/generalSettings/pages/Users/infrastructure/services",
  () => ({
    getUsers: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
  }),
);

vi.mock(
  "../../../../../modules/generalSettings/pages/Roles/infrastructure/services",
  () => ({
    getRoles: vi.fn(),
  }),
);

vi.mock(
  "../../../../../modules/generalSettings/pages/Modules/infrastructure/services",
  () => ({
    getModules: vi.fn(),
  }),
);

const mockUsers: User[] = [
  {
    id: "123e4567-e89b-12d3-a456-426614174000",
    name: "Juan Perez",
    email: "juan@example.com",
    image_url: null,
    is_active: true,
    created_at: "2026-08-01T10:00:00.000Z",
    updated_at: "2026-08-01T10:00:00.000Z",
    roles: [
      {
        id: "r1",
        key: "admin",
        is_active: true,
      },
    ],
    modules: [
      {
        id: "m1",
        key: "settings",
        is_active: true,
        translates: [{ key: "key", es: "Ajustes", en: "Settings" }],
      },
    ],
  },
  {
    id: "123e4567-e89b-12d3-a456-426614174002",
    name: "Maria Lopez",
    email: "maria@example.com",
    image_url: null,
    is_active: false,
    created_at: "2026-08-01T10:00:00.000Z",
    updated_at: "2026-08-01T10:00:00.000Z",
    roles: [
      {
        id: "r2",
        key: "manager",
        is_active: true,
      },
    ],
    modules: [],
  },
];

const mockPaginatedResponse: PaginatedResponse<User> = {
  data: mockUsers,
  meta: {
    page: 1,
    limit: 10,
    total_items: 2,
    total_pages: 1,
  },
};

const mockRolesResponse: PaginatedResponse<Role> = {
  data: [
    {
      id: "r1",
      key: "admin",
      is_active: true,
      translates: [{ key: "key", es: "Super Administrador", en: "Admin" }],
    },
    {
      id: "r2",
      key: "manager",
      is_active: true,
      translates: [{ key: "key", es: "Gerente", en: "Manager" }],
    },
  ],
  meta: {
    page: 1,
    limit: 10,
    total_items: 2,
    total_pages: 1,
  },
};

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
        gcTime: 0,
      },
    },
  });

let testQueryClient: QueryClient | undefined;
const renderWithClient = (ui: ReactElement) => {
  const queryClient = createTestQueryClient();
  testQueryClient = queryClient;
  return {
    ...render(
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
    ),
    queryClient,
  };
};

describe("Users Page", () => {
  afterEach(async () => {
    cleanup();
    await testQueryClient?.cancelQueries();
    testQueryClient?.clear();
    testQueryClient = undefined;
    vi.restoreAllMocks();
  });
  beforeEach(() => {
    useAuthStore
      .getState()
      .login({
        token: "test-jwt",
        expiresAt: Date.now() + 900_000,
        user: { id: "42", name: "Test user" },
      });
    vi.clearAllMocks();
    vi.mocked(rolesServices.getRoles).mockResolvedValue(mockRolesResponse);
    vi.mocked(modulesServices.getModules).mockResolvedValue({
      data: [{ id: "m1", key: "auth", is_active: true }],
      meta: { page: 1, limit: 10, total_items: 1, total_pages: 1 },
    });
  });

  it.each([["Inactivo", false], ["Todos", undefined]])("filters %s explicitly and restores active after clear", async (label, active) => {
    const user = userEvent.setup();
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    renderWithClient(<Users />);
    await screen.findByText("Juan Perez");
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    await user.click(screen.getByRole("button", { name: "Estado de actividad" }));
    await user.click(screen.getByRole("option", { name: label }));
    await user.click(screen.getByRole("button", { name: "Filtrar" }));
    await waitFor(() => expect(services.getUsers).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, q: active === undefined ? undefined : expect.objectContaining({ is_active_eq: active }) }),
    ));
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    expect(screen.getByRole("button", { name: "Estado de actividad" })).toHaveTextContent(label);
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    await user.click(await screen.findByRole("button", { name: "Abrir filtros" }));
    expect(screen.getByRole("button", { name: "Estado de actividad" })).toHaveTextContent("Activo");
  });

  it("renders users table with expected columns and data from getUsers (Endpoint 1)", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);

    renderWithClient(<Users />);

    expect(screen.getByText("Usuarios")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Id")).toBeInTheDocument();
      expect(screen.getByText("Nombre")).toBeInTheDocument();
      expect(screen.getByText("Correo Electrónico")).toBeInTheDocument();
      expect(screen.getByText("Roles")).toBeInTheDocument();
      expect(screen.getByText("Módulos")).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Activo" })).toBeInTheDocument();
      expect(screen.getByText("Acciones")).toBeInTheDocument();

      // Verify "Permitido" column is removed
      expect(screen.queryByText("Permitido")).not.toBeInTheDocument();

      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
      expect(screen.getByText("juan@example.com")).toBeInTheDocument();
      expect(screen.getByText("Maria Lopez")).toBeInTheDocument();
      expect(screen.getByText("maria@example.com")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ver 1 módulo de Juan Perez" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Ver 1 rol de Juan Perez" })).toBeVisible();
      expect(screen.getByText("Inactivo", { exact: true })).toBeVisible();
    });

    expect(services.getUsers).toHaveBeenCalledWith({
      page: 1,
      size: 10,
      q: { is_active_eq: true },
    });
    expect(services.getUsers).toHaveBeenCalledWith({
      all: true,
      includes: false,
    });
    expect(rolesServices.getRoles).toHaveBeenCalledWith({
      all: true,
      includes: false,
    });
    expect(modulesServices.getModules).toHaveBeenCalledWith({
      all: true,
      includes: false,
    });
  });

  it("keeps table assignments compact and shows every role with its key on demand", async () => {
    const roles = Array.from({ length: 8 }, (_, index) => ({
      id: `r-${index}`,
      key: `rol-${index}`,
      is_active: true,
      translates: [{ key: "key", es: `Rol asignado ${index}`, en: `Assigned role ${index}` }],
    }));
    vi.mocked(services.getUsers).mockResolvedValue({
      ...mockPaginatedResponse,
      data: [{ ...mockUsers[0], roles }],
    });
    const user = userEvent.setup();
    renderWithClient(<Users />);
    const button = await screen.findByRole("button", { name: "Ver 8 roles de Juan Perez" });
    expect(screen.queryByText("Rol asignado 0 (rol-0)")).not.toBeInTheDocument();
    button.focus();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Roles asignados" });
    expect(dialog).toHaveAccessibleDescription("Juan Perez");
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(8);
    expect(within(dialog).getByText("Rol asignado 7 (rol-7)")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });

  it("filters users using InputSearch by name", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    const user = userEvent.setup();

    renderWithClient(<Users />);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText("Buscar por nombre...");
    await user.type(searchInput, "Maria");

    await waitFor(() => {
      expect(services.getUsers).toHaveBeenCalledWith(
        expect.objectContaining({
          q: expect.objectContaining({ name_cont: "Maria" }),
        }),
      );
    });
  });

  it("renders empty state when no users are returned", async () => {
    vi.mocked(services.getUsers).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total_items: 0, total_pages: 0 },
    });

    renderWithClient(<Users />);

    await waitFor(() => {
      expect(
        screen.getByText("No hay usuarios disponibles"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Crear primer usuario" }),
      ).toBeInTheDocument();
    });
  });

  it("renders error state when query fails and allows retry", async () => {
    vi.mocked(services.getUsers).mockImplementation(async (params) => {
      if (params?.page) {
        throw new Error("Network Error");
      }
      return mockPaginatedResponse;
    });

    renderWithClient(<Users />);

    await waitFor(() => {
      expect(
        screen.getByText("Error al cargar los usuarios"),
      ).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo obtener el listado de usuarios desde el servidor.");
    });

    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    const user = userEvent.setup();
    const retryBtn = screen.getByRole("button", { name: /Reintentar/i });
    await user.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });
  });

  it("opens create user modal and creates a user via useCreateUser (Endpoint 2)", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    const createdUser: User = {
      id: "999",
      name: "Carlos Santana",
      email: "carlos@example.com",
      image_url: null,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      roles: [],
    };
    vi.mocked(services.createUser).mockResolvedValue(createdUser);

    const user = userEvent.setup();
    renderWithClient(<Users />);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });

    const newUserButton = screen.getByRole("button", {
      name: /Nuevo usuario/i,
    });
    await user.click(newUserButton);

    expect(screen.getByText("Nuevo Usuario")).toBeInTheDocument();

    const emailInput = screen.getByPlaceholderText("correo@ejemplo.com");
    await user.type(emailInput, "carlos@example.com");

    const nameInput = screen.getByPlaceholderText("Ingresa el nombre");
    await user.type(nameInput, "Carlos Santana");

    const submitBtn = screen.getByRole("button", { name: "Crear Usuario" });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(services.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "carlos@example.com",
          name: "Carlos Santana",
          is_active: true,
        }),
      );
    });
  });

  it("opens action menu with 'Actualizar' and updates user via useUpdateUser (Endpoint 3)", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(services.updateUser).mockResolvedValue({
      ...mockUsers[0],
      name: "Juan Perez Editado",
    });

    const user = userEvent.setup();
    renderWithClient(<Users />);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });

    const actionButtons = screen.getAllByRole("button", { name: "Acciones" });
    await user.click(actionButtons[0]);

    const updateOption = screen.getByRole("menuitem", { name: /Actualizar/i });
    expect(updateOption).toBeInTheDocument();

    await user.click(updateOption);

    expect(
      screen.getByRole("heading", { name: "Actualizar Usuario" }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Juan Perez")).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue("Juan Perez");
    await user.clear(nameInput);
    await user.type(nameInput, "Juan Perez Editado");

    const updateBtn = screen.getByRole("button", {
      name: "Actualizar Usuario",
    });
    await user.click(updateBtn);

    await waitFor(() => {
      expect(services.updateUser).toHaveBeenCalledWith(
        "123e4567-e89b-12d3-a456-426614174000",
        expect.objectContaining({
          name: "Juan Perez Editado",
        }),
      );
    });
  });

  it("opens ConfirmDialog and toggles user active status upon confirmation", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(services.updateUser).mockResolvedValue({
      ...mockUsers[0],
      is_active: false,
    });

    const user = userEvent.setup();
    renderWithClient(<Users />);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });

    const actionButtons = screen.getAllByRole("button", { name: "Acciones" });
    await user.click(actionButtons[0]);

    const deactivateOption = screen.getByRole("menuitem", {
      name: /Desactivar/i,
    });
    expect(deactivateOption).toBeInTheDocument();

    await user.click(deactivateOption);

    // ConfirmDialog should be open
    expect(
      screen.getByRole("heading", { name: "¿Desactivar usuario?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /¿Está seguro de que desea desactivar al usuario Juan Perez\?/i,
      ),
    ).toBeInTheDocument();

    // Confirm action
    const confirmBtn = screen.getByRole("button", { name: "Confirmar" });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(services.updateUser).toHaveBeenCalledWith(
        "123e4567-e89b-12d3-a456-426614174000",
        expect.objectContaining({
          is_active: false,
        }),
      );
    });
  });

  it("cancels toggling user active status when clicking Cancelar in ConfirmDialog", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);

    const user = userEvent.setup();
    renderWithClient(<Users />);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });

    const actionButtons = screen.getAllByRole("button", { name: "Acciones" });
    await user.click(actionButtons[0]);

    const deactivateOption = screen.getByRole("menuitem", {
      name: /Desactivar/i,
    });
    await user.click(deactivateOption);

    expect(
      screen.getByRole("heading", { name: "¿Desactivar usuario?" }),
    ).toBeInTheDocument();

    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "¿Desactivar usuario?" }),
      ).not.toBeInTheDocument();
    });

    expect(services.updateUser).not.toHaveBeenCalled();
  });

  it("fetches filter options with all=true & includes=false and renders Filter modal with Translate (key) options", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(rolesServices.getRoles).mockResolvedValue(mockRolesResponse);
    vi.mocked(modulesServices.getModules).mockResolvedValue({
      data: [
        {
          id: "m1",
          key: "settings",
          is_active: true,
          translates: [{ key: "key", es: "Ajustes", en: "Settings" }],
        },
      ],
      meta: { page: 1, limit: 10, total_items: 1, total_pages: 1 },
    });

    const user = userEvent.setup();
    renderWithClient(<Users />);

    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeInTheDocument();
    });

    expect(services.getUsers).toHaveBeenCalledWith({
      all: true,
      includes: false,
    });
    expect(rolesServices.getRoles).toHaveBeenCalledWith({
      all: true,
      includes: false,
    });
    expect(modulesServices.getModules).toHaveBeenCalledWith({
      all: true,
      includes: false,
    });

    const filterButton = screen.getByRole("button", { name: /Filtros/i });
    await user.click(filterButton);

    expect(screen.getByText("Filtros de usuarios")).toBeInTheDocument();
    expect(screen.getAllByText("Roles").length).toBeGreaterThanOrEqual(2);

    // Click module filter input to open popover
    const moduleInput = screen.getByRole("button", { name: "Módulos" });
    await user.click(moduleInput);

    expect(await screen.findByRole("option", { name: "Ajustes (settings)" })).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox", { name: "Módulos" })).not.toBeInTheDocument());

    // Click roles filter input to open popover
    const roleInput = screen.getByRole("button", { name: "Roles" });
    await user.click(roleInput);

    expect(await screen.findByRole("option", { name: "Super Administrador (admin)" })).toBeVisible();
  });

  it("discards an unapplied assignment filter when the dialog reopens", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    const user = userEvent.setup();
    renderWithClient(<Users />);
    await screen.findByText("Juan Perez");

    await user.click(screen.getByRole("button", { name: "Abrir filtros" }));
    await user.click(screen.getByRole("button", { name: "Roles" }));
    const name = "Super Administrador (admin)";
    await user.click(await screen.findByRole("option", { name }));
    expect(screen.getByRole("option", { name })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox", { name: "Roles" })).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Abrir filtros" }));
    await user.click(screen.getByRole("button", { name: "Roles" }));
    expect(await screen.findByRole("option", { name })).toHaveAttribute("aria-selected", "false");
    expect(services.getUsers).not.toHaveBeenCalledWith(expect.objectContaining({
      q: expect.objectContaining({ roles_id_in: ["r1"] }),
    }));
  });

  it("recovers the previous page and focus when an activity change removes the last row", async () => {
    const finalUser = { ...mockUsers[0], id: "111", name: "Último usuario" };
    let removed = false;
    vi.mocked(services.getUsers).mockImplementation(async (params) => {
      const page = params?.page ?? 1;
      return {
        data: page === 2 ? (removed ? [] : [finalUser]) : [mockUsers[0]],
        meta: { page, limit: 10, total_items: removed ? 10 : 11, total_pages: removed ? 1 : 2 },
      };
    });
    vi.mocked(services.updateUser).mockImplementation(async () => {
      removed = true;
      return { ...finalUser, is_active: false };
    });
    const user = userEvent.setup();
    renderWithClient(<Users />);
    await screen.findByText("Juan Perez");
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await screen.findByText("Último usuario");
    await user.click(screen.getByRole("button", { name: "Acciones" }));
    await user.click(await screen.findByRole("menuitem", { name: "Desactivar" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Juan Perez")).toBeVisible();
    expect(services.updateUser).toHaveBeenCalledWith("111", { is_active: false });
    await waitFor(() => expect(screen.getByRole("button", { name: "Página anterior" })).toBeDisabled());
    await waitFor(() => expect(screen.getByRole("heading", { name: "Usuarios" })).toHaveFocus());
  });

  it("mounts pagination once the initial page has reported its total", async () => {
    let resolvePage!: (value: PaginatedResponse<User>) => void;
    const pendingPage = new Promise<PaginatedResponse<User>>((resolve) => {
      resolvePage = resolve;
    });
    vi.mocked(services.getUsers).mockImplementation((params) =>
      params?.all ? Promise.resolve(mockPaginatedResponse) : pendingPage,
    );
    renderWithClient(<Users />);

    expect(screen.queryByRole("button", { name: "Página siguiente" })).not.toBeInTheDocument();
    await act(async () => resolvePage(mockPaginatedResponse));
    expect(await screen.findByRole("button", { name: "Página siguiente" })).toBeDisabled();
  });
  const mobile = () =>
    vi
      .spyOn(window, "matchMedia")
      .mockImplementation((media) => ({
        matches: media.includes("max-width:599.95px"),
        media,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

  it("defaults to active, permits all by removing the chip, and clear restores active", async () => {
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    const user = userEvent.setup();
    renderWithClient(<Users />);
    await screen.findByText("Juan Perez");
    expect(services.getUsers).toHaveBeenCalledWith({
      page: 1,
      size: 10,
      q: { is_active_eq: true },
    });
    await user.click(
      screen.getByRole("button", { name: "Quitar filtro: Solo activos" }),
    );
    await waitFor(() =>
      expect(services.getUsers).toHaveBeenLastCalledWith({
        page: 1,
        size: 10,
        q: undefined,
      }),
    );
    await user.click(screen.getByRole("button", { name: /Abrir filtros/ }));
    await user.click(screen.getByRole("button", { name: /Limpiar filtros/ }));
    await waitFor(() => expect(screen.getByText("Solo activos")).toBeVisible());
  });

  it("renders mobile email, assignments and exact ID and opens the existing edit form", async () => {
    mobile();
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    const user = userEvent.setup();
    renderWithClient(<Users />);
    const card = await screen.findByRole("article", { name: "Juan Perez" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(card).getByText(mockUsers[0].id)).toBeVisible();
    expect(within(card).getByText("juan@example.com")).toBeVisible();
    const roleButton = within(card).getByRole("button", { name: "Ver 1 rol de Juan Perez" });
    await user.click(roleButton);
    const roles = screen.getByRole("dialog", { name: "Roles asignados" });
    expect(within(roles).getByText("Super Administrador (admin)")).toBeVisible();
    await user.click(within(roles).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(roles).not.toBeInTheDocument());
    await waitFor(() => expect(roleButton).toHaveFocus());
    const moduleButton = within(card).getByRole("button", { name: "Ver 1 módulo de Juan Perez" });
    await user.click(moduleButton);
    const modules = screen.getByRole("dialog", { name: "Módulos asignados" });
    expect(within(modules).getByText("Ajustes (settings)")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(modules).not.toBeInTheDocument());
    await waitFor(() => expect(moduleButton).toHaveFocus());
    await user.click(within(card).getByRole("button", { name: "Actualizar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Actualizar Usuario");
    expect(screen.getByDisplayValue("juan@example.com")).toBeVisible();
  });

  it("uses email when name is absent and represents empty assignments explicitly", async () => {
    mobile();
    vi.mocked(services.getUsers).mockResolvedValue({
      ...mockPaginatedResponse,
      data: [{ ...mockUsers[0], name: null, roles: [], modules: undefined }],
    });
    renderWithClient(<Users />);
    const card = await screen.findByRole("article", {
      name: "juan@example.com",
    });
    expect(within(card).getAllByText("-", { exact: true })).toHaveLength(2);
    expect(within(card).getByText("Activo", { exact: true })).toBeVisible();
  });

  it("preserves mobile cards and disables actions during a paginated refetch", async () => {
    mobile();
    let resolve!: (value: PaginatedResponse<User>) => void;
    vi.mocked(services.getUsers).mockImplementation(async (params) =>
      params?.page === 2
        ? new Promise((done) => {
            resolve = done;
          })
        : {
            ...mockPaginatedResponse,
            meta: { page: 1, limit: 10, total_items: 11, total_pages: 2 },
          },
    );
    const user = userEvent.setup();
    renderWithClient(<Users />);
    const card = await screen.findByRole("article", { name: "Juan Perez" });
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(card).toBeVisible();
    expect(
      within(card).getByRole("button", { name: "Actualizar" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("textbox", { name: "Buscar por nombre..." }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Quitar filtro: Solo activos" }),
    ).toBeDisabled();
    await act(async () =>
      resolve({
        ...mockPaginatedResponse,
        data: [mockUsers[1]],
        meta: { page: 2, limit: 10, total_items: 11, total_pages: 2 },
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("article", { name: "Juan Perez" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("article", { name: "Maria Lopez" })).toBeVisible();
  });

  it("keeps the mobile confirmation after a rejected state change", async () => {
    mobile();
    vi.mocked(services.getUsers).mockResolvedValue(mockPaginatedResponse);
    vi.mocked(services.updateUser).mockRejectedValueOnce(
      new Error("Synthetic update failure"),
    );
    const user = userEvent.setup();
    renderWithClient(<Users />);
    const card = await screen.findByRole("article", { name: "Juan Perez" });
    await user.click(
      within(card).getByRole("button", { name: "Acciones de Juan Perez" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Desactivar" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(services.updateUser).toHaveBeenCalledWith(mockUsers[0].id, {
        is_active: false,
      }),
    );
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Confirmar" }),
      ).toBeEnabled(),
    );
    expect(dialog).toHaveTextContent("Juan Perez");
    expect(
      screen.getByRole("heading", { name: "¿Desactivar usuario?" }),
    ).toBeVisible();
  });

  it("does not present a failed initial mobile query as an empty success", async () => {
    mobile();
    vi.mocked(services.getUsers).mockRejectedValue(
      new Error("Synthetic outage"),
    );
    renderWithClient(<Users />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo obtener el listado de usuarios desde el servidor."),
    );
    expect(
      screen.queryByText("No hay usuarios disponibles"),
    ).not.toBeInTheDocument();
  });
});
