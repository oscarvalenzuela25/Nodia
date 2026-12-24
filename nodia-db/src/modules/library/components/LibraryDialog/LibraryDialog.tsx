import EditorialTextField from "../../../../components/EditorialTextField";
import ActionTooltip from "../../../../components/ActionTooltip";
import ActionIconButton from "../../../../components/ActionIconButton";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import DeleteOutlineOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import CreateNewFolderOutlined from "@mui/icons-material/CreateNewFolderOutlined";
import FolderOpenOutlined from "@mui/icons-material/FolderOpenOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import DriveFolderUploadOutlined from "@mui/icons-material/DriveFolderUploadOutlined";
import { Button, InputAdornment, LinearProgress, Skeleton as MuiSkeleton, Stack } from "@mui/material";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Skeleton } from "boneyard-js/react";
import { useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { ConfirmDialog, restoreDialogFocus } from "../../../../components/WorkspaceDialog";
import { followDrawerViewport } from "../../../../components/observeOverlayViewport";
import PanelTitle from "../../../../components/PanelTitle";
import {
  browserRepository, editedTitle, openDocument, requireFolder, saveDocument, useFolder,
  type Destination, type DocumentLocation,
} from "../../application/documents";
import { download, downloadDiagram } from "../../application/download";
import { diagramNotice } from "../../application/feedback";
import { restoreTransfer, reviewTransfer, type ConflictChoice, type TransferFile, type TransferPreview } from "../../application/transfer";
import { createEmptyDiagram, duplicateDiagramDocument, type DiagramDocument } from "../../domain/document";
import { DiagramStorageError, storageError, type RestoreReceipt, type StorageErrorCode } from "../../domain/storage";
import {
  folderFilename, FolderCreationError, isFolderPickerSupported, pickDiagramFolder, type FolderDiagramRepository,
} from "../../infrastructure/folderDiagramRepository";
import LibraryForm, { type LibraryFields } from "./LibraryForm";
import LibraryRows, { type LibraryRow, type RowAction } from "./LibraryRows";
import TransferReview from "./TransferReview";
import LibrarySection from "./LibrarySection";
import {
  DrawerActions, DrawerContent, DrawerHeader, DrawerTools, FileInput, LibraryDrawer,
  ListingAlert, ListingArea, NoticePanel, ProgressTrack,
} from "./styles";
import useLibraryListing from "./useLibraryListing";

export type LibraryIntent =
  | { kind: "list"; destination?: Destination }
  | { kind: "create" }
  | { kind: "create_import"; document: DiagramDocument; fromShare?: boolean }
  | { kind: "save_copy"; document: DiagramDocument; destination: Destination };

type Screen =
  | LibraryIntent
  | { kind: "rename"; row: LibraryRow }
  | { kind: "duplicate"; row: LibraryRow }
  | { kind: "remove"; row: LibraryRow }
  | { kind: "remove_empty"; filename: string; revision: string }
  | { kind: "review"; transfer: TransferFile; preview: TransferPreview };

interface LibraryDialogProps {
  intent: LibraryIntent;
  currentPath: string;
  onClose: () => void;
  onOpen: (location: DocumentLocation, fromCopy: boolean) => void;
  onChanged: (location: DocumentLocation, removed: boolean) => void;
}

function normalizeLibrarySearch(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function measureDrawerFooter(footer: HTMLElement | null) {
  if (!footer) return;
  const root = footer.ownerDocument.documentElement;
  const property = "--nodia-library-footer-size";
  let measured = 0;
  const publish = () => {
    const height = footer.offsetHeight;
    if (height !== measured) {
      root.style.setProperty(property, `${height}px`);
      measured = height;
    }
  };
  publish();
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : undefined;
  observer?.observe(footer);
  return () => {
    observer?.disconnect();
    root.style.removeProperty(property);
  };
}

export default function LibraryDialog({ intent, currentPath, onClose, onOpen, onChanged }: LibraryDialogProps) {
  const { t } = useTranslation("library");
  const motionReduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const dialogTitle = useId();
  const input = useRef<HTMLInputElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const screenTrigger = useRef<HTMLElement | null>(null);
  const restoreNotice = useRef<string | undefined>(undefined);
  const actionInProgress = useRef(false);
  const [screen, setScreen] = useState<Screen>(intent);
  const [destination, setDestination] = useState<Destination>(
    intent.kind === "list" || intent.kind === "save_copy" ? intent.destination ?? "browser" : "browser",
  );
  const { folder, setFolder, ready: folderReady, error: rememberedError } = useFolder();
  const [pickedFolder, setPickedFolder] = useState<FolderDiagramRepository | null>(null);
  const destinationFolder = pickedFolder ?? folder;
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<"action" | "folder" | null>(null);
  const busy = pending !== null;
  const [error, setError] = useState<StorageErrorCode | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [choices, setChoices] = useState<ReadonlyMap<string, ConflictChoice>>(new Map());
  const [receipt, setReceipt] = useState<RestoreReceipt | null>(null);
  const [replayed, setReplayed] = useState(false);
  const listOpen = intent.kind === "list";
  const browserListing = useLibraryListing(browserRepository, listOpen);
  const folderListing = useLibraryListing(folder, listOpen);
  const supported = isFolderPickerSupported();
  const folderError = folderListing.list?.error ?? (!folder ? rememberedError?.code : null);
  const filter = normalizeLibrarySearch(search.trim());
  const searching = Boolean(filter);
  const folderRows = folderListing.list?.rows;
  const browserRows = browserListing.list?.rows;
  const indexedRows = useMemo(() => {
    const index = (rows: LibraryRow[] | undefined) => searching ? rows?.map((row) => {
      const { location, summary } = row;
      const filename = location.source === "folder" ? location.filename : "";
      const engine = t(`dialects.${summary.database}`, { defaultValue: summary.database });
      return { row, text: normalizeLibrarySearch(`${summary.name} ${summary.database} ${engine} ${filename}`) };
    }) : undefined;
    return { empty_folder: index(folderRows), empty_browser: index(browserRows) };
  }, [browserRows, folderRows, searching, t]);

  function renderRows(listing: typeof browserListing, emptyKey: "empty_browser" | "empty_folder") {
    const { list, loading, updating } = listing;
    const allRows = list?.rows ?? [];
    const source = indexedRows[emptyKey];
    const rows = filter ? source?.filter(({ text }) => text.includes(filter)).map(({ row }) => row) ?? [] : allRows;
    return (
      <ListingArea>
        <ProgressTrack>
          {updating && <LinearProgress aria-label={t("refreshing")} />}
        </ProgressTrack>
        <Skeleton loading={loading} fallback={
          <MuiSkeleton variant="rounded" height={68} role="status" aria-label={t("loading")} />
        }>
          {rows.length > 0 && (
            <LibraryRows rows={rows} currentPath={currentPath} busy={busy || updating || Boolean(list?.error)}
              onOpen={(location) => onOpen(location, false)} onAction={handleRowAction} />
          )}
          {!loading && !list?.error && !rows.length && (
            <NoticePanel>{t(allRows.length ? "no_results" : emptyKey)}</NoticePanel>
          )}
        </Skeleton>
      </ListingArea>
    );
  }

  function revalidate(target: Destination) {
    if (target === "folder") folderListing.refresh();
    else browserListing.refresh();
  }

  function openScreen(next: Screen) {
    setError(null);
    setWarning(null);
    setPickedFolder(null);
    setScreen(next);
  }

  function backToList() {
    const trigger = screenTrigger.current;
    screenTrigger.current = null;
    openScreen({ kind: "list" });
    if (trigger) restoreDialogFocus(() => [trigger, searchInput.current, closeButton.current]);
  }

  const cancelForm = intent.kind === "list" || screen.kind === "rename" || screen.kind === "duplicate"
    ? backToList : onClose;

  async function perform(operation: () => Promise<void>, kind: "action" | "folder" = "action") {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setPending(kind);
    setError(null);
    setWarning(null);
    try {
      await operation();
    } catch (failure) {
      const { code } = storageError(failure);
      if (failure instanceof FolderCreationError) {
        setWarning(t("folder_conflict_created", { name: failure.filename, filename: failure.filename }));
        revalidate("folder");
      }
      if (code !== "cancelled") setError(code);
    } finally {
      actionInProgress.current = false;
      setPending(null);
    }
  }

  function connect() {
    void perform(async () => {
      const selected = await pickDiagramFolder();
      if (!selected) return;
      if (screen.kind === "list") await connectFolder(selected, true);
      else setPickedFolder(selected);
    }, "folder");
  }

  async function connectFolder(selected: FolderDiagramRepository, announce: boolean) {
    try {
      await selected.remember();
      if (announce) sileo.success(diagramNotice(t("folder_connected")));
    } catch {
      sileo.warning(diagramNotice(t("folder_session_only")));
    }
    setFolder(selected);
    setDestination("folder");
  }

  async function permitWrite(target: Destination, targetFolder = folder) {
    if (target !== "folder") return;
    if (await requireFolder(targetFolder).requestPermission("readwrite") !== "granted") {
      throw new DiagramStorageError("permission");
    }
  }

  function authorizeRead() {
    void perform(async () => {
      if (await requireFolder(folder).requestPermission("read") !== "granted") {
        throw new DiagramStorageError("permission");
      }
      revalidate("folder");
    });
  }

  async function readRow(row: LibraryRow) {
    const saved = await openDocument(row.location, folder);
    if (saved.revision !== row.summary.revision) throw new DiagramStorageError("conflict");
    return saved;
  }

  function handleRowAction(action: RowAction, row: LibraryRow, anchor: HTMLElement) {
    if (action === "download") {
      void perform(async () => {
        downloadDiagram((await openDocument(row.location, folder)).document);
        sileo.success(diagramNotice(t("download_started")));
      });
      return;
    }
    screenTrigger.current = anchor;
    openScreen({ kind: action, row });
  }

  function handleSubmit(fields: LibraryFields) {
    return perform(async () => {
      const target = screen.kind === "rename" ? screen.row.location.source : fields.destination;
      await permitWrite(target, screen.kind === "rename" ? folder : destinationFolder);
      if (screen.kind === "rename") {
        const { row } = screen;
        const current = await readRow(row);
        await saveDocument(row.location, folder, editedTitle(current.document, fields.name), current.revision);
        revalidate(target);
        onChanged(row.location, false);
        backToList();
        sileo.success(diagramNotice(t("renamed")));
        return;
      }

      let document: DiagramDocument;
      const id = crypto.randomUUID();
      const lastModified = new Date().toISOString();
      if (screen.kind === "create_import") {
        const original = duplicateDiagramDocument(screen.document, { id, name: fields.name, lastModified });
        document = { ...original, kind: "diagram", metadata: {
          lastModified, extras: original.metadata.extras,
          ...(screen.fromShare ? { loadedFromGistId: screen.document.metadata.loadedFromGistId } : {}),
        } };
      } else if (screen.kind === "duplicate" || screen.kind === "save_copy") {
        const original = screen.kind === "duplicate" ? (await readRow(screen.row)).document : screen.document;
        document = duplicateDiagramDocument(original, { id, name: fields.name, lastModified });
      } else {
        document = createEmptyDiagram({ id, name: fields.name, database: fields.database, lastModified });
      }
      let location: DocumentLocation;
      if (target === "folder") {
        const filename = fields.filename ? (/\.json$/i.test(fields.filename) ? fields.filename : `${fields.filename}.json`) : folderFilename(fields.name);
        await requireFolder(destinationFolder).create(filename, document);
        if (pickedFolder) await connectFolder(pickedFolder, false);
        location = { source: "folder", filename };
      } else {
        await browserRepository.save(document, null);
        location = { source: "browser", address: { id, kind: document.kind } };
      }
      sileo.success(diagramNotice(t(screen.kind === "create_import" ? "imported" : screen.kind === "create" ? "created" : "copied")));
      onOpen(location, screen.kind === "save_copy");
    });
  }

  function leaveRemoval(removed: boolean) {
    if (removed) screenTrigger.current = null;
    backToList();
    if (removed) restoreDialogFocus(() => [searchInput.current, closeButton.current]);
  }

  function handleRemove() {
    if (screen.kind === "remove_empty") {
      const { filename, revision } = screen;
      void perform(async () => {
        await permitWrite("folder");
        await requireFolder(folder).remove(filename, revision);
        revalidate("folder");
        leaveRemoval(true);
        sileo.success(diagramNotice(t("removed")));
      });
      return;
    }
    if (screen.kind !== "remove") return;
    const { location, summary } = screen.row;
    void perform(async () => {
      await permitWrite(location.source);
      if (location.source === "folder") await requireFolder(folder).remove(location.filename, summary.revision);
      else await browserRepository.remove(location.address, summary.revision);
      revalidate(location.source);
      leaveRemoval(true);
      onChanged(location, true);
      sileo.success(diagramNotice(t("removed")));
    });
  }

  function inspectTransfer(file: File) {
    if (restoreNotice.current !== undefined) {
      sileo.dismiss(restoreNotice.current);
      restoreNotice.current = undefined;
    }
    void perform(async () => {
      const { readTransferFile } = await import("../../legacy/backupArchive");
      const transfer = await readTransferFile(file);
      const preview = await reviewTransfer(browserRepository, transfer);
      setChoices(new Map());
      setReceipt(null);
      setReplayed(false);
      openScreen({ kind: "review", transfer, preview });
    });
  }

  function applyTransfer() {
    if (screen.kind !== "review") return;
    const { preview } = screen;
    void perform(async () => {
      const result = await restoreTransfer(browserRepository, preview, choices, (name) => t("copy_name", { name }));
      setReceipt(result.receipt);
      setReplayed(result.replayed);
      result.receipt.entries.forEach((entry) => {
        if (entry.address && entry.outcome === "replaced") onChanged({ source: "browser", address: entry.address }, false);
      });
      revalidate("browser");
    });
  }

  function leaveTransfer() {
    setDestination("browser");
    backToList();
    if (receipt && !replayed) restoreNotice.current = sileo.success(diagramNotice(t("restore_completed")));
  }

  function refreshTransfer() {
    if (screen.kind !== "review") return;
    const { transfer } = screen;
    void perform(async () => {
      const preview = await reviewTransfer(browserRepository, transfer);
      setChoices(new Map());
      openScreen({ kind: "review", transfer, preview });
    });
  }

  function exportBackup() {
    void perform(async () => {
      const { writeLegacyBackup } = await import("../../legacy/backupArchive");
      const documents = await browserRepository.readAll();
      if (!documents.length) throw new DiagramStorageError("not-found");
      const blob = await writeLegacyBackup(documents.map(({ document }) => document));
      download(blob, `nodia-db-${new Date().toISOString().slice(0, 10)}.zip`);
      sileo.success(diagramNotice(t("download_started")));
    });
  }

  const selected = screen.kind === "rename" || screen.kind === "duplicate" ? screen.row.summary
    : screen.kind === "save_copy" || screen.kind === "create_import" ? screen.document : null;
  const defaultName = screen.kind === "create_import" ? screen.document.name.trim().slice(0, 120)
    : screen.kind === "rename" ? selected?.name ?? ""
    : selected ? t("copy_name", { name: selected.name }) : "";

  return (
    <>
      {listOpen && <LibraryDrawer open anchor="right" className="nodia-library-dialog" hideBackdrop={screen.kind !== "list"}
          slotProps={{ paper: { "aria-labelledby": dialogTitle, ref: screen.kind === "list" ? followDrawerViewport : undefined } }}
          onClose={() => { if (!busy) onClose(); }}
          transitionDuration={motionReduced ? 0 : undefined}
        >
          <DrawerHeader>
            <PanelTitle id={dialogTitle}>
              <FolderOpenOutlined color="primary" aria-hidden />{t("library_title")}
            </PanelTitle>
            <ActionTooltip title={t("close")}>
              <ActionIconButton autoFocus ref={closeButton} aria-label={t("close")} disabled={busy} onClick={onClose}>
                <CloseOutlined aria-hidden />
              </ActionIconButton>
            </ActionTooltip>
          </DrawerHeader>
          <DrawerTools>
            <EditorialTextField type="search" size="small" label={t("search_placeholder")} value={search} disabled={busy} inputRef={searchInput}
              onChange={(event) => setSearch(event.target.value)} slotProps={{
                htmlInput: { "aria-description": t("search") },
                input: { startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" aria-hidden /></InputAdornment> },
              }} />
            <Button variant="contained" startIcon={<AddOutlined aria-hidden />} disabled={busy}
              onClick={(event) => {
                screenTrigger.current = event.currentTarget;
                openScreen({ kind: "create" });
              }}>{t("create_title")}</Button>
          </DrawerTools>
          <ProgressTrack>
            {busy && <LinearProgress aria-label={t("working")} />}
          </ProgressTrack>
          <DrawerContent data-overlay-scroll>
            <Stack spacing={1.5}>
              {error && screen.kind === "list" && error !== folderError && (
                <ListingAlert severity="error">{t(`errors.${error}`)}</ListingAlert>
              )}
              <LibrarySection title={t("folder")} icon={<FolderOpenOutlined fontSize="small" aria-hidden />}
                caption={folder?.folderName} count={folderListing.list?.error ? undefined : folderListing.list?.rows.length}
                busy={folderListing.loading || folderListing.updating}
                actions={folder && supported && (
                  <Stack direction="row">
                    <ActionTooltip title={t("refresh_folder")}>
                      <span>
                        <ActionIconButton aria-label={t("refresh_folder")}
                          disabled={busy || folderListing.loading || folderListing.updating || Boolean(folderError)}
                          onClick={folderListing.refresh} sx={{ minWidth: 44, minHeight: 44 }}>
                          <RefreshOutlined fontSize="small" aria-hidden />
                        </ActionIconButton>
                      </span>
                    </ActionTooltip>
                    <ActionTooltip title={t("change_folder")}>
                      <span>
                        <ActionIconButton aria-label={t("change_folder")} disabled={busy} onClick={connect}
                          sx={{ minWidth: 44, minHeight: 44 }}>
                          <CreateNewFolderOutlined fontSize="small" aria-hidden />
                        </ActionIconButton>
                      </span>
                    </ActionTooltip>
                  </Stack>
                )}>
                {folderError && (
                  <ListingAlert severity="error" action={folder && (
                    <Button color="inherit" onClick={folderError === "permission" ? authorizeRead : folderListing.refresh}
                      disabled={busy || folderListing.updating} sx={{ minHeight: 44 }}>
                      {t(folderError === "permission" ? "reauthorize_folder" : "retry")}
                    </Button>
                  )}>{t(`errors.${folderError}`)}</ListingAlert>
                )}
                {folder ? (
                  <>
                    {renderRows(folderListing, "empty_folder")}
                    {folderListing.list?.issues.map(({ filename, code, empty, revision }) => (
                      <ListingAlert key={filename} severity="warning">
                        <bdi>{filename}</bdi> · {t(`errors.${code}`)}
                        {empty && revision && (
                          <Button disabled={busy || folderListing.updating} sx={{ minHeight: 44 }}
                            onClick={(event) => {
                              screenTrigger.current = event.currentTarget;
                              openScreen({ kind: "remove_empty", filename, revision });
                            }}>{t("remove")}</Button>
                        )}
                      </ListingAlert>
                    ))}
                  </>
                ) : supported ? (
                  <Button variant="outlined" disabled={busy || !folderReady} onClick={connect}
                    startIcon={<CreateNewFolderOutlined aria-hidden />} sx={{ minHeight: 44 }}>
                    {t("connect_folder")}
                  </Button>
                ) : <NoticePanel>{t("folder_unavailable")}</NoticePanel>}
              </LibrarySection>
              <LibrarySection title={t("browser_storage")} icon={<LanguageOutlined fontSize="small" aria-hidden />}
                busy={browserListing.loading || browserListing.updating}
                count={browserListing.list?.error ? undefined : browserListing.list?.rows.length}
                actions={
                  <ActionTooltip title={t("refresh_browser")}>
                    <span>
                      <ActionIconButton aria-label={t("refresh_browser")} disabled={busy || browserListing.loading ||
                        browserListing.updating || Boolean(browserListing.list?.error)} onClick={browserListing.refresh}>
                        <RefreshOutlined fontSize="small" aria-hidden />
                      </ActionIconButton>
                    </span>
                  </ActionTooltip>
                }>
                {browserListing.list?.error && (
                  <ListingAlert severity="error" action={
                    <Button color="inherit" onClick={browserListing.refresh} disabled={busy || browserListing.updating} sx={{ minHeight: 44 }}>
                      {t("retry")}
                    </Button>
                  }>{t(`errors.${browserListing.list.error}`)}</ListingAlert>
                )}
                {renderRows(browserListing, "empty_browser")}
              </LibrarySection>
            </Stack>
          </DrawerContent>
          <DrawerActions ref={measureDrawerFooter} disableSpacing>
            <Button disabled={busy} onClick={(event) => {
              screenTrigger.current = event.currentTarget;
              input.current?.click();
            }} startIcon={<DriveFolderUploadOutlined aria-hidden />}>
              {t("import")}
            </Button>
            <Button disabled={busy || browserListing.loading || browserListing.updating || Boolean(browserListing.list?.error) ||
              !browserListing.list?.rows.length} onClick={exportBackup} startIcon={<DownloadOutlined aria-hidden />}>
              {t("export_backup")}
            </Button>
          </DrawerActions>
          <FileInput type="file" ref={input} accept=".zip,.json,.ddb,application/zip,application/json"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) inspectTransfer(file);
            }} />
      </LibraryDrawer>}
      {(screen.kind === "create" || screen.kind === "create_import" || screen.kind === "rename" || screen.kind === "duplicate" || screen.kind === "save_copy") && (
        <LibraryForm
          mode={screen.kind} initial={{ name: defaultName, database: selected?.database ?? "generic",
            destination: screen.kind === "duplicate" ? screen.row.location.source : destination, filename: "" }}
          folderName={destinationFolder?.folderName} folderReady={folderReady} connecting={pending === "folder"}
          onConnectFolder={supported ? connect : undefined}
          busy={busy} error={error} warning={warning} onCancel={cancelForm} onSave={handleSubmit}
        />
      )}
      {(screen.kind === "remove" || screen.kind === "remove_empty") && (
        <ConfirmDialog title={t("remove_title")} icon={<DeleteOutlineOutlined />} busy={busy}
          description={t("remove_description", { name: screen.kind === "remove" ? screen.row.summary.name : screen.filename })}
          cancelLabel={t("cancel")} confirmLabel={t("remove")} onCancel={() => leaveRemoval(false)}
          onConfirm={handleRemove} error={error ? t(`errors.${error}`) : undefined} />
      )}
      {screen.kind === "review" && <TransferReview
        preview={screen.preview} choices={choices} receipt={receipt} replayed={replayed}
        busy={busy} error={error} onApply={applyTransfer} onRefresh={refreshTransfer} onBack={leaveTransfer}
        onChoice={(path, choice) => setChoices((previous) => new Map(previous).set(path, choice))}
      />}
    </>
  );
}
