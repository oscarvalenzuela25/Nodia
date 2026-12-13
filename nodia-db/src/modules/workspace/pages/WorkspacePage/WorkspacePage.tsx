import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { createPortal } from "react-dom";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from "react-router";
import { sileo } from "sileo";
import EditorWorkbench from "../../../editor/components/EditorWorkbench";
import DeferredFormatDialog from "../../../formats/components/DeferredFormatDialog";
import WorkspaceTour from "../../../editor/components/WorkspaceTour/WorkspaceTour";
import { pathForDocument, restoreFolderConnection, useFolder, type DocumentLocation } from "../../../library/application/documents";
import { downloadDiagram } from "../../../library/application/download";
import { diagramNotice } from "../../../library/application/feedback";
import LibraryDialog, { type LibraryIntent } from "../../../library/components/LibraryDialog";
import { getSurfaceVisibility, isPresenting } from "../../../../routes/workspacePresentation";
import PresentationMenu from "./PresentationMenu";
import WorkspaceWelcome from "./WorkspaceWelcome";
import SharedDiagram from "../../../legacyShare/SharedDiagram";
import OfflineTools from "../../offline/OfflineTools";
import { Canvas, CanvasActions, CanvasContent, CanvasSymbol, DocumentBar, PanelActions, WorkspaceFrame } from "./styles";
import { useWorkspaceDocument } from "./useWorkspaceDocument";

const titles = {
  home: "workspace_title",
  diagram: "diagram_title",
  file: "file_title",
  template: "template_title",
} as const;

export type WorkspacePageProps = { kind: keyof typeof titles };

