import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CvOfferJsonInput, { useCvOfferJson } from "../../../../../modules/nodiaCv/components/CvOfferJsonInput";
import { cvOfferJsonFormat } from "../../../../../modules/nodiaCv/infrastructure/offerJson";
import i18n from "../../../../../translate";

const message = (key: string) => i18n.t(`nodiaCv:generation_offer_json.${key}`);
const offerSource = JSON.stringify({ title: "Platform engineer", company: "Example Co", technologies: ["React"], salary: 0 });

function FileForm() {
  const input = useCvOfferJson();
  return <CvOfferJsonInput id="offer-json" input={input} disabled={false} />;
}

function jsonFile(name: string, source = offerSource) {
  return Object.assign(new File([source], name, { type: "application/json" }), {
    text: vi.fn(async () => source),
  });
}

function deferredText() {
  let resolve!: (source: string) => void;
  const promise = new Promise<string>((done) => { resolve = done; });
  return { promise, resolve };
}

describe("CvOfferJsonInput", () => {
  it("keeps a valid file on hold until pasted text is cleared and restores focus on remove", async () => {
    const user = userEvent.setup();
    render(<FileForm />);

    await user.upload(screen.getByLabelText(message("file_native_label")), jsonFile("offer.json"));
    expect(await screen.findByText(message("file_ready"))).toBeVisible();
    expect(screen.getByText("0")).toBeVisible();

    const text = screen.getByRole("textbox", { name: message("paste") });
    await user.click(text);
    await user.paste("{");
    await user.tab();

    expect(screen.getByText(message("error.invalid_json"))).toBeVisible();
    expect(text).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(message("file_waiting"))).toBeVisible();
    expect(screen.getByRole("button", { name: message("file_replace") })).toBeDisabled();
    expect(screen.queryByText("0")).not.toBeInTheDocument();

    await user.clear(text);
    expect(screen.getByText(message("file_ready"))).toBeVisible();
    expect(screen.getByText("0")).toBeVisible();

    await user.click(screen.getByRole("button", { name: message("file_remove") }));
    expect(screen.queryByText("offer.json")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: message("file_choose") })).toHaveFocus();
  });

  it("accepts a dropped JSON file and preserves it when a multi-file drop is rejected", async () => {
    render(<FileForm />);
    const dropZone = screen.getByRole("group", { name: message("file_label") });
    fireEvent.drop(dropZone, { dataTransfer: { files: [jsonFile("role.json")] } });
    expect(await screen.findByText(message("file_ready"))).toBeVisible();

    const first = jsonFile("another.json");
    const second = jsonFile("second.json");
    fireEvent.drop(dropZone, { dataTransfer: { files: [first, second] } });
    expect(screen.getByText(message("error.file_type"))).toBeVisible();
    expect(screen.getByText("role.json")).toBeVisible();
    expect(first.text).not.toHaveBeenCalled();
    expect(second.text).not.toHaveBeenCalled();
  });

  it("shows the format for manual copy when clipboard access fails", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("Clipboard denied"));
    render(<FileForm />);

    await user.click(screen.getByRole("button", { name: message("copy") }));
    const format = screen.getByRole("textbox", { name: message("copy_fallback") });
    expect(writeText).toHaveBeenCalledExactlyOnceWith(cvOfferJsonFormat);
    expect(format).toHaveValue(cvOfferJsonFormat);
    expect(format).toHaveAttribute("readonly");
    expect(format).toHaveFocus();
    writeText.mockRestore();
  });

  it("ignores stale file reads after replacing a file or clearing inputs", async () => {
    const { result } = renderHook(() => useCvOfferJson());
    const originalText = deferredText();
    const original = Object.assign(new File([], "original.json"), { text: () => originalText.promise });
    act(() => { void result.current.selectFiles([original]); });
    expect(result.current.offer).toBeNull();

    await act(() => result.current.selectFiles([jsonFile("replacement.json")]));
    expect(result.current.offer?.vacancy_title).toBe("Platform engineer");
    await act(async () => { originalText.resolve(`{"title":"Old", "company":"Example Co", "technologies":["React"]}`); });
    expect(result.current.attachment?.name).toBe("replacement.json");

    const readAfterClear = deferredText();
    const slowFile = Object.assign(new File([], "slow.json"), { text: () => readAfterClear.promise });
    act(() => { void result.current.selectFiles([slowFile]); });
    act(() => result.current.clear());
    await act(async () => { readAfterClear.resolve(offerSource); });
    expect(result.current.hasInput).toBe(false);
    expect(result.current.offer).toBeNull();
  });
});
