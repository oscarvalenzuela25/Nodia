import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import RouteError from "../../../../../modules/core/pages/RouteError";

describe("RouteError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a safe fallback instead of the original route error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const router = createMemoryRouter(
      [
        {
          path: "/",
          loader: () => {
            throw new Error("private route detail");
          },
          element: <div />,
          errorElement: <RouteError />,
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    expect(
      await screen.findByRole("heading", { name: "Algo salió mal" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ocurrió un error inesperado.")
    ).toBeInTheDocument();
    expect(screen.queryByText("private route detail")).not.toBeInTheDocument();
  });

  it("offers a return home without displaying the underlying HTTP failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const router = createMemoryRouter([
      { path: "/", element: <h1>Inicio</h1> },
      {
        path: "/broken",
        loader: () => { throw new Response("private response detail", { status: 503 }); },
        element: <div />,
        errorElement: <RouteError />,
      },
    ], { initialEntries: ["/broken"] });
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole("heading", { name: "Algo salió mal" })).toBeVisible();
    expect(screen.queryByText(/503|private response detail/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ir al inicio" }));
    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeVisible();
  });
});
