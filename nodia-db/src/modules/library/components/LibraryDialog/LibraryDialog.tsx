import CloseOutlined from "@mui/icons-material/CloseOutlined";
import CreateNewFolderOutlined from "@mui/icons-material/CreateNewFolderOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import DriveFolderUploadOutlined from "@mui/icons-material/DriveFolderUploadOutlined";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, Skeleton as MuiSkeleton, Stack, TextField, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Skeleton } from "boneyard-js/react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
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
  folderFilename, FolderCreationError, isFolderPickerSupported, pickDiagramFolder,
  type FolderDiagramRepository, type FolderFileIssue,
} from "../../infrastructure/folderDiagramRepository";
import LibraryForm, { type LibraryFields } from "./LibraryForm";
import LibraryRows, { type LibraryRow, type RowAction } from "./LibraryRows";
import TransferReview from "./TransferReview";
import { FileInput, LibraryTools, NoticePanel } from "./styles";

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

type ListResult = {
  source: FolderDiagramRepository | typeof browserRepository;
  version: number;
  rows: LibraryRow[];
  issues: FolderFileIssue[];
  error?: StorageErrorCode;
};

interface LibraryDialogProps {
  intent: LibraryIntent;
  currentPath: string;
  onClose: () => void;
  onOpen: (location: DocumentLocation, fromCopy: boolean) => void;
  onChanged: (location: DocumentLocation, removed: boolean) => void;
}

