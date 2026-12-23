import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useBlocker, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import {
  documentName, editedTitle, openDocument, readAutosave, saveAutosave, saveDocument, useFolder,
  workspaceDocumentLocation,
} from "../../../library/application/documents";
import type { DiagramDocument } from "../../../library/domain/document";
import { DiagramStorageError, storageError, type StorageErrorCode } from "../../../library/domain/storage";
import { diagramNotice } from "../../../library/application/feedback";
import {
  acceptWorkspaceWrite, hasDiagramChanges, isWorkspaceDirty, openWorkspaceDraft, type WorkspaceDraft,
} from "./documentDraft";

type ResourceKind = "home" | "diagram" | "file" | "template";
type LoadResult = {
  key: object;
  result: { kind: "open"; value: WorkspaceDraft } | { kind: "error"; code: StorageErrorCode };
};

function nameForWrite(value: WorkspaceDraft): string | undefined {
  if (value.name === value.saved.document.name) return value.name;
  return documentName.safeParse(value.name).data;
}

export function useWorkspaceDocument(kind: ResourceKind, copying: boolean, hasInlineWriteFeedback?: () => boolean) {
  const { pathname } = useLocation();
  const { t } = useTranslation("library");
  const { folder, ready } = useFolder();
  const [reload, setReload] = useState(0);
  const [readResult, setReadResult] = useState<LoadResult>();
  const latest = useRef<LoadResult>(null);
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
  const nameValid = opened !== null && nameForWrite(opened) !== undefined;
  const dirty = Boolean(opened && isWorkspaceDirty(opened));
  const busy = pending === key;

  const publish = useCallback((next: LoadResult) => {
    latest.current = next;
    setReadResult(next);
  }, []);

  useEffect(() => {
    if (!resource || !canRead) return;
    let active = true;
    void Promise.resolve().then(() => openDocument(resource, folderForResource)).then(
      (saved) => {
        if (active) publish({ key, result: { kind: "open", value: openWorkspaceDraft(saved, crypto.randomUUID()) } });
      },
      (error: unknown) => {
        if (active) publish({ key, result: { kind: "error", code: storageError(error).code } });
      },
    );
    return () => {
      active = false;
      if (latest.current?.key === key) latest.current = null;
    };
  }, [resource, canRead, folderForResource, key, publish]);

  const currentDraft = useCallback(() => {
    const value = latest.current;
    return value?.key === key && value.result.kind === "open" ? value.result.value : null;
  }, [key]);

  const changeOpened = useCallback((update: (value: WorkspaceDraft) => WorkspaceDraft) => {
    const previous = currentDraft();
    if (!previous) return false;
    const value = update(previous);
    if (previous === value) return false;
    publish({ key, result: { kind: "open", value } });
    return true;
  }, [currentDraft, key, publish]);

  const replaceDiagram = useCallback((expected: DiagramDocument, next: DiagramDocument) => {
    if (expected.id !== next.id || expected.kind !== next.kind) return false;
    return changeOpened((value) => {
      if (value.diagram !== expected || expected === next) return value;
      return { ...value, diagram: next };
    });
  }, [changeOpened]);

  const flush = useCallback((quiet = false): Promise<boolean> => {
    if (write.current?.key === key) return write.current.promise;
    const attempt = currentDraft();
    if (!attempt || !resource || !isWorkspaceDirty(attempt)) return Promise.resolve(true);
    const name = nameForWrite(attempt);
    if (name === undefined) {
      changeOpened((value) => ({ ...value, nameError: true }));
      return Promise.resolve(false);
    }
    if (name === attempt.saved.document.name && !hasDiagramChanges(attempt)) {
      changeOpened((value) => ({ ...value, name, nameError: undefined }));
      return Promise.resolve(true);
    }
    if (quiet && attempt.writeError) {
      const previousError = attempt.writeError;
      if (previousError.dismissed) {
        changeOpened((value) => ({ ...value, writeError: { code: previousError.code } }));
      }
      return Promise.resolve(false);
    }
    const changed = editedTitle(attempt.diagram, name);
    setPending(key);
    const permission = !quiet && resource.source === "folder" && folderForResource
      ? folderForResource.requestPermission("readwrite")
      : Promise.resolve("granted");
    const promise = permission.then((state) => {
      if (state !== "granted") throw new DiagramStorageError("permission");
      return saveDocument(resource, folderForResource, changed, attempt.saved.revision);
    }).then(
      (saved) => {
        const active = changeOpened((value) => acceptWorkspaceWrite(value, attempt, saved));
        if (active && !quiet) sileo.success(diagramNotice(t("saved")));
        return active;
      },
      (error: unknown) => {
        const { code } = storageError(error);
        if (changeOpened((value) => ({ ...value, writeError: { code } })) && !hasInlineWriteFeedback?.()) {
          const message = code === "permission" && resource.source === "folder"
            ? t("file_write_permission")
            : t(`errors.${code}`);
          sileo.error(diagramNotice(message));
        }
        return false;
      },
    ).finally(() => {
      if (write.current?.key === key) write.current = null;
      setPending((current) => current === key ? undefined : current);
    });
    write.current = { key, promise };
    return promise;
  }, [key, currentDraft, resource, changeOpened, folderForResource, hasInlineWriteFeedback, t]);

  async function flushBeforeLeave({ requestWritePermission = false } = {}) {
    let value = currentDraft();
    let quiet = !requestWritePermission;
    while (value && isWorkspaceDirty(value)) {
      if (!await flush(quiet)) return false;
      quiet = true;
      value = currentDraft();
    }
    return true;
  }

  useEffect(() => {
    if (!autosave || copying || !dirty || busy || opened?.writeError || !nameValid) return;
    const timer = window.setTimeout(() => { void flush(true); }, 650);
    return () => window.clearTimeout(timer);
  }, [autosave, copying, dirty, busy, opened?.name, opened?.diagram, opened?.writeError, nameValid, flush]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (allowLeave.current?.from === currentLocation.pathname && allowLeave.current.to === nextLocation.pathname) {
      allowLeave.current = null;
      return false;
    }
    const value = currentDraft();
    return Boolean(value && isWorkspaceDirty(value)) && currentLocation.pathname !== nextLocation.pathname;
  });

  const flushBeforeNavigation = useEffectEvent(flushBeforeLeave);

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
    const value = currentDraft();
    if (!value) return null;
    if (!isWorkspaceDirty(value)) return value.saved.document;
    const name = nameForWrite(value);
    if (name === undefined) {
      changeOpened((previous) => ({ ...previous, nameError: true }));
      return null;
    }
    return editedTitle(value.diagram, name);
  }

  const writeError = opened?.writeError;

  return {
    resource, opened, dirty, busy, autosave, loading: Boolean(resource && !current),
    readError: current?.kind === "error" ? current.code : kind !== "home" && !resource ? "invalid" as const : null,
    writeNotice: dirty && !writeError?.dismissed ? writeError?.code : undefined,
    dismissWriteNotice: () => changeOpened((value) => {
      if (!writeError || value.writeError !== writeError) return value;
      return { ...value, writeError: { ...writeError, dismissed: true } };
    }),
    flush, flushBeforeLeave, draft, changeAutosave, replaceDiagram,
    changeName: (name: string) => changeOpened((value) => ({ ...value, name, nameError: undefined })),
    refresh: () => setReload((value) => value + 1),
    allowNextPath: (path: string) => { allowLeave.current = { from: pathname, to: path }; },
  };
}
