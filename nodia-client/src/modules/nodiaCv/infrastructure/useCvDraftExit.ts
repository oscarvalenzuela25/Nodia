import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";

type DraftExitOptions = {
  unsaved: boolean;
  locked?: boolean;
  save: () => Promise<boolean | null>;
  retire: (saved: boolean) => void;
};

export function useCvDraftExit({ unsaved, locked = false, save, retire }: DraftExitOptions) {
  const [continueAction, setContinueAction] = useState<(() => void) | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const savingLock = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    locked || (unsaved && currentLocation.pathname !== nextLocation.pathname),
  );

  useEffect(() => {
    if (locked && blocker.state === "blocked") blocker.reset();
  }, [blocker, locked]);

  const shouldWarn = unsaved || locked;
  useEffect(() => {
    if (!shouldWarn) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [shouldWarn]);

  const request = (action: () => void) => {
    if (locked || savingLock.current || continueAction || blocker.state === "blocked") return;
    if (!unsaved) {
      action();
      return;
    }
    setSaveFailed(false);
    setContinueAction(() => action);
  };

  const keepEditing = () => {
    if (locked || savingLock.current) return;
    if (blocker.state === "blocked") blocker.reset();
    setContinueAction(null);
    setSaveFailed(false);
  };

  const finish = (saved: boolean) => {
    retire(saved || !unsaved);
    setContinueAction(null);
    setSaveFailed(false);
    if (blocker.state === "blocked") blocker.proceed();
    else continueAction?.();
  };

  const saveAndLeave = async () => {
    if (locked || savingLock.current) return;
    savingLock.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const result = await save();
      if (result === true) finish(true);
      if (result === false) setSaveFailed(true);
    } catch {
      setSaveFailed(true);
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  };

  return {
    open: !locked && (Boolean(continueAction) || blocker.state === "blocked"),
    request,
    saving,
    saveFailed,
    keepEditing,
    saveAndLeave,
    discard: () => {
      if (!locked && !savingLock.current) finish(false);
    },
  };
}
