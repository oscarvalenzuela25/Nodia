import { useEffect, useRef } from "react";
import type { FormEvent } from "react";

export function restoreEditorFocus(field: HTMLElement | null) {
  if (field?.isConnected && field.ownerDocument.activeElement?.contains(field)) field.focus();
}

export function useEditorSubmission(open: boolean, saving: boolean, onClose: () => void) {
  const inFlight = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const focusBeforeSave = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open && !saving) {
      restoreEditorFocus(focusBeforeSave.current);
      focusBeforeSave.current = null;
    }
  }, [open, saving]);

  const handleClose = () => {
    if (!saving && !inFlight.current) onClose();
  };

  const runSubmit = async (
    event: FormEvent<HTMLFormElement>,
    submit: (event: FormEvent<HTMLFormElement>) => Promise<void>,
    disabled: boolean,
  ) => {
    event.preventDefault();
    if (disabled || saving || inFlight.current) return;

    const form = event.currentTarget;
    const focus = form.ownerDocument.activeElement;
    if (focus instanceof HTMLElement && (form.contains(focus) || focus === submitButton.current)) {
      focusBeforeSave.current = focus;
    }
    inFlight.current = true;
    try {
      await submit(event);
    } finally {
      inFlight.current = false;
    }
  };

  return { submitButton, handleClose, runSubmit };
}
