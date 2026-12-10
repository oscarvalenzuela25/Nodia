import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../config/api";
import { DemoStorageError } from "../../../../../demo/demoStorage";
import { generateDemoCvPdf } from "../../../../../modules/nodiaCv/infrastructure/demoCvPdf";
import { readDemoProfiles } from "../../../../../modules/nodiaCv/infrastructure/demoProfiles";
import { nextDemoCvVersionNumber, saveDemoCvVersion } from "../../../../../modules/nodiaCv/infrastructure/demoCvVersions";
import { emptyProfile, profileRecordSchema } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
import DemoCvGeneration from "../../../../../modules/nodiaCv/pages/DemoCvProfiles/DemoCvGeneration";

vi.mock("../../../../../demo/demoQuerySync", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../../../demo/demoQuerySync")>(),
  canUseDemoData: () => true,
}));
vi.mock("../../../../../modules/nodiaCv/infrastructure/demoCvPdf", () => ({
  generateDemoCvPdf: vi.fn(),
}));
vi.mock("../../../../../modules/nodiaCv/infrastructure/demoProfiles", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../../../modules/nodiaCv/infrastructure/demoProfiles")>(),
  readDemoProfiles: vi.fn(),
}));
vi.mock("../../../../../modules/nodiaCv/infrastructure/demoCvVersions", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../../../../modules/nodiaCv/infrastructure/demoCvVersions")>(),
  nextDemoCvVersionNumber: vi.fn(),
  saveDemoCvVersion: vi.fn(),
}));

const profile = profileRecordSchema.parse({
  ...emptyProfile,
  id: "f75d80ab-1a1f-4f97-a3c2-2af81e8979c3",
  profile_name: "Perfil de prueba",
  full_name: "Persona de prueba",
  revision: 2,
  schema_version: 1,
  created_at: "2026-12-08T19:00:00.000Z",
  updated_at: "2026-12-08T19:00:00.000Z",
});
const description = {
  format: "a4" as const, renderer: "fixture", sha256: "a".repeat(64), page_count: 1,
  extracted_text: "Texto del perfil en el PDF", missing_contact: false,
};
const buffer = new TextEncoder().encode("%PDF-fixture").buffer;

function openGeneration() {
  const cache = new QueryClient();
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter>
        <DemoCvGeneration loginState={{ demoReturnPath: "/nodia-cv" }}
          onOpenProfiles={vi.fn()} onOpenVersions={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("generación local de CV en demo", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(nextDemoCvVersionNumber).mockResolvedValue(2);
    vi.mocked(readDemoProfiles).mockResolvedValue([profile]);
    vi.mocked(generateDemoCvPdf).mockResolvedValue({ description, bytes: { buffer, sha256: description.sha256 } });
  });

  it("explica el bloqueo por teclado y nunca inicia generación para una oferta", async () => {
    const user = userEvent.setup();
    const request = vi.spyOn(mainInstance, "post");
    openGeneration();
    const locked = screen.getByRole("button", { name: "CV para oferta" });

    await user.tab();
    await user.tab();
    await user.tab();
    expect(locked).toHaveFocus();
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Inicia sesión para generar un CV con IA.");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "CV general" })).toHaveAttribute("aria-pressed", "true");
    expect(generateDemoCvPdf).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    request.mockRestore();
  });

  it("conserva el PDF revisado y la intención de guardado cuando IndexedDB falla", async () => {
    const user = userEvent.setup();
    vi.mocked(saveDemoCvVersion).mockRejectedValue(new DemoStorageError("quota"));
    openGeneration();

    const select = await screen.findByRole("button", { name: "Perfil" });
    await waitFor(() => expect(select).toBeEnabled());
    await user.click(select);
    await user.click(await screen.findByText("Perfil de prueba"));
    await user.click(screen.getByRole("button", { name: "Generar CV general" }));
    expect(await screen.findByText(description.extracted_text)).toBeVisible();
    const save = screen.getByRole("button", { name: "Guardar versión" });
    await user.click(save);
    expect(saveDemoCvVersion).not.toHaveBeenCalled();
    const modal = await screen.findByRole("dialog", { name: "Guardar versión" });
    const name = within(modal).getByRole("textbox");
    await waitFor(() => expect(name).toHaveValue("Versión 2 · CV general"));
    await user.clear(name);
    await user.type(name, "Perfil de demostración");
    const confirm = within(modal).getByRole("button", { name: "Guardar" });
    await user.click(confirm);
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(name).toHaveValue("Perfil de demostración");
    await user.click(confirm);

    const first = vi.mocked(saveDemoCvVersion).mock.calls[0][0];
    const retry = vi.mocked(saveDemoCvVersion).mock.calls[1][0];
    expect(first.profile).toEqual({ id: profile.id, revision: profile.revision });
    expect(first.description).toEqual(description);
    expect(first.name).toBe("Perfil de demostración");
    expect(first.pdf.size).toBe(buffer.byteLength);
    expect(retry.requestKey).toBe(first.requestKey);
    expect(retry.name).toBe(first.name);
    expect(screen.getByText(description.extracted_text)).toBeVisible();
    expect(generateDemoCvPdf).toHaveBeenCalledTimes(1);
  });
});
