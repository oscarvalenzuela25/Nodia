import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import RestoreOutlined from "@mui/icons-material/RestoreOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from "react-router";
import { sileo } from "sileo";
import EditorialAlert from "../../../../components/EditorialAlert";
import { EditorialSwitch } from "../../../../components/EditorialBooleanControls";
import EditorialTextField from "../../../../components/EditorialTextField";
import PanelTitle from "../../../../components/PanelTitle";
import { ConfirmDialog, DialogSection, restoreDialogFocus, WorkspaceDialog } from "../../../../components/WorkspaceDialog";
import { WorkspaceGrid } from "../../../../components/WorkspaceGrid/styles";
import type { WorkspaceHeaderSlots } from "../../../../layouts/WorkspaceLayout";
import EditorWorkbench from "../../../editor/components/EditorWorkbench";
import DeferredFormatDialog from "../../../formats/components/DeferredFormatDialog";
import WorkspaceTour from "../../../editor/components/WorkspaceTour/WorkspaceTour";
import { pathForDocument, restoreFolderConnection, useFolder, type DocumentLocation } from "../../../library/application/documents";
import { downloadDiagram } from "../../../library/application/download";
import { diagramNotice } from "../../../library/application/feedback";
import LibraryDialog, { type LibraryIntent } from "../../../library/components/LibraryDialog";
import { getSurfaceVisibility, isPresenting } from "../../../../routes/workspacePresentation";
import PresentationMenu from "./PresentationMenu";
import WorkspaceDocumentHeader from "./WorkspaceDocumentHeader";
import WorkspaceWelcome from "./WorkspaceWelcome";
import WorkspaceWriteAlert from "./WorkspaceWriteAlert";
import SharedDiagram from "../../../legacyShare/SharedDiagram";
import OfflineTools from "../../offline/OfflineTools";
import { Canvas, CanvasContent, CanvasHeading, CanvasSymbol, PanelActions, WorkspaceActions, WorkspaceFrame } from "./styles";
import { useWorkspaceDocument } from "./useWorkspaceDocument";
import { canStartAutomaticTour, markWelcomeTourSeen, useWelcomeTour } from "./useWelcomeTour";

const titles = {
  home: "workspace_title",
  diagram: "diagram_title",
  file: "file_title",
  template: "template_title",
} as const;

export type WorkspacePageProps = { kind: keyof typeof titles };

