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

function jsonFile(name: string, source: string | number[] = offerSource) {
  const bytes = typeof source === "string" ? new TextEncoder().encode(source) : Uint8Array.from(source);
  return Object.assign(new File([bytes], name, { type: "application/json" }), {
    arrayBuffer: vi.fn(async () => bytes.buffer),
  });
}

function deferredRead() {
  let resolve!: (bytes: ArrayBuffer) => void;
  const promise = new Promise<ArrayBuffer>((done) => { resolve = done; });
  return { promise, resolve: (source: string) => resolve(new TextEncoder().encode(source).buffer) };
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
    expect(first.arrayBuffer).not.toHaveBeenCalled();
    expect(second.arrayBuffer).not.toHaveBeenCalled();
  });

  it("keeps the ready attachment and shows the syntax error separately when a replacement fails", async () => {
    const user = userEvent.setup();
    render(<FileForm />);
    const chooser = screen.getByLabelText(message("file_native_label"));

    await user.upload(chooser, jsonFile("ready.json"));
    expect(await screen.findByText(message("file_ready"))).toBeVisible();

    await user.upload(chooser, jsonFile("invalid.json", "{"));
    expect(await screen.findByText(message("error.invalid_json"))).toBeVisible();
    expect(screen.getByText("ready.json")).toBeVisible();
    expect(screen.getByText(message("file_ready"))).toBeVisible();
    expect(screen.getByText("0")).toBeVisible();
  });

  it("rejects invalid UTF-8 rather than accepting altered text from a replacement", async () => {
    const { result } = renderHook(() => useCvOfferJson());
    await act(() => result.current.selectFiles([jsonFile("ready.json")]));
    const sourceStart = new TextEncoder().encode(offerSource.split("Example Co")[0]);
    const sourceEnd = new TextEncoder().encode(offerSource.split("Example Co")[1]);
    // A Windows-1252 e-acute would become a replacement character under forgiving decoding.
    const wrongEncoding = jsonFile("invalid.json", [...sourceStart, 0xe9, ...sourceEnd]);

    await act(() => result.current.selectFiles([wrongEncoding]));

    expect(result.current.fileRejection).toBe("invalid_encoding");
    expect(result.current.attachment?.name).toBe("ready.json");
    expect(result.current.offer?.vacancy_company).toBe("Example Co");
  });

  it("reports an unreadable replacement separately from invalid encoding", async () => {
    const { result } = renderHook(() => useCvOfferJson());
    await act(() => result.current.selectFiles([jsonFile("ready.json")]));
    const unreadable = jsonFile("unreadable.json");
    unreadable.arrayBuffer.mockRejectedValueOnce(new Error("Read failed"));

    await act(() => result.current.selectFiles([unreadable]));

    expect(result.current.fileRejection).toBe("unreadable");
    expect(result.current.attachment?.name).toBe("ready.json");
  });

  it("retains offer identity while checking a replacement and does not gate pasted text on that read", async () => {
    const { result } = renderHook(() => useCvOfferJson());
    await act(() => result.current.selectFiles([jsonFile("ready.json")]));
    const readyOffer = result.current.offer;
    const replacement = deferredRead();
    const slow = Object.assign(new File([], "replacement.json"), { arrayBuffer: () => replacement.promise });

    act(() => { void result.current.selectFiles([slow]); });
    expect(result.current.fileReading).toBe(true);
    expect(result.current.offer).toBe(readyOffer);

    act(() => result.current.changeText(offerSource.replace("Platform engineer", "Pasted role")));
    expect(result.current.fileReading).toBe(false);
    expect(result.current.offer?.vacancy_title).toBe("Pasted role");

    await act(async () => { replacement.resolve(offerSource.replace("Platform engineer", "New role")); });
    expect(result.current.offer?.vacancy_title).toBe("Pasted role");
    act(() => result.current.changeText(""));
    expect(result.current.offer?.vacancy_title).toBe("New role");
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
    const originalRead = deferredRead();
    const original = Object.assign(new File([], "original.json"), { arrayBuffer: () => originalRead.promise });
    act(() => { void result.current.selectFiles([original]); });
    expect(result.current.offer).toBeNull();

    await act(() => result.current.selectFiles([jsonFile("replacement.json")]));
    expect(result.current.offer?.vacancy_title).toBe("Platform engineer");
    await act(async () => { originalRead.resolve(`{"title":"Old", "company":"Example Co", "technologies":["React"]}`); });
    expect(result.current.attachment?.name).toBe("replacement.json");

    const readAfterClear = deferredRead();
    const slowFile = Object.assign(new File([], "slow.json"), { arrayBuffer: () => readAfterClear.promise });
    act(() => { void result.current.selectFiles([slowFile]); });
    act(() => result.current.clear());
    await act(async () => { readAfterClear.resolve(offerSource); });
    expect(result.current.hasInput).toBe(false);
    expect(result.current.offer).toBeNull();
  });
});
