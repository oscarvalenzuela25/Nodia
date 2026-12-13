import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { readDemoEcommerceStorefront } from "../../../../../modules/business/infrastructure/demoEcommerce";
import DemoEcommercePreview from "../../../../../modules/business/pages/DemoBusiness/DemoEcommercePreview";

vi.mock("../../../../../modules/business/infrastructure/demoEcommerce", () => ({
  readDemoEcommerceStorefront: vi.fn(),
}));
vi.mock("../../../../../modules/business/infrastructure/DemoStorefrontFrame", () => ({
  default: ({ storefront }: { storefront: { name: string } | null }) => <span>{storefront?.name ?? "Sin proyección"}</span>,
}));

it("removes the previous projection from the bridge while another tab's selection is revalidated", async () => {
  const read = vi.mocked(readDemoEcommerceStorefront);
  let finish: (value: null) => void = () => {};
  const next = new Promise<null>(resolve => { finish = resolve; });
  read.mockResolvedValueOnce({
    revision: "8d9629b7-d020-4e08-85bf-00637efe4b17", name: "Primera tienda", description: "",
    locale: "es", products: [],
  }).mockReturnValueOnce(next);
  const client = new QueryClient();

  render(<QueryClientProvider client={client}>
    <DemoEcommercePreview onClose={vi.fn()} />
  </QueryClientProvider>);

  expect(await screen.findByText("Primera tienda")).toBeVisible();
  let invalidated: Promise<void>;
  act(() => { invalidated = client.invalidateQueries({ queryKey: ["demo"] }); });
  expect(await screen.findByText("Sin proyección")).toBeVisible();
  expect(screen.queryByText("Primera tienda")).toBeNull();
  await act(async () => { finish(null); await invalidated; });
  expect(screen.getByText("Sin proyección")).toBeVisible();
});