export default function WorkspacePage({ kind }: WorkspacePageProps) {
  const { t } = useTranslation(["workspace", "library", "editor"]);
  const [search] = useSearchParams();
  const header = useOutletContext<WorkspaceHeaderSlots | null>();
  const headerActions = header?.actions;
  const headerDocument = header?.document;
  const location = useLocation();
  const navigate = useNavigate();
  const { folder, ready: folderReady, error: folderError } = useFolder();
  const [library, setLibrary] = useState<LibraryIntent | null>(null);
  const writeNoticeSlot = useRef<HTMLDivElement>(null);
  const hasInlineWriteFeedback = useCallback(() => {
    const slot = writeNoticeSlot.current;
    return Boolean(slot?.isConnected && !slot.closest("[hidden], [inert], [aria-hidden='true']"));
  }, []);
  const storage = useWorkspaceDocument(kind, library?.kind === "save_copy", hasInlineWriteFeedback);
  const [discard, setDiscard] = useState(false);
  const [detailsFor, setDetailsFor] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [gridHost, setGridHost] = useState<HTMLDivElement | null>(null);
  const canvasTitleId = useId();
  const tourButton = useRef<HTMLButtonElement>(null);
  const libraryTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => { void restoreFolderConnection(); }, []);

  const resource = storage.resource;
  const active = storage.opened;
  const detailsOpen = detailsFor !== null && active?.session === detailsFor;
  const presenting = isPresenting(search);
  const headerHidden = getSurfaceVisibility(search, "header") !== "visible";
  const welcomeView = !active && (presenting || (headerHidden && (
    getSurfaceVisibility(search, "sidebar") !== "forced" || getSurfaceVisibility(search, "toolbar") !== "forced"
  )));
  const showPanels = getSurfaceVisibility(search, "sidebar") === "visible";
  const showTools = getSurfaceVisibility(search, "toolbar") === "visible";
  const sharing = kind === "home" && search.has("shareId");
  const welcoming = kind === "home" && !sharing;
  const welcomesTour = welcoming && showTools && !library && !importing;
  const tour = useWelcomeTour(welcomesTour && showPanels && !headerHidden && Boolean(headerActions) &&
    folderReady && !folder && !folderError);
  const step = Number(search.get("tour_step"));
  const initialTourStep = Number.isInteger(step) && step >= 1 && step <= 3 ? step : undefined;

  function openLibrary(intent: LibraryIntent) {
    tour.close();
    void storage.flushBeforeLeave({ requestWritePermission: intent.kind === "create" }).then((saved) => {
      if (!saved) return;
      setLibrary(intent);
    });
  }

  function openImport() {
    tour.close();
    setImporting(true);
  }

  function closeLibrary() {
    setLibrary(null);
    if (library?.kind === "list") restoreDialogFocus(() => [libraryTrigger.current]);
    if (storage.readError === "permission") storage.refresh();
  }

  function openStored(target: DocumentLocation, fromCopy: boolean) {
    const pathname = pathForDocument(target);
    if (pathname === location.pathname) {
      closeLibrary();
      if (!active && storage.readError !== "permission") storage.refresh();
      return;
    }
    setLibrary(null);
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
    restoreDialogFocus(() => [libraryTrigger.current]);
  }

  function openSaveAs() {
    const document = storage.draft();
    if (document) {
      setDetailsFor(null);
      setLibrary({ kind: "save_copy", document, destination: resource?.source ?? "browser" });
    }
  }

  function saveActive() {
    void storage.flush();
  }

  function askDiscard() {
    setDiscard(true);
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
    <Button variant="contained" ref={libraryTrigger} startIcon={<FolderOutlined aria-hidden />} data-tour-target="library"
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
  const saveStatus = showTools ? (storage.busy ? "saving" : storage.dirty ? "unsaved" : "saved") : undefined;
  const writeAlert = (
    <div ref={writeNoticeSlot} style={{ display: "contents" }}>
      <WorkspaceWriteAlert error={storage.writeNotice} folder={resource?.source === "folder"}
        busy={storage.busy} onDismiss={storage.dismissWriteNotice} onSave={saveActive}
        onDownload={exportActive} onReload={askDiscard} />
    </div>
  );

  return (
    <>
      <WorkspaceGrid ref={setGridHost} data-welcome={!active} aria-hidden />
      <WorkspaceFrame data-document={Boolean(active)}>
        {active && !presenting && headerDocument && createPortal(
          <WorkspaceDocumentHeader key={active.session} active={active} saveStatus={saveStatus} />,
          headerDocument,
        )}
        {headerActions ? createPortal(libraryButton, headerActions)
          : headerHidden && (libraryButton || welcomeView) && (
            <WorkspaceActions role="group" aria-label={t("workspace_panels")}>
              {libraryButton}
              {welcomeView && <PresentationMenu />}
            </WorkspaceActions>
          )}
        {import.meta.env.PROD && <OfflineTools showFailure={showTools} />}
        {active ? (
          <>
            {showTools && !detailsOpen && writeAlert}
            <EditorWorkbench key={active.session} document={active.diagram} exportName={active.name}
              draftKey={JSON.stringify([location.pathname, active.diagram.id, resource?.source === "folder" ? folder?.folderName : null])}
              showToolbar={showTools} showSidebar={showPanels} presenting={presenting} navigationModal={Boolean(library || discard || detailsOpen)}
              initialTourStep={initialTourStep} gridHost={gridHost} presentation={<PresentationMenu canPresent floating />}
              documentActions={{
                canSave: storage.dirty, busy: storage.busy, onCreate: () => openLibrary({ kind: "create" }), onSaveAs: openSaveAs,
                onDownload: exportActive, onDetails: () => setDetailsFor(active.session),
              }}
              onChange={storage.replaceDiagram} onSave={saveActive} />
            <WorkspaceDialog open={detailsOpen} onClose={() => setDetailsFor(null)}
              title={t("document_details")} icon={<DescriptionOutlined />} busy={storage.busy}
              onSubmit={(event) => { event.preventDefault(); saveActive(); }}
              actions={(
                <PanelActions data-workspace-details-actions>
                  <Button onClick={() => setDetailsFor(null)} disabled={storage.busy}>{t("editor:close")}</Button>
                  <Button disabled={storage.busy} onClick={openSaveAs}>{t("library:save_copy_title")}</Button>
                  <Button disabled={storage.busy} onClick={exportActive}>{t("library:download")}</Button>
                  <Button type="submit" variant="contained" disabled={!storage.dirty} loading={storage.busy}>{t("library:save")}</Button>
                </PanelActions>
              )}>
              <DialogSection>
                <EditorialTextField label={t("library:name")} value={active.name} size="small" disabled={storage.busy} required
                  onChange={(event) => storage.changeName(event.target.value)} error={active.nameError === true}
                  helperText={active.nameError ? t("library:name_error") : undefined}
                  slotProps={{ htmlInput: { maxLength: 120 } }} />
                <Stack direction="row" spacing={0.75} sx={{ minInlineSize: 0, alignItems: "baseline" }}>
                  <Typography variant="caption" color="text.secondary">{t(resource?.source === "folder" ? "file_name" : "library:destination")}</Typography>
                  <Typography variant="body2" sx={{ minInlineSize: 0, fontWeight: 600, overflowWrap: "anywhere" }}>
                    <bdi>{resource?.source === "folder" ? resource.filename : t("library:browser_storage")}</bdi>
                  </Typography>
                </Stack>
              </DialogSection>
              <DialogSection>
                <EditorialSwitch label={t("library:autosave")} checked={storage.autosave} disabled={storage.busy}
                  onChange={storage.changeAutosave} />
              </DialogSection>
              {detailsOpen && writeAlert}
            </WorkspaceDialog>
          </>
        ) : (
          <Canvas aria-labelledby={canvasTitleId}>
            {welcoming ? (
              <WorkspaceWelcome titleId={canvasTitleId} showTools={showTools} tourButton={tourButton}
                onCreate={() => openLibrary({ kind: "create" })} onImport={openImport} onTour={tour.open} />
            ) : (
              <CanvasContent>
                <CanvasHeading>
                  <CanvasSymbol aria-hidden><AccountTreeOutlined fontSize="small" /></CanvasSymbol>
                  <PanelTitle as="h1" id={canvasTitleId}>{t(sharing ? "share.title" : titles[kind])}</PanelTitle>
                </CanvasHeading>
                {sharing && <SharedDiagram key={location.search} search={location.search} onImport={openImport}
                  onCopy={(document) => setLibrary({ kind: "create_import", document, fromShare: true })} />}
                {(storage.loading || storage.readError) && (
                  <Stack spacing={1} sx={{ width: "100%", minBlockSize: 152, justifyContent: "center" }}>
                    {storage.loading && (
                      <Typography role="status" color="text.secondary">{t("library:loading_document")}</Typography>
                    )}
                    {storage.readError && (
                      <>
                        <EditorialAlert severity="error" sx={{ textAlign: "start" }}>
                          {t(`library:errors.${storage.readError}`)}
                        </EditorialAlert>
                        {storage.readError === "permission" && resource?.source === "folder" ? (
                          <Button variant="outlined" sx={{ minHeight: 44 }} onClick={() => openLibrary({ kind: "list", destination: "folder" })}>
                            {t("library:folder_access")}
                          </Button>
                        ) : storage.readError !== "invalid" && (
                          <Button variant="outlined" sx={{ minHeight: 44 }} onClick={storage.refresh}>{t("library:retry")}</Button>
                        )}
                        <Button component={Link} to="/" sx={{ minHeight: 44 }}>{t("back_to_workspace")}</Button>
                      </>
                    )}
                  </Stack>
                )}
              </CanvasContent>
            )}
          </Canvas>
        )}
        {welcomesTour && (tour.mode === "automatic" || tour.mode === "manual") && (
          <WorkspaceTour surface="welcome" initialStep={initialTourStep} returnFocus={tourButton} onClose={tour.close}
            shouldStart={tour.mode === "automatic" ? canStartAutomaticTour : undefined} onStarted={markWelcomeTourSeen} />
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
        {discard && active && (
          <ConfirmDialog title={t("library:discard_title")} icon={<RestoreOutlined />}
            description={t("library:discard_description", { name: active.name })}
            cancelLabel={t("library:discard_cancel")} confirmLabel={t("library:discard_confirm")}
            onCancel={() => setDiscard(false)} onConfirm={() => {
              setDiscard(false);
              setDetailsFor(null);
              storage.refresh();
              restoreDialogFocus(() => [libraryTrigger.current]);
            }} />
        )}
      </WorkspaceFrame>
    </>
  );
}
