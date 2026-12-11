import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import ProductDetailRoute from "../../../../../modules/business/pages/ProductDetail/ProductDetailRoute";

vi.mock("../../../../../config/httpFeedback", () => ({ notifyHttpError: vi.fn() }));

const productPath = "/business/11111111-1111-4111-8111-111111111111/products/401";

function renderRoute(load: React.ComponentProps<typeof ProductDetailRoute>["load"]) {
  const router = createMemoryRouter([
    {
      path: "/business/:businessId/products/:productId",
      element: <ProductDetailRoute load={load} />,
    },
    {
      path: "/business/:businessId",
      element: <h1>Catálogo</h1>,
    },
  ], { initialEntries: [productPath] });
  render(<RouterProvider router={router} />);
  return router;
}

describe("ProductDetailRoute", () => {
  it("retries a rejected import in place and displays the product", async () => {
    const user = userEvent.setup();
    const load = vi.fn()
      .mockRejectedValueOnce(new Error("Transient chunk failure"))
      .mockResolvedValueOnce({ default: () => <h1>Ficha cargada</h1> });
    const router = renderRoute(load);
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo abrir la ficha del producto.");
    await waitFor(() => expect(retry).toHaveFocus());

    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Ficha cargada" })).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
    expect(router.state.location.pathname).toBe(productPath);
  });

  it("uses the catalogue fallback when an import fails on a direct link", async () => {
    const user = userEvent.setup();
    const router = renderRoute(vi.fn().mockRejectedValue(new Error("Chunk failure")));
    await user.click(await screen.findByRole("link", { name: "Volver a Productos" }));
    expect(await screen.findByRole("heading", { name: "Catálogo" })).toBeVisible();
    expect(router.state.location.search).toBe("?section=products");
  });
});
