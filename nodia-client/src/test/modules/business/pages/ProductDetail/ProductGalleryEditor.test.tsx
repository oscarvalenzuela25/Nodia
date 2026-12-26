import { useRef } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ProductGalleryEditor } from "../../../../../modules/business/pages/ProductDetail/ProductGalleryEditor";
import { useProductGalleryDraft } from "../../../../../modules/business/pages/ProductDetail/infrastructure/useProductGalleryDraft";

const images = [
  { id: "saved-cover", url: "https://images.example.invalid/cover.png" },
  { id: "saved-side", url: "https://images.example.invalid/side.png" },
];

function Editor() {
  const gallery = useProductGalleryDraft(images, images);
  const root = useRef<HTMLDivElement>(null);
  return <ProductGalleryEditor gallery={gallery} productName="Café" onRefresh={async () => true}
    disabled={false} focusRef={root} onRemove={() => {}} />;
}

describe("ProductGalleryEditor", () => {
  it("returns keyboard focus to the same image when moving it to a boundary disables the command", async () => {
    const user = userEvent.setup();
    const theme = createTheme();
    theme.editorial = true;
    render(<ThemeProvider theme={theme}><Editor /></ThemeProvider>);

    screen.getByRole("button", { name: "Imagen 1, portada" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Imagen 2" })).toHaveFocus();

    const up = screen.getByRole("button", { name: "Subir" });
    up.focus();
    await user.keyboard("{Enter}");

    const cover = screen.getByRole("button", { name: "Imagen 1, portada" });
    expect(up).toBeDisabled();
    expect(cover).toHaveAttribute("data-gallery-thumbnail", "saved-side");
    expect(cover).toHaveAttribute("aria-pressed", "true");
    expect(cover).toHaveFocus();
  });
});
