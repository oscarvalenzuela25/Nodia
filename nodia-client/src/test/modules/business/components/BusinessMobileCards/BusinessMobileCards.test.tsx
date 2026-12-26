import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { describe, expect, it, vi } from "vitest";
import { ProductMobileCard, ProviderMobileCard, InvoiceMobileCard } from "../../../../../modules/business/components/BusinessMobileCards/BusinessMobileCards";
import type { ProductEntity, ProductLogEntity } from "../../../../../modules/business/infrastructure/types";
import i18n from "../../../../../translate";

const product: ProductEntity = {
  id: "9007199254740993", business_id: "synthetic-business", code: "SUP-001", name: "Producto sintético",
  barcode: "00012345", cost_price: 1000, cost_price_tax: 1190, sale_price: 1547,
  offer_price: 0, is_offer_enabled: false, has_stock: false, stock: 0, version: 3, is_active: true,
  image: { id: "synthetic-image", url: "https://example.test/synthetic-product.jpg", mime_type: "image/jpeg", width: 480, height: 320, byte_size: 8000 },
};
const historical: ProductLogEntity = {
  ...product, id: "synthetic-log", product_id: product.id, sale_price: 1500,
  created_at: "2026-10-28T12:00:00Z", updated_at: "2026-10-28T12:00:00Z",
};
const callbacks = () => ({ onImage: vi.fn(), onEdit: vi.fn(), onToggle: vi.fn(), onExpand: vi.fn() });
const imageLabel = () => i18n.t("business:pos.image_preview_product", { name: product.name });
const actionsLabel = () => i18n.t("layout:mobile_cards.actions", { name: product.name });
const formatDate = () => "Fecha sintética";

