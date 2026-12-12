import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useBlocker, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import {
  documentName, editedTitle, openDocument, readAutosave, requireFolder, saveAutosave, saveDocument, useFolder,
  workspaceDocumentLocation,
} from "../../../library/application/documents";
import type { DiagramDocument } from "../../../library/domain/document";
import { DiagramStorageError, storageError, type SavedDocument, type StorageErrorCode } from "../../../library/domain/storage";
import { diagramNotice } from "../../../library/application/feedback";

type ResourceKind = "home" | "diagram" | "file" | "template";
type Opened = { saved: SavedDocument; name: string; writeError?: StorageErrorCode | "name" };
type LoadResult = {
  key: object;
  result: { kind: "open"; value: Opened } | { kind: "error"; code: StorageErrorCode };
};

export function useWorkspaceDocument(kind: ResourceKind, copying: boolean) {
  const { pathname } = useLocation();
  const { t } = useTranslation("library");
  const { folder, ready } = useFolder();
  const [reload, setReload] = useState(0);
  const [readResult, setReadResult] = useState<LoadResult>();
  const [pending, setPending] = useState<object>();
  const [autosave, setAutosave] = useState(readAutosave);
  const write = useRef<{ key: object; promise: Promise<boolean> }>(null);
  const allowLeave = useRef<{ from: string; to: string } | null>(null);
  const resource = useMemo(() => workspaceDocumentLocation(pathname, kind), [pathname, kind]);
  const folderForResource = kind === "file" ? folder : null;
  const canRead = kind !== "file" || ready;
  const key = useMemo(() => ({ resource, folderForResource, reload }), [resource, folderForResource, reload]);
  const current = readResult?.key === key ? readResult.result : null;
  const opened = current?.kind === "open" ? current.value : null;
  const nameValid = Boolean(opened && documentName.safeParse(opened.name).success);
  const dirty = Boolean(opened && opened.name !== opened.saved.document.name);
  const busy = pending === key;

  useEffect(() => {
    if (!resource || !canRead) return;
    let active = true;
    void Promise.resolve().then(() => openDocument(resource, folderForResource)).then(
      (saved) => {
        if (active) setReadResult({ key, result: { kind: "open", value: { saved, name: saved.document.name } } });
      },
      (error: unknown) => {
        if (active) setReadResult({ key, result: { kind: "error", code: storageError(error).code } });
      },
    );
    return () => { active = false; };
  }, [resource, canRead, folderForResource, key]);

  const changeOpened = useCallback((update: (value: Opened) => Opened) => {
    setReadResult((previous) => {
      if (previous?.key !== key || previous.result.kind !== "open") return previous;
      return { key, result: { kind: "open", value: update(previous.result.value) } };
    });
  }, [key]);

  const flush = useCallback((quiet = false): Promise<boolean> => {
    if (write.current?.key === key) return write.current.promise;
    if (!dirty || !opened || !resource) return Promise.resolve(true);
    const validName = documentName.safeParse(opened.name);
    if (!validName.success) {
      changeOpened((value) => ({ ...value, writeError: "name" }));
      return Promise.resolve(false);
    }
    if (validName.data === opened.saved.document.name) {
      changeOpened((value) => ({ ...value, name: validName.data, writeError: undefined }));
      return Promise.resolve(true);
    }
    const changed = editedTitle(opened.saved.document, validName.data);
    setPending(key);
    const permission = !quiet && resource.source === "folder"
      ? requireFolder(folderForResource).requestPermission("readwrite")
      : Promise.resolve("granted");
    const promise = permission.then((state) => {
      if (state !== "granted") throw new DiagramStorageError("permission");
      return saveDocument(resource, folderForResource, changed, opened.saved.revision);
    }).then(
      (saved) => {
        changeOpened(() => ({ saved, name: saved.document.name }));
        if (!quiet) sileo.success(diagramNotice(t("saved")));
        return true;
      },
      (error: unknown) => {
        const { code } = storageError(error);
        changeOpened((value) => ({ ...value, writeError: code }));
        sileo.error(diagramNotice(t(`errors.${code}`)));
        return false;
      },
    ).finally(() => {
      if (write.current?.key === key) write.current = null;
      setPending((current) => current === key ? undefined : current);
    });
    write.current = { key, promise };
    return promise;
  }, [key, dirty, opened, resource, changeOpened, folderForResource, t]);

  useEffect(() => {
    if (!autosave || copying || !dirty || busy || opened?.writeError || !nameValid) return;
    const timer = window.setTimeout(() => { void flush(true); }, 650);
    return () => window.clearTimeout(timer);
  }, [autosave, copying, dirty, busy, opened?.writeError, nameValid, flush]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (allowLeave.current?.from === currentLocation.pathname && allowLeave.current.to === nextLocation.pathname) {
      allowLeave.current = null;
      return false;
    }
    return (dirty || busy) && currentLocation.pathname !== nextLocation.pathname;
  });

  const flushBeforeNavigation = useEffectEvent(() => flush(true));

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let currentBlock = true;
    void Promise.resolve().then(async () => {
      if (!currentBlock) return;
      const saved = await flushBeforeNavigation();
      if (!currentBlock) return;
      if (saved) blocker.proceed();
      else blocker.reset();
    });
    return () => { currentBlock = false; };
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    function confirmLeave(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", confirmLeave);
    return () => window.removeEventListener("beforeunload", confirmLeave);
  }, [dirty]);

  function changeAutosave(enabled: boolean) {
    try {
      saveAutosave(enabled);
      setAutosave(enabled);
    } catch (error) {
      sileo.error(diagramNotice(t(`errors.${storageError(error).code}`)));
    }
  }

  function draft(): DiagramDocument | null {
    if (!opened) return null;
    if (!dirty) return opened.saved.document;
    const name = documentName.safeParse(opened.name);
    if (!name.success) {
      changeOpened((value) => ({ ...value, writeError: "name" }));
      return null;
    }
    return editedTitle(opened.saved.document, name.data);
  }

  return {
    resource, opened, dirty, busy, autosave, loading: Boolean(resource && !current),
    readError: current?.kind === "error" ? current.code : kind !== "home" && !resource ? "invalid" as const : null,
    flush, draft, changeAutosave,
    changeName: (name: string) => changeOpened((value) => ({ ...value, name, writeError: undefined })),
    refresh: () => setReload((value) => value + 1),
    allowNextPath: (path: string) => { allowLeave.current = { from: pathname, to: path }; },
  };
}
