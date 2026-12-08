import { useState, type PropsWithChildren } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import MenuItemWithHelp, { MenuWithHelp } from "../../../components/MenuItemWithHelp";

const help = "Corrige los datos de esta fila antes de guardar la factura.";
const removeHelp = "Deja esta fila fuera de los productos que se guardarán.";

function TestMenu({ children }: PropsWithChildren) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button onClick={(event) => setAnchor(event.currentTarget)}>Acciones</button>
      <MenuWithHelp anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {children}
      </MenuWithHelp>
    </>
  );
}

describe("MenuItemWithHelp", () => {
  it("shows readable help on hover and keeps the original action on the option", async () => {
    const user = userEvent.setup();
    const edit = vi.fn();
    render(
      <TestMenu>
        <MenuItemWithHelp help={help} onClick={edit}>Editar fila</MenuItemWithHelp>
        <MenuItemWithHelp help={removeHelp}>Quitar fila</MenuItemWithHelp>
      </TestMenu>,
    );
    await user.click(screen.getByRole("button", { name: "Acciones" }));

    const item = screen.getByRole("menuitem", { name: "Editar fila" });
    const icon = within(item).getByTestId("InfoOutlinedIcon");
    expect(item).toHaveAccessibleDescription(help);
    await user.hover(icon);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(help);

    const remove = screen.getByRole("menuitem", { name: "Quitar fila" });
    await user.hover(within(remove).getByTestId("InfoOutlinedIcon"));
    await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent(removeHelp));
    await user.click(icon);
    expect(edit).not.toHaveBeenCalled();
    await user.click(screen.getByText("Editar fila"));
    expect(edit).toHaveBeenCalledOnce();
  });

  it("exposes the focused option's description while preserving arrow navigation and Enter", async () => {
    const user = userEvent.setup();
    const remove = vi.fn();
    render(
      <TestMenu>
        <MenuItemWithHelp help={help}>Editar fila</MenuItemWithHelp>
        <MenuItemWithHelp help={removeHelp} onClick={remove}>Quitar fila</MenuItemWithHelp>
      </TestMenu>,
    );
    await user.click(screen.getByRole("button", { name: "Acciones" }));

    expect(screen.getByRole("menuitem", { name: "Editar fila" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    const focusedItem = screen.getByRole("menuitem", { name: "Quitar fila" });
    expect(focusedItem).toHaveFocus();
    expect(focusedItem).toHaveAccessibleDescription(removeHelp);
    await user.keyboard("{Enter}");
    expect(remove).toHaveBeenCalledOnce();
  });

  it("can show help by tapping the icon of a link without following it", async () => {
    const user = userEvent.setup();
    const linkHelp = "Abre la ficha con los datos de este producto.";
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={
            <TestMenu>
              <MenuItemWithHelp component={Link} to="/product" help={linkHelp}>
                Ver detalle
              </MenuItemWithHelp>
            </TestMenu>
          } />
          <Route path="/product" element={<h1>Ficha del producto</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Acciones" }));

    const item = screen.getByRole("menuitem", { name: "Ver detalle" });
    const icon = within(item).getByTestId("InfoOutlinedIcon");
    expect(item).toHaveAttribute("href", "/product");
    await user.pointer([{ keys: "[TouchA]", target: icon }]);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(linkHelp);
    expect(item).toBeInTheDocument();

    await user.click(screen.getByText("Ver detalle"));
    expect(await screen.findByRole("heading", { name: "Ficha del producto" })).toBeInTheDocument();
  });
});
