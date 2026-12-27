import { webcrypto } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NotificationSettings from "../../../../../modules/notifications/pages/NotificationSettings";
import { readPushConfig } from "../../../../../modules/notifications/infrastructure/services";
import { preparePushRegistration, supportsPushRegistration } from "../../../../../pwa/pushRegistration";
import useAuthStore from "../../../../../store/authStore";
import i18n from "../../../../../translate";

vi.mock("../../../../../pwa/pushRegistration", () => ({
  preparePushRegistration: vi.fn(),
  supportsPushRegistration: vi.fn(),
  setPushWorkerLocale: vi.fn(),
}));
vi.mock("../../../../../modules/notifications/infrastructure/services", { spy: true });

const disabledConfig = { enabled: false, public_key: null, key_id: null };
let client: QueryClient;

function renderSettings() {
  render(
    <QueryClientProvider client={client}>
      <NotificationSettings />
    </QueryClientProvider>,
  );
}

describe("notification settings device status", () => {
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.resetAllMocks();
    vi.stubGlobal("Notification", { permission: "default" });
    vi.stubGlobal("crypto", webcrypto);
    const auth = useAuthStore.getState();
    auth.login({ token: "synthetic", user: { id: "qa-user", name: "QA" }, expiresAt: Date.now() + 60_000 });
    auth.setSessionStatus("authenticated");
    vi.mocked(preparePushRegistration).mockResolvedValue({
      pushManager: { getSubscription: async () => null },
    } as unknown as ServiceWorkerRegistration);
    vi.mocked(supportsPushRegistration).mockReturnValue(true);
    vi.mocked(readPushConfig).mockResolvedValue(disabledConfig);
  });

  afterEach(async () => {
    cleanup();
    await client.cancelQueries();
    client.clear();
    useAuthStore.getState().logout();
    vi.unstubAllGlobals();
  });

  it("keeps the device panel mounted from the initial placeholder to the loaded status", async () => {
    let release = () => {};
    const pending = new Promise<void>(resolve => { release = resolve; });
    vi.mocked(readPushConfig).mockImplementationOnce(async () => {
      await pending;
      return disabledConfig;
    });
    renderSettings();
    const panel = screen.getByRole("region", { name: "Este dispositivo" });
    try {
      expect(panel).toHaveAttribute("aria-busy", "true");
      expect(getComputedStyle(panel).borderInlineEndWidth || getComputedStyle(panel).borderRightWidth).toBe("1px");
      expect(screen.getByRole("status").querySelectorAll(".MuiSkeleton-root")).toHaveLength(2);
      release();
      expect(await screen.findByText("Servicio deshabilitado")).toBeVisible();
      expect(screen.getByRole("region", { name: "Este dispositivo" })).toBe(panel);
      expect(screen.getByRole("status").querySelector(".MuiSkeleton-root")).toBeNull();
    } finally {
      release();
    }
  });

  it.each([
    ["es", "Servicio deshabilitado", "Los avisos push están deshabilitados en este entorno.", "Volver a comprobar"],
    ["en", "Service disabled", "Push notifications are disabled in this environment.", "Check again"],
  ])("explains disabled environment configuration in %s", async (language, status, detail, action) => {
    await i18n.changeLanguage(language);
    renderSettings();

    expect(await screen.findByText(status)).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(detail);
    expect(screen.getByRole("button", { name: action })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a failed lookup separately and recovers on retry", async () => {
    vi.mocked(readPushConfig).mockRejectedValueOnce(new Error("Synthetic failure"));
    const user = userEvent.setup();
    renderSettings();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo comprobar el estado");
    expect(screen.queryByText("Servicio deshabilitado")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Servicio deshabilitado")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("returns keyboard focus to the device heading if recovery removes the focused action", async () => {
    vi.mocked(readPushConfig).mockRejectedValueOnce(new Error("Synthetic failure"));
    const user = userEvent.setup();
    renderSettings();
    const retry = await screen.findByRole("button", { name: "Reintentar" });

    vi.mocked(supportsPushRegistration).mockReturnValue(false);
    retry.focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByText("No compatible")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Este dispositivo" })).toHaveFocus();
  });

  it("treats a missing enabled flag as a lookup error", async () => {
    vi.mocked(readPushConfig).mockResolvedValueOnce(JSON.parse('{"public_key":null,"key_id":null}'));
    renderSettings();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo comprobar el estado");
    expect(screen.queryByText("Servicio deshabilitado")).not.toBeInTheDocument();
  });

  it("explains blocked permission separately", async () => {
    vi.stubGlobal("Notification", { permission: "denied" });
    vi.mocked(readPushConfig).mockResolvedValue({ enabled: true, public_key: "fixture", key_id: "fixture" });
    renderSettings();

    expect(await screen.findByText("Permiso bloqueado")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("ajustes del navegador o del sistema");
    expect(screen.getByRole("button", { name: "Volver a comprobar" })).toBeEnabled();
  });

  it("explains an incompatible browser before fetching configuration", async () => {
    vi.mocked(supportsPushRegistration).mockReturnValue(false);
    renderSettings();

    expect(await screen.findByText("No compatible")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("en este navegador o en esta instalación");
    expect(readPushConfig).not.toHaveBeenCalled();
  });
});
