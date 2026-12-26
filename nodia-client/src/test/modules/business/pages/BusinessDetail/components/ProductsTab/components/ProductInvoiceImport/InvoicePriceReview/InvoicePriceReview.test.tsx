import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InvoicePriceReview from "../../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoicePriceReview";
import i18n from "../../../../../../../../../../translate";

const priceInput = () => screen.getByRole("textbox", { name: new RegExp(`^${i18n.t("business:product_sale_price")}`) });

describe("OCR sale price local review", () => {
  it("starts unknown prices empty, blocks invalid CLP and applies a real zero only after Save", async () => {
    const onApply = vi.fn().mockReturnValue(true); const onClose = vi.fn();
    render(<InvoicePriceReview price={Number.NaN} disabled={false} onApply={onApply} onClose={onClose} />);
    const input = priceInput(); const save = screen.getByTestId("save-invoice-price");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(save).toBeDisabled();
    for (const value of ["-1", "12a", "2147483647", "2147483648", ""]) {
      fireEvent.change(input, { target: { value } });
      await waitFor(() => expect(save).toBeDisabled());
      fireEvent.submit(input.closest("form")!);
    }
    await waitFor(() => expect(onApply).not.toHaveBeenCalled());
    fireEvent.change(input, { target: { value: "0" } });
    await waitFor(() => expect(save).toBeEnabled());
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(save);
    await waitFor(() => expect(onApply).toHaveBeenCalledExactlyOnceWith(0));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("opens the field help by activation and dismisses it before the dialog", async () => {
    const onClose = vi.fn();
    render(<InvoicePriceReview price={120} disabled={false} onApply={vi.fn()} onClose={onClose} />);
    const help = screen.getByRole("button", { name: i18n.t("business:pos.field_help_label", { field: i18n.t("business:product_sale_price") }) });
    const details = screen.getByText(i18n.t("business:product_field_help_sale_price"));

    expect(details).not.toBeVisible();
    expect(help).toHaveAccessibleDescription(i18n.t("business:product_field_help_sale_price"));
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    expect(help).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(help).toHaveAttribute("aria-expanded", "true");
    expect(details).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(details).not.toBeVisible();
    expect(help).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });
  it("keeps the edited value when application is rejected and blocks submitting while busy", async () => {
    const onApply = vi.fn().mockReturnValue(false); const onClose = vi.fn();
    const view = render(<InvoicePriceReview price={155} disabled={false} onApply={onApply} onClose={onClose} />);
    fireEvent.change(priceInput(), { target: { value: "199" } });
    await waitFor(() => expect(screen.getByTestId("save-invoice-price")).toBeEnabled());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(onApply).toHaveBeenCalledExactlyOnceWith(200));
    expect(onClose).not.toHaveBeenCalled();
    expect(priceInput()).toHaveValue("199");
    view.rerender(<InvoicePriceReview price={155} disabled onApply={onApply} onClose={onClose} />);
    expect(priceInput()).toBeDisabled();
    expect(screen.getByTestId("save-invoice-price")).toBeDisabled();
    fireEvent.submit(priceInput().closest("form")!);
    await waitFor(() => expect(onApply).toHaveBeenCalledOnce());
    expect(priceInput()).toHaveValue("199");
  });
  it("accepts the maximum CLP integer and cancels without changing the row", async () => {
    const onApply = vi.fn(); const onClose = vi.fn();
    render(<InvoicePriceReview price={2147483640} disabled={false} onApply={onApply} onClose={onClose} />);
    await waitFor(() => expect(screen.getByTestId("save-invoice-price")).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: i18n.t("core:cancel") }));
    expect(onApply).not.toHaveBeenCalled(); expect(onClose).toHaveBeenCalledOnce();
  });
});


it("keeps typed sale prices untouched until blur, rounds once, and applies the same rule when dividing", async () => {
  render(<InvoicePriceReview price={1444} disabled={false} onApply={vi.fn().mockReturnValue(true)} onClose={vi.fn()} />);
  const input = priceInput();
  expect(input).toHaveValue("1444");
  fireEvent.change(input, { target: { value: "1444.99" } });
  expect(input).toHaveValue("1444.99");
  fireEvent.blur(input);
  await waitFor(() => expect(input).toHaveValue("1440"));
  fireEvent.change(input, { target: { value: "1445" } });
  expect(input).toHaveValue("1445");
  fireEvent.blur(input);
  await waitFor(() => expect(input).toHaveValue("1450"));
  await userEvent.click(screen.getByRole("button", { name: i18n.t("business:price_division.open", { field: i18n.t("business:product_sale_price") }) }));
  const dialog = screen.getByRole("dialog", { name: i18n.t("business:price_division.title") });
  fireEvent.change(within(dialog).getByLabelText(i18n.t("business:price_division.amount")), { target: { value: "2889" } });
  fireEvent.change(within(dialog).getByLabelText(i18n.t("business:price_division.divisor")), { target: { value: "2" } });
  await userEvent.click(within(dialog).getByRole("button", { name: i18n.t("business:price_division.apply") }));
  await waitFor(() => expect(input).toHaveValue("1440"));
});