describe("ProductMobileCard image access with the real MobileRecordCard", () => {
  it("opens the exact product from its thumbnail and keeps the name, invoice code and active price clear", async () => {
    const handlers = callbacks();
    render(<ProductMobileCard product={product} expanded={false} disabled={false} formatDate={formatDate} {...handlers} />);
    const card = screen.getByRole("article", { name: product.name });
    expect(within(card).getByRole("heading", { name: product.name })).toBeInTheDocument();
    expect(within(card).getByText(product.code!)).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: i18n.t("business:product_barcode_present") })).toBeInTheDocument();
    expect(within(card).queryByText(product.barcode!)).not.toBeInTheDocument();
    expect(within(card).queryByText("0")).not.toBeInTheDocument();
    expect(within(card).queryByText(/oferta|alternativo/i)).not.toBeInTheDocument();
    expect(within(card).getByText("Fecha sintética")).toBeInTheDocument();
    expect(within(card).getByAltText("")).toHaveAttribute("src", product.image?.url);
    const eye = within(card).getByRole("button", { name: imageLabel() });
    expect(eye).toBeEnabled();
    await userEvent.setup().click(eye);
    expect(handlers.onImage).toHaveBeenCalledExactlyOnceWith(product);
    expect(handlers.onEdit).not.toHaveBeenCalled();
    expect(handlers.onToggle).not.toHaveBeenCalled();
    expect(within(card).getByRole("heading", { name: product.name })).toBeInTheDocument();
  });

  it("allows image access when no image exists and preserves edit, toggle and history actions", async () => {
    const withoutImage = { ...product, image: null };
    const handlers = callbacks();
    const user = userEvent.setup();
    render(<ProductMobileCard product={withoutImage} historical={historical} expanded={false} disabled={false} formatDate={formatDate} {...handlers} />);
    await user.click(screen.getByRole("button", { name: imageLabel() }));
    expect(handlers.onImage).toHaveBeenCalledExactlyOnceWith(withoutImage);
    await user.click(screen.getByRole("button", { name: i18n.t("business:expand_historical_tooltip") }));
    expect(handlers.onExpand).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: actionsLabel() }));
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("business:action_update") }));
    expect(handlers.onEdit).toHaveBeenCalledExactlyOnceWith(withoutImage);
    await user.click(screen.getByRole("button", { name: actionsLabel() }));
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("business:action_deactivate") }));
    expect(handlers.onToggle).toHaveBeenCalledExactlyOnceWith(withoutImage);
  });

  it("disables the image action and existing action surfaces while retaining the product information", () => {
    const handlers = callbacks();
    render(<ProductMobileCard product={product} historical={historical} expanded={false} disabled formatDate={formatDate} {...handlers} />);
    const eye = screen.getByRole("button", { name: imageLabel() });
    expect(eye).toBeDisabled();
    // Native activation of a disabled button must not dispatch the product callback.
    eye.click();
    expect(handlers.onImage).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: actionsLabel() })).toBeDisabled();
    expect(screen.getByRole("button", { name: i18n.t("business:expand_historical_tooltip") })).toBeDisabled();
    expect(screen.getByRole("heading", { name: product.name })).toBeInTheDocument();
    expect(screen.getByText(product.code!)).toBeInTheDocument();
    expect(screen.queryByText(product.barcode!)).not.toBeInTheDocument();
  });

  it("opens the OCR division settings for the product selected from the mobile menu", async () => {
    const onOcrDivision = vi.fn();
    const user = userEvent.setup();
    render(<ProductMobileCard product={product} expanded={false} disabled={false} formatDate={formatDate}
      onOcrDivision={onOcrDivision} {...callbacks()} />);
    await user.click(screen.getByRole("button", { name: actionsLabel() }));
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("business:invoice_price_division.catalog_action") }));
    expect(onOcrDivision).toHaveBeenCalledExactlyOnceWith(product);
  });

  it("uses the same enabled zero-offer summary on mobile without displaying a separate alternate-price field", () => {
    render(<ProductMobileCard product={{ ...product, is_offer_enabled: true }} expanded={false} disabled={false} formatDate={formatDate} {...callbacks()} />);
    expect(screen.getByText(i18n.t("business:product_offer_price", { price: "$0 x unidad" }))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("business:product_regular_price", { price: "$1.547 x unidad" }))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t("business:pos.alternate_price"))).not.toBeInTheDocument();
    expect(getComputedStyle(screen.getByRole("article", { name: product.name })).backgroundImage).not.toContain("linear-gradient");
  });

  it.each([
    { mode: "light", tint: "rgba(255, 205, 210, 0.08)" },
    { mode: "dark", tint: "rgba(128, 19, 19, 0.12)" },
  ] as const)("marks a zero sale price in $mode and omits availability from both cards", ({ mode, tint }) => {
    const theme = createTheme({ palette: { mode, error: { main: "#808080" } } });
    render(
      <ThemeProvider theme={theme}>
        <ProductMobileCard
          product={{ ...product, sale_price: 0, offer_price: 500, is_offer_enabled: true }}
          historical={{ ...historical, sale_price: 0 }}
          expanded
          disabled={false}
          formatDate={formatDate}
          {...callbacks()}
        />
      </ThemeProvider>,
    );
    const current = screen.getByRole("article", { name: product.name });
    const previous = screen.getByRole("article", { name: `${i18n.t("business:historical_badge")} · ${historical.name}` });

    expect(getComputedStyle(current).backgroundImage).toContain(tint);
    expect(current).toHaveStyle({ backgroundColor: theme.palette.background.paper });
    expect(getComputedStyle(previous).backgroundImage).not.toContain("linear-gradient");
    expect(within(current).getByText(i18n.t("business:product_regular_price", { price: "$0 x unidad" }))).toBeInTheDocument();
    expect(within(current).queryByText(i18n.t("business:pos.availability"))).not.toBeInTheDocument();
    expect(within(previous).queryByText(i18n.t("business:pos.availability"))).not.toBeInTheDocument();
  });

  it("keeps a product without supplier code identifiable by its name and displays its measurement", () => {
    render(<ProductMobileCard product={{ ...product, code: null, barcode: null, measurement_unit: "bundle" }} expanded={false} disabled={false} formatDate={formatDate} {...callbacks()} />);
    expect(screen.getByRole("heading", { name: product.name })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: i18n.t("business:product_barcode_missing") })).toBeInTheDocument();
    expect(screen.getByText("$1.547 x atado")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("shows both historical measurement prices without comparing a kilogram price with a unit price", () => {
    render(<ProductMobileCard product={{ ...product, measurement_unit: "kg" }} historical={historical} expanded disabled={false} formatDate={formatDate} {...callbacks()} />);
    expect(screen.queryByText(/No comparable|Not comparable/)).not.toBeInTheDocument();
    expect(screen.getByText("$1.547 x kilo")).toBeInTheDocument();
    expect(screen.getByText("$1.500 x unidad")).toBeInTheDocument();
    expect(screen.queryByText(/^[+−]\d+%$/)).not.toBeInTheDocument();
  });

});

describe("Supplier OCR and optional invoice folio on mobile", () => {
  it("preserves supplier actions while hiding mappings until OCR is enabled", () => {
    const provider = { id: "provider", business_id: "business", name: "Proveedor sintético", tax: 19, is_active: true, created_at: "", use_ocr: false, fields: { code: "SKU_STORED" } };
    const props = { disabled: false, actionsTrigger: <button type="button">Acciones del proveedor</button>, onContacts: vi.fn() };
    const view = render(<ProviderMobileCard provider={provider} {...props} />);
    expect(screen.getByRole("button", { name: "Acciones del proveedor" })).toBeInTheDocument();
    expect(screen.queryByText("SKU_STORED")).not.toBeInTheDocument();
    view.rerender(<ProviderMobileCard provider={{ ...provider, use_ocr: true }} {...props} />);
    expect(screen.getByText("SKU_STORED")).toBeInTheDocument();
  });
  it("keeps an invoice without a folio identifiable and editable", () => {
    render(<InvoiceMobileCard invoice={{ id: "invoice", business_id: "business", code: null, total_amount: 0, path_storage: "", created_at: "", is_active: true }}
      disabled={false} formatDate={formatDate} onPreview={vi.fn()} actionsTrigger={<button type="button">Acciones de factura</button>} />);
    expect(screen.getByRole("heading", { name: i18n.t("business:invoice_without_code") })).toHaveTextContent(/^-$/);
  });
});
