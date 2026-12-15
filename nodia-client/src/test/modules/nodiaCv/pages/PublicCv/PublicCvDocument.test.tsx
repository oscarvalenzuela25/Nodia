import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sileo } from "sileo";
import { afterEach, describe, expect, it, vi } from "vitest";
import PublicCvDocument from "../../../../../modules/nodiaCv/pages/PublicCv/PublicCvDocument";
import type { PublicCvContent } from "../../../../../modules/nodiaCv/infrastructure/publicCv";

vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const cv: PublicCvContent = {
  language: "en",
  available_languages: ["en"],
  template: "professional",
  markdown: "# QA",
  document: {
    language: "en",
    missing_contact: false,
    blocks: [
      { kind: "title", text: "QA" },
      { kind: "contact", text: "Santiago, Chile · qa@example.invalid · +56 9 1234 5678" },
      { kind: "contact", text: "https://www.linkedin.com/in/qa", url: "https://www.linkedin.com/in/qa" },
      { kind: "contact", text: "https://github.com/qa", url: "https://github.com/qa" },
      { kind: "contact", text: "Design portfolio", url: "https://example.invalid/portfolio" },
      { kind: "contact", text: "Invalid link", url: "javascript:alert(1)" },
    ],
  },
};

describe("PublicCvDocument contact details", () => {
  it("shows a list of contact methods with readable labels and preserves safe destinations", () => {
    render(<PublicCvDocument cv={cv} template={cv.template} />);

    const contact = within(screen.getByRole("list", { name: "Contact" }));
    expect(contact.getAllByRole("listitem")).toHaveLength(7);
    expect(contact.getByText("Santiago, Chile")).toBeVisible();
    expect(contact.getByRole("link", { name: "qa@example.invalid" })).toHaveAttribute("href", "mailto:qa@example.invalid");
    expect(contact.getByRole("link", { name: "+56 9 1234 5678" })).toHaveAttribute("href", "tel:+56912345678");
    for (const [name, href] of [
      ["LinkedIn", "https://www.linkedin.com/in/qa"],
      ["GitHub", "https://github.com/qa"],
      ["Design portfolio", "https://example.invalid/portfolio"],
    ]) {
      const link = contact.getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(contact.getByText("Invalid link").closest("a")).toBeNull();
  });

  it("copies the displayed contact value and reports permission failures", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<PublicCvDocument cv={cv} template={cv.template} />);

    const copyEmail = screen.getByRole("button", { name: "Copy email address" });
    const copyPhone = screen.getByRole("button", { name: "Copy phone number" });
    expect(copyEmail.closest("a")).toBeNull();
    fireEvent.click(copyEmail);
    await waitFor(() => expect(sileo.success).toHaveBeenCalledExactlyOnceWith({ title: "Copied to clipboard" }));
    expect(writeText).toHaveBeenNthCalledWith(1, "qa@example.invalid");
    fireEvent.click(copyPhone);
    await waitFor(() => expect(sileo.error).toHaveBeenCalledExactlyOnceWith({ title: "Could not copy to clipboard" }));
    expect(writeText).toHaveBeenNthCalledWith(2, "+56 9 1234 5678");
    expect(copyPhone).toBeEnabled();
  });

  it("opens a WhatsApp chat only for the matching public phone when enabled", () => {
    const { rerender } = render(<PublicCvDocument cv={cv} template={cv.template} />);
    expect(screen.queryByRole("link", { name: "Open WhatsApp" })).not.toBeInTheDocument();
    rerender(<PublicCvDocument cv={{ ...cv, whatsapp_phone: "+56987654321" }} template={cv.template} />);
    expect(screen.queryByRole("link", { name: "Open WhatsApp" })).not.toBeInTheDocument();
    rerender(<PublicCvDocument cv={{ ...cv, whatsapp_phone: "+56912345678" }} template={cv.template} />);
    const whatsapp = screen.getByRole("link", { name: "Open WhatsApp" });
    expect(whatsapp).toHaveAttribute("href", "https://wa.me/56912345678");
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
    expect(whatsapp.closest("li")).toHaveTextContent("+56 9 1234 5678");
  });
});