export default function WorkspacePage({ kind }: WorkspacePageProps) {
  const { t } = useTranslation(["workspace", "library", "editor"]);
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [search] = useSearchParams();
  const headerActions = useOutletContext<HTMLDivElement | null>();
  const location = useLocation();
  const navigate = useNavigate();
  const folder = useFolder((value) => value.folder);
  const [library, setLibrary] = useState<LibraryIntent | null>(null);
  const storage = useWorkspaceDocument(kind, library?.kind === "save_copy");
  const [discard, setDiscard] = useState(false);
  const [detailsFor, setDetailsFor] = useState<string | null>(null);
  const [tour, setTour] = useState(false);
  const [importing, setImporting] = useState(false);
  const canvasTitleId = useId();
  const tourButton = useRef<HTMLButtonElement>(null);
  const discardTitleId = useId();
  const detailsTitleId = useId();

  useEffect(() => { void restoreFolderConnection(); }, []);

  const resource = storage.resource;
  const active = storage.opened;
  const detailsOpen = detailsFor !== null && active?.session === detailsFor;
  const presenting = isPresenting(search);
  const showPanels = getSurfaceVisibility(search, "sidebar") === "visible";
  const showTools = getSurfaceVisibility(search, "toolbar") === "visible";
  const sharing = kind === "home" && search.has("shareId");
  const welcoming = kind === "home" && !sharing;
  const step = Number(search.get("tour_step"));
  const initialTourStep = Number.isInteger(step) && step >= 1 && step <= 3 ? step : undefined;

  function openLibrary(intent: LibraryIntent) {
    void storage.flushBeforeLeave().then((saved) => {
      if (!saved) return;
      setTour(false);
      setLibrary(intent);
    });
  }

  function openImport() {
    setTour(false);
    setImporting(true);
  }

  function closeLibrary() {
    setLibrary(null);
    if (storage.readError === "permission") storage.refresh();
  }

  function openStored(target: DocumentLocation, fromCopy: boolean) {
    const pathname = pathForDocument(target);
    setLibrary(null);
    if (pathname === location.pathname) {
      storage.refresh();
      return;
    }
    if (fromCopy) storage.allowNextPath(pathname);
    const nextSearch = new URLSearchParams(search);
    nextSearch.delete("shareId");
    void navigate({ pathname, search: nextSearch.toString() });
  }

  function onLibraryChanged(target: DocumentLocation, removed: boolean) {
    if (pathForDocument(target) !== location.pathname) return;
    if (!removed) {
      storage.refresh();
      return;
    }
    setLibrary(null);
    void navigate({ pathname: "/", search: location.search }, { replace: true });
  }

  function openSaveAs() {
    const document = storage.draft();
    if (document) {
      setDetailsFor(null);
      setLibrary({ kind: "save_copy", document, destination: resource?.source ?? "browser" });
    }
  }

  function exportActive() {
    const document = storage.draft();
    if (!document) return;
    try {
      downloadDiagram(document);
      sileo.success(diagramNotice(t("library:download_started")));
    } catch {
      sileo.error(diagramNotice(t("library:errors.io")));
    }
  }

  const libraryButton = showPanels && showTools && (
    <Button variant="contained" startIcon={<FolderOutlined aria-hidden />} data-tour-target="library"
      aria-haspopup="dialog" aria-expanded={Boolean(library)} aria-label={t("library:library_title")}
      title={t("library:library_title")} disabled={storage.busy}
      onClick={() => openLibrary({ kind: "list", destination: resource?.source })}
      sx={{ minHeight: 44, whiteSpace: "nowrap", px: 1.75, boxShadow: "none", ...(headerActions && {
        minWidth: { xs: 44, sm: 64 },
        px: { xs: 0, sm: 1.75 },
        "& .MuiButton-startIcon": { mx: { xs: 0, sm: 1 } },
      }) }}>
      <Box component="span" sx={{ display: headerActions ? { xs: "none", sm: "inline" } : "inline" }}>
        {t("library:library_title")}
      </Box>
    </Button>
  );

  return (
    <WorkspaceFrame data-document={Boolean(active)}>
      {headerActions ? createPortal(libraryButton, headerActions)
        : getSurfaceVisibility(search, "header") !== "visible" && libraryButton && (
          <PanelActions role="group" aria-label={t("workspace_panels")}>{libraryButton}</PanelActions>
        )}
      {import.meta.env.PROD && <OfflineTools showFailure={showTools} />}
      {active ? (
        <>
          {!presenting && <DocumentBar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography component="h1" variant="h6" noWrap title={active.saved.document.name} sx={{ fontWeight: 700 }}>
                <bdi>{active.saved.document.name}</bdi>
              </Typography>
              <Typography component="div" variant="body2" color="text.secondary">
                {t(`library:dialects.${active.diagram.database}`, { defaultValue: active.diagram.database })} · {t("library:tables", { count: active.diagram.content.tables.length })} · {t("library:relationships", { count: active.diagram.content.relationships.length })}
                {showTools && <> · <span role="status">{t(storage.busy ? "library:saving" : storage.dirty ? "library:unsaved" : "library:saved")}</span></>}
              </Typography>
            </Box>
            {showTools && <>
              <Tooltip title={t("library:save")}>
                <span>
                  <IconButton aria-label={t("library:save")} disabled={storage.busy || !storage.dirty}
                    onClick={() => { void storage.flush(); }}><SaveOutlined /></IconButton>
                </span>
              </Tooltip>
              <Tooltip title={t("document_details")}>
                <IconButton aria-label={t("document_details")} aria-haspopup="dialog" onClick={() => setDetailsFor(active.session)}>
                  <TuneOutlined />
                </IconButton>
              </Tooltip>
            </>}
          </DocumentBar>}
          {showTools && active.writeError && active.writeError !== "name" && (
            <Alert severity="error" action={active.writeError === "conflict" ? (
              <Button onClick={() => setDiscard(true)} disabled={storage.busy}>{t("library:discard_reload")}</Button>
            ) : undefined}>{t(`library:errors.${active.writeError}`)}</Alert>
          )}
          <EditorWorkbench key={active.session} document={active.diagram} exportName={active.name}
            draftKey={JSON.stringify([location.pathname, active.diagram.id, resource?.source === "folder" ? folder?.folderName : null])}
            showToolbar={showTools} showSidebar={showPanels} presenting={presenting} navigationModal={Boolean(library || discard || detailsOpen)}
            initialTourStep={initialTourStep} presentation={<PresentationMenu canPresent />}
            onChange={storage.replaceDiagram} onSave={() => { void storage.flush(); }} />
          <Dialog open={detailsOpen} onClose={() => setDetailsFor(null)} aria-labelledby={detailsTitleId}
            transitionDuration={reduceMotion ? 0 : undefined} fullWidth maxWidth="sm">
            <Box component="form" noValidate onSubmit={(event) => { event.preventDefault(); void storage.flush(); }}>
              <DialogTitle id={detailsTitleId}>{t("document_details")}</DialogTitle>
              <DialogContent>
                <Stack spacing={1.5} sx={{ pt: 0.5 }}>
                  <TextField label={t("library:name")} value={active.name} size="small" disabled={storage.busy} required
                    onChange={(event) => storage.changeName(event.target.value)} error={active.writeError === "name"}
                    helperText={active.writeError === "name" ? t("library:name_error") : undefined}
                    slotProps={{ htmlInput: { maxLength: 120 } }} />
                  {resource?.source === "folder" && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {t("file_name")} · <bdi>{resource.filename}</bdi>
                  </Typography>}
                  <FormControlLabel sx={{ minHeight: 44, alignSelf: "flex-start", m: 0 }} label={t("library:autosave")}
                    control={<Switch checked={storage.autosave} disabled={storage.busy} onChange={(_, checked) => storage.changeAutosave(checked)} />} />
                  {active.writeError && active.writeError !== "name" && <Alert severity="error">{t(`library:errors.${active.writeError}`)}</Alert>}
                </Stack>
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2 }}>
                <PanelActions>
                  <Button type="submit" variant="contained" disabled={!storage.dirty} loading={storage.busy}>{t("library:save")}</Button>
                  <Button disabled={storage.busy} onClick={openSaveAs}>{t("library:save_copy_title")}</Button>
                  <Button disabled={storage.busy} onClick={exportActive}>{t("library:download")}</Button>
                  <Button onClick={() => setDetailsFor(null)}>{t("editor:close")}</Button>
                </PanelActions>
              </DialogActions>
            </Box>
          </Dialog>
        </>
      ) : (
        <Canvas data-workspace-grid="" aria-labelledby={canvasTitleId}>
          <CanvasActions><PresentationMenu /></CanvasActions>
          {welcoming ? (
            <WorkspaceWelcome titleId={canvasTitleId} showTools={showTools} tourButton={tourButton}
              onCreate={() => openLibrary({ kind: "create" })} onImport={openImport} onTour={() => setTour(true)} />
          ) : (
            <CanvasContent>
              <CanvasSymbol aria-hidden><AccountTreeOutlined fontSize="large" /></CanvasSymbol>
              <Typography component="h1" variant="h4" id={canvasTitleId}>{t(sharing ? "share.title" : titles[kind])}</Typography>
              {sharing && <SharedDiagram key={location.search} search={location.search} onImport={openImport}
                onCopy={(document) => setLibrary({ kind: "create_import", document, fromShare: true })} />}
              {storage.loading && <Typography role="status" color="text.secondary">{t("library:loading_document")}</Typography>}
              {storage.readError && (
                <Stack spacing={1} sx={{ width: "100%" }}>
                  <Alert severity="error">{t(`library:errors.${storage.readError}`)}</Alert>
                  {storage.readError === "permission" && resource?.source === "folder" ? (
                    <Button variant="outlined" sx={{ minHeight: 44 }} onClick={() => openLibrary({ kind: "list", destination: "folder" })}>
                      {t("library:folder_access")}
                    </Button>
                  ) : storage.readError !== "invalid" && (
                    <Button variant="outlined" sx={{ minHeight: 44 }} onClick={storage.refresh}>{t("library:retry")}</Button>
                  )}
                  <Button component={Link} to="/" sx={{ minHeight: 44 }}>{t("back_to_workspace")}</Button>
                </Stack>
              )}
            </CanvasContent>
          )}
        </Canvas>
      )}
      {welcoming && tour && showTools && !library && !importing && (
        <WorkspaceTour surface="welcome" initialStep={initialTourStep} returnFocus={tourButton} onClose={() => setTour(false)} />
      )}
      {kind === "home" && importing && <DeferredFormatDialog kind="import" onClose={() => setImporting(false)}
        onApply={(document) => {
          setImporting(false);
          setLibrary({ kind: "create_import", document });
          return true;
        }} />}
      {library && (
        <LibraryDialog intent={library} currentPath={location.pathname} onClose={closeLibrary}
          onChanged={onLibraryChanged} onOpen={openStored} />
      )}
      <Dialog open={discard} onClose={() => setDiscard(false)} aria-labelledby={discardTitleId}
        transitionDuration={reduceMotion ? 0 : undefined}>
        <DialogTitle id={discardTitleId}>{t("library:discard_title")}</DialogTitle>
        <DialogContent>{t("library:discard_description")}</DialogContent>
        <DialogActions sx={{ p: 2, flexWrap: "wrap", "& .MuiButton-root": { minHeight: 44 } }}>
          <Button autoFocus onClick={() => setDiscard(false)}>{t("library:discard_cancel")}</Button>
          <Button color="error" onClick={() => { setDiscard(false); storage.refresh(); }}>{t("library:discard_confirm")}</Button>
        </DialogActions>
      </Dialog>
    </WorkspaceFrame>
  );
}
