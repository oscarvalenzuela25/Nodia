import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { DemoStorageError } from "../../../../../demo/demoStorage";
import { mutateDemoEcommerce, readDemoEcommerce } from "../../../../../modules/business/infrastructure/demoEcommerce";
import DemoEcommerceTab from "../../../../../modules/business/pages/DemoBusiness/DemoEcommerceTab";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));
vi.mock("../../../../../modules/business/infrastructure/demoEcommerce", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../../modules/business/infrastructure/demoEcommerce")>(),
  mutateDemoEcommerce: vi.fn(),
  readDemoEcommerce: vi.fn(),
}));

afterEach(() => vi.unstubAllEnvs());

it("preserves the draft and reuses its revision when a local save fails and is retried", async () => {
  vi.stubEnv("VITE_DEMO_MODE", "true");
  vi.mocked(readDemoEcommerce).mockResolvedValue({ revision: "initial", active: null, products: [], store: null });
  const persist = vi.mocked(mutateDemoEcommerce);
  persist.mockRejectedValueOnce(new DemoStorageError("quota")).mockResolvedValue(undefined);
  const user = userEvent.setup();

  render(<QueryClientProvider client={new QueryClient()}>
    <DemoEcommerceTab businessId="demo-business" businessName="Negocio de ensayo" onOpenProducts={vi.fn()} />
  </QueryClientProvider>);

  await user.click(await screen.findByRole("button", { name: "Editar borrador" }));
  const dialog = within(screen.getByRole("dialog", { name: "Editar borrador" }));
  const field = dialog.getByRole("textbox", { name: /nombre de la tienda/i });
  await user.clear(field);
  await user.type(field, "Tienda de ensayo");
  await user.click(dialog.getByRole("button", { name: "Guardar borrador" }));
  expect(await dialog.findByRole("alert")).toBeVisible();
  expect(field).toHaveValue("Tienda de ensayo");
  await user.click(dialog.getByRole("button", { name: "Guardar borrador" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(persist).toHaveBeenCalledTimes(2);
  expect(persist.mock.calls[0][0]).toEqual(persist.mock.calls[1][0]);
  expect(persist).toHaveBeenLastCalledWith({
    action: "save", businessId: "demo-business", expectedRevision: "initial",
    draft: { name: "Tienda de ensayo", description: "", locale: "es", products: {} },
  }, expect.any(AbortSignal));
});
