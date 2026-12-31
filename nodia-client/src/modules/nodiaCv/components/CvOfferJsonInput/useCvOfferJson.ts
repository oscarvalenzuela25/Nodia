import { useEffect, useMemo, useRef, useState } from "react";
import { cvOfferJsonMaxBytes, parseCvOfferJson } from "../../infrastructure/offerJson";

type ParseResult = ReturnType<typeof parseCvOfferJson>;
type Attachment = { name: string } & (
  | { state: "reading" | "unreadable" }
  | { state: "parsed"; result: ParseResult }
);
type FileRejection = "file_type" | "too_large";

export function useCvOfferJson() {
  const [text, setText] = useState("");
  const [textTouched, setTextTouched] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [fileRejection, setFileRejection] = useState<FileRejection | null>(null);
  const readVersion = useRef(0);
  useEffect(() => () => { readVersion.current += 1; }, []);

  const hasPastedText = Boolean(text.trim());
  const parsedText = useMemo(() => hasPastedText ? parseCvOfferJson(text) : null, [hasPastedText, text]);
  const parsedFile = attachment?.state === "parsed" ? attachment.result : null;
  const preferred = hasPastedText ? parsedText : parsedFile;
  const ready = preferred?.success ? preferred : null;

  const changeText = (value: string) => {
    setText(value);
    if (!value.trim()) setTextTouched(false);
  };

  const selectFiles = async (files: File[]) => {
    if (hasPastedText || !files.length) return;
    const [file] = files;
    if (files.length !== 1 || !file.name.toLowerCase().endsWith(".json")) {
      setFileRejection("file_type");
      return;
    }
    if (file.size > cvOfferJsonMaxBytes) {
      setFileRejection("too_large");
      return;
    }

    const version = ++readVersion.current;
    setFileRejection(null);
    setAttachment({ name: file.name, state: "reading" });
    try {
      const source = await file.text();
      if (version !== readVersion.current) return;
      setAttachment({ name: file.name, state: "parsed", result: parseCvOfferJson(source) });
    } catch {
      if (version === readVersion.current) setAttachment({ name: file.name, state: "unreadable" });
    }
  };

  const removeFile = () => {
    readVersion.current += 1;
    setAttachment(null);
    setFileRejection(null);
  };

  const clear = () => {
    changeText("");
    removeFile();
  };

  return {
    text, hasPastedText, changeText, touchText: () => setTextTouched(hasPastedText),
    textError: textTouched && parsedText?.success === false ? parsedText.error : null,
    attachment, fileRejection, selectFiles, removeFile,
    ready, offer: ready?.offer ?? null,
    hasInput: Boolean(text || attachment || fileRejection), clear,
  };
}
