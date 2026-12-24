import { useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialTextField from "../../../../components/EditorialTextField";

interface InlineValueProps {
  id?: string;
  name: string;
  label?: string;
  value: string;
  readOnly: boolean;
  commit(next: string): boolean;
}

export default function InlineValue({ id, name, label, value, readOnly, commit }: InlineValueProps) {
  const { t } = useTranslation("editor");
  const [input, setInput] = useState<{ base: string; text: string; error?: boolean }>();
  const draft = input?.base === value ? input : undefined;

  function submit() {
    if (!draft) return;
    if (draft.text === value || commit(draft.text)) setInput(undefined);
    else setInput({ ...draft, error: true });
  }

  return (
    <EditorialTextField fullWidth size="small" id={id} label={label} value={draft?.text ?? value}
      error={draft?.error} helperText={draft?.error ? t("invalid_field") : undefined}
      slotProps={{ htmlInput: { "aria-label": name, readOnly, maxLength: 120, spellCheck: false, autoComplete: "off" } }}
      onChange={(event) => setInput({ base: value, text: event.target.value })}
      onBlur={() => { if (!readOnly && !draft?.error) submit(); }}
      onKeyDown={(event) => {
        if (readOnly || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
        if (event.key === "Enter" && !event.altKey && !event.ctrlKey && !event.metaKey) {
          event.preventDefault();
          submit();
        } else if (event.key === "Escape" && draft) {
          event.preventDefault();
          event.stopPropagation();
          setInput(undefined);
        }
      }} />
  );
}
