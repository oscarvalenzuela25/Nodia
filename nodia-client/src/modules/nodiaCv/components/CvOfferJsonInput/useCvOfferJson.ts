import { useEffect, useMemo, useRef, useState } from "react";
import { cvOfferJsonMaxBytes, parseCvOfferJson } from "../../infrastructure/offerJson";

type ParseResult = ReturnType<typeof parseCvOfferJson>;
type FileReadResult = ParseResult | { success: false; error: "unreadable" | "invalid_encoding" };
type FileRejection = Extract<FileReadResult, { success: false }>["error"] | "file_type";
type FileSelection = {
  attachment: { name: string; result: Extract<ParseResult, { success: true }> } | null;
  pendingName: string | null;
  fileRejection: FileRejection | null;
};

const emptyFileSelection: FileSelection = { attachment: null, pendingName: null, fileRejection: null };

async function readOfferFile(file: File): Promise<FileReadResult> {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return { success: false, error: "unreadable" };
  }

  let source: string;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { success: false, error: "invalid_encoding" };
  }
  return parseCvOfferJson(source);
}

export function useCvOfferJson() {
  const [text, setText] = useState("");
  const [textTouched, setTextTouched] = useState(false);
  const [{ attachment, pendingName, fileRejection }, setFileSelection] = useState(emptyFileSelection);
  const readVersion = useRef(0);
  useEffect(() => () => { readVersion.current += 1; }, []);

  const hasPastedText = Boolean(text.trim());
  const parsedText = useMemo(() => hasPastedText ? parseCvOfferJson(text) : null, [hasPastedText, text]);
  const preferred = hasPastedText ? parsedText : attachment?.result;
  const ready = preferred?.success ? preferred : null;

  const changeText = (value: string) => {
    setText(value);
    if (!value.trim()) setTextTouched(false);
  };

  const rejectFile = (error: FileRejection) => {
    setFileSelection((current) => ({ ...current, pendingName: null, fileRejection: error }));
  };

  const selectFiles = async (files: File[]) => {
    if (hasPastedText || !files.length) return;
    const version = ++readVersion.current;
    const [file] = files;
    if (files.length !== 1 || !file.name.toLowerCase().endsWith(".json")) {
      rejectFile("file_type");
      return;
    }
    if (file.size > cvOfferJsonMaxBytes) {
      rejectFile("too_large");
      return;
    }

    setFileSelection((current) => ({ ...current, pendingName: file.name, fileRejection: null }));
    const result = await readOfferFile(file);
    if (version !== readVersion.current) return;
    if (!result.success) {
      rejectFile(result.error);
      return;
    }
    setFileSelection({ attachment: { name: file.name, result }, pendingName: null, fileRejection: null });
  };

  const removeFile = () => {
    readVersion.current += 1;
    setFileSelection(emptyFileSelection);
  };

  const clear = () => {
    changeText("");
    removeFile();
  };

  return {
    text, hasPastedText, changeText, touchText: () => setTextTouched(hasPastedText),
    textError: textTouched && parsedText?.success === false ? parsedText.error : null,
    attachment, pendingName, fileRejection, selectFiles, removeFile,
    fileReading: !hasPastedText && pendingName !== null,
    ready, offer: ready?.offer ?? null,
    hasInput: Boolean(text || attachment || pendingName || fileRejection), clear,
  };
}