function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export default function LibraryDialog({ intent, currentPath, onClose, onOpen, onChanged }: LibraryDialogProps) {
  const { t } = useTranslation("library");
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const motionReduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const dialogTitle = useId();
  const input = useRef<HTMLInputElement>(null);
  const actionInProgress = useRef(false);
  const [screen, setScreen] = useState<Screen>(intent);
  const [destination, setDestination] = useState<Destination>(
    intent.kind === "list" || intent.kind === "save_copy" ? intent.destination ?? "browser" : "browser",
  );
  const { folder, setFolder, error: rememberedError } = useFolder();
  const [search, setSearch] = useState("");
  const [version, setVersion] = useState(0);
  const [listResult, setListResult] = useState<ListResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StorageErrorCode | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [choices, setChoices] = useState<ReadonlyMap<string, ConflictChoice>>(new Map());
  const [receipt, setReceipt] = useState<RestoreReceipt | null>(null);
  const [replayed, setReplayed] = useState(false);
  const source = destination === "browser" ? browserRepository : folder;

  function revalidate() {
    setVersion((value) => value + 1);
  }

  useEffect(() => {
    if (!source || screen.kind !== "list") return;
    let current = true;
    const load = async () => {
      if (destination === "folder" && source === folder && folder) {
        const { documents, issues } = await folder.list();
        return {
          issues,
          rows: documents.map((summary): LibraryRow => ({
            location: { source: "folder", filename: summary.filename }, summary,
          })),
        };
      }
      const summaries = await browserRepository.list();
      return {
        issues: [],
        rows: summaries.map((summary): LibraryRow => ({
          location: { source: "browser", address: { kind: summary.kind, id: summary.id } }, summary,
        })),
      };
    };
    void load().then(
      (data) => { if (current) setListResult({ ...data, source, version }); },
      (failure: unknown) => {
        if (!current) return;
        setListResult((previous) => ({
          source, version, rows: previous?.source === source ? previous.rows : [],
          issues: previous?.source === source ? previous.issues : [], error: storageError(failure).code,
        }));
      },
    );
    return () => { current = false; };
  }, [destination, folder, screen.kind, source, version]);

  const list = listResult?.source === source ? listResult : null;
  const listError = list?.error ?? (destination === "folder" && !folder ? rememberedError?.code : null);
  const loading = Boolean(source && !list);
  const updating = Boolean(list && list.version !== version);
  const dial = (value: string) => t(`dialects.${value}`, { defaultValue: value });
  const filter = searchText(search.trim());
  const rows = (list?.rows ?? []).filter(({ location, summary }) => {
    const filename = location.source === "folder" ? location.filename : "";
    return searchText(`${summary.name} ${summary.database} ${dial(summary.database)} ${filename}`).includes(filter);
  });
  const supported = isFolderPickerSupported();
  const folderAccessError = destination === "folder" && listError === "permission";

  function openScreen(next: Screen) {
    setError(null);
    setWarning(null);
    setScreen(next);
  }

  function backToList() {
    openScreen({ kind: "list" });
  }

  const cancelForm = intent.kind === "list" || screen.kind === "rename" || screen.kind === "duplicate"
    ? backToList : onClose;

  async function perform(operation: () => Promise<void>) {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setBusy(true);
    setError(null);
    setWarning(null);
    try {
      await operation();
    } catch (failure) {
      const { code } = storageError(failure);
      if (failure instanceof FolderCreationError) {
        setWarning(t("folder_conflict_created", { name: failure.filename, filename: failure.filename }));
        revalidate();
      }
      if (code !== "cancelled") {
        setError(code);
        sileo.error(diagramNotice(t(`errors.${code}`)));
      }
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  }

  function connect() {
    void perform(async () => {
      const selected = await pickDiagramFolder();
      if (!selected) return;
      setFolder(selected);
      setDestination("folder");
      revalidate();
      try {
        await selected.remember();
        sileo.success(diagramNotice(t("folder_connected")));
      } catch {
        sileo.warning(diagramNotice(t("folder_session_only")));
      }
    });
  }

  async function permitWrite(target: Destination) {
    if (target !== "folder") return;
    if (await requireFolder(folder).requestPermission("readwrite") !== "granted") {
      throw new DiagramStorageError("permission");
    }
  }

  function authorizeRead() {
    void perform(async () => {
      if (await requireFolder(folder).requestPermission("read") !== "granted") {
        throw new DiagramStorageError("permission");
      }
      revalidate();
    });
  }

  async function readRow(row: LibraryRow) {
    const saved = await openDocument(row.location, folder);
    if (saved.revision !== row.summary.revision) throw new DiagramStorageError("conflict");
    return saved;
  }

  function handleRowAction(action: RowAction, row: LibraryRow) {
    if (action === "download") {
      void perform(async () => {
        downloadDiagram((await openDocument(row.location, folder)).document);
        sileo.success(diagramNotice(t("download_started")));
      });
      return;
    }
    openScreen({ kind: action, row });
  }

  function handleSubmit(fields: LibraryFields) {
    return perform(async () => {
      const target = screen.kind === "rename" ? screen.row.location.source : fields.destination;
      await permitWrite(target);
      if (screen.kind === "rename") {
        const { row } = screen;
        const current = await readRow(row);
        await saveDocument(row.location, folder, editedTitle(current.document, fields.name), current.revision);
        revalidate();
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
        await requireFolder(folder).create(filename, document);
        location = { source: "folder", filename };
      } else {
        await browserRepository.save(document, null);
        location = { source: "browser", address: { id, kind: document.kind } };
      }
      sileo.success(diagramNotice(t(screen.kind === "create_import" ? "imported" : screen.kind === "create" ? "created" : "copied")));
      onOpen(location, screen.kind === "save_copy");
    });
  }

  function handleRemove() {
    if (screen.kind === "remove_empty") {
      const { filename, revision } = screen;
      void perform(async () => {
        await permitWrite("folder");
        await requireFolder(folder).remove(filename, revision);
        revalidate();
        backToList();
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
      revalidate();
      backToList();
      onChanged(location, true);
      sileo.success(diagramNotice(t("removed")));
    });
  }

  function inspectTransfer(file: File) {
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
      revalidate();
      sileo.success(diagramNotice(t(result.replayed ? "restore_replayed" : "restore_completed")));
    });
  }

  function refreshTransfer() {
    if (screen.kind !== "review") return;
    const { transfer } = screen;
    void perform(async () => openScreen({ kind: "review", transfer, preview: await reviewTransfer(browserRepository, transfer) }));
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

  const title = screen.kind === "review" ? t(receipt ? "restore_report" : "review_title")
    : screen.kind === "list" ? t("library_title") : screen.kind === "remove_empty" ? t("remove_title") : t(`${screen.kind}_title`);

  const selected = screen.kind === "rename" || screen.kind === "duplicate" ? screen.row.summary
    : screen.kind === "save_copy" || screen.kind === "create_import" ? screen.document : null;
  const defaultName = screen.kind === "create_import" ? screen.document.name.trim().slice(0, 120)
    : screen.kind === "rename" ? selected?.name ?? ""
    : selected ? t("copy_name", { name: selected.name }) : "";

  return (
    <Dialog
      open className="nodia-library-dialog" fullScreen={mobile} fullWidth maxWidth="md" aria-labelledby={dialogTitle}
      onClose={() => { if (!busy) onClose(); }}
      transitionDuration={motionReduced ? 0 : undefined}
    >
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", px: 2 }}>
        <DialogTitle id={dialogTitle} component="h2" sx={{ overflowWrap: "anywhere", px: 1, minWidth: 0 }}>{title}</DialogTitle>
        {screen.kind === "list" && (
          <IconButton aria-label={t("close")} disabled={busy} onClick={onClose} sx={{ minWidth: 44, minHeight: 44 }}>
            <CloseOutlined aria-hidden />
          </IconButton>
        )}
      </Stack>
      {screen.kind === "list" && (
        <DialogContent dividers>
          <Stack spacing={2}>
            <LibraryTools>
              <Button variant={destination === "browser" ? "contained" : "outlined"} disabled={busy}
                aria-pressed={destination === "browser"} onClick={() => { setError(null); setDestination("browser"); }}>
                {t("browser")}
              </Button>
              {folder && (
                <Button variant={destination === "folder" ? "contained" : "outlined"} disabled={busy}
                  aria-pressed={destination === "folder"} onClick={() => { setError(null); setDestination("folder"); }}>
                  {t("folder")}
                </Button>
              )}
              {supported && <Button disabled={busy} onClick={connect} startIcon={<CreateNewFolderOutlined aria-hidden />}>
                {t(folder ? "change_folder" : "connect_folder")}
              </Button>}
            </LibraryTools>
            {!supported && <Typography variant="body2" color="text.secondary">{t("folder_unavailable")}</Typography>}
            {destination === "folder" && folder && (
              <Typography variant="body2" color="text.secondary">{t("folder_name", { name: folder.folderName })}</Typography>
            )}
            {(error || listError) && <Alert severity="error">{t(`errors.${error ?? listError}`)}</Alert>}
            {folderAccessError && folder && (
              <Button onClick={authorizeRead} disabled={busy} variant="outlined" sx={{ minHeight: 44 }}>{t("reauthorize_folder")}</Button>
            )}
            {listError && !folderAccessError && source && (
              <Button onClick={revalidate} disabled={busy || updating} sx={{ minHeight: 44 }}>{t("retry")}</Button>
            )}
            <LibraryTools>
              <Button variant="outlined" disabled={busy || !source || loading || updating || Boolean(listError)}
                onClick={() => openScreen({ kind: "create" })}>
                {t("create_title")}
              </Button>
              <Button disabled={busy} onClick={() => input.current?.click()} startIcon={<DriveFolderUploadOutlined aria-hidden />}>
                {t("import")}
              </Button>
              {destination === "browser" && (
                <Button disabled={busy || loading || updating || !list?.rows.length}
                  onClick={exportBackup} startIcon={<DownloadOutlined aria-hidden />}>
                  {t("export_backup")}
                </Button>
              )}
            </LibraryTools>
            <FileInput type="file" ref={input} accept=".zip,.json,.ddb,application/zip,application/json"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) inspectTransfer(file);
              }} />
            <TextField label={t("search")} size="small" value={search} disabled={busy || loading || updating}
              onChange={(event) => setSearch(event.target.value)} />
            {(busy || updating) && <LinearProgress aria-label={t("loading")} />}
            <Skeleton loading={loading} fallback={
              <Box aria-label={t("loading")} role="status"><MuiSkeleton variant="rounded" height={68} /></Box>
            }>
              {rows.length > 0 && <LibraryRows
                rows={rows} currentPath={currentPath} busy={busy || updating || Boolean(listError)}
                onOpen={(location) => onOpen(location, false)} onAction={handleRowAction}
              />}
              {!loading && !listError && !rows.length && (
                <NoticePanel>{t(filter ? "no_results" : destination === "browser" ? "empty_browser" : "empty_folder")}</NoticePanel>
              )}
            </Skeleton>
            {list?.issues.map(({ filename, code, empty, revision }) => (
              <Alert key={filename} severity="warning">
                <bdi>{filename}</bdi> · {t(`errors.${code}`)}
                {empty && revision && <Button disabled={busy || updating} sx={{ minHeight: 44 }}
                  onClick={() => openScreen({ kind: "remove_empty", filename, revision })}>{t("remove")}</Button>}
              </Alert>
            ))}
          </Stack>
        </DialogContent>
      )}
      {(screen.kind === "create" || screen.kind === "create_import" || screen.kind === "rename" || screen.kind === "duplicate" || screen.kind === "save_copy") && (
        <LibraryForm
          mode={screen.kind} initial={{ name: defaultName, database: selected?.database ?? "generic", destination, filename: "" }}
          folderAvailable={Boolean(folder)} busy={busy} error={error} warning={warning} onCancel={cancelForm} onSave={handleSubmit}
        />
      )}
      {(screen.kind === "remove" || screen.kind === "remove_empty") && (
        <>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Typography>{t("remove_description", { name: screen.kind === "remove" ? screen.row.summary.name : screen.filename })}</Typography>
              {error && <Alert severity="error">{t(`errors.${error}`)}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ flexWrap: "wrap", gap: 1, p: 2, "& .MuiButton-root": { minHeight: 44 } }}>
            <Button autoFocus onClick={backToList} disabled={busy}>{t("cancel")}</Button>
            <Button onClick={handleRemove} color="error" variant="contained" loading={busy}>{t("remove")}</Button>
          </DialogActions>
        </>
      )}
      {screen.kind === "review" && <TransferReview
        preview={screen.preview} choices={choices} receipt={receipt} replayed={replayed}
        busy={busy} error={error} onApply={applyTransfer} onRefresh={refreshTransfer} onBack={() => {
          setDestination("browser");
          backToList();
        }}
        onChoice={(path, choice) => setChoices((previous) => new Map(previous).set(path, choice))}
      />}
    </Dialog>
  );
}
