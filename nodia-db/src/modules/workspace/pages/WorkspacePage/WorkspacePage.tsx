import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import ViewSidebarOutlined from "@mui/icons-material/ViewSidebarOutlined";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Drawer from "@mui/material/Drawer";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { sileo } from "sileo";
import { pathForDocument, restoreFolderConnection, type DocumentLocation } from "../../../library/application/documents";
import { downloadDiagram } from "../../../library/application/download";
import { diagramNotice } from "../../../library/application/feedback";
import LibraryDialog, { type LibraryIntent } from "../../../library/components/LibraryDialog";
import { getSurfaceVisibility } from "../../../../routes/workspacePresentation";
import PresentationMenu from "./PresentationMenu";
import {
  Board, Canvas, CanvasActions, CanvasContent, CanvasSymbol, Panel, PanelActions,
  PanelHeading, Reference, SheetBody, WorkspaceFrame,
} from "./styles";
import { useWorkspaceDocument } from "./useWorkspaceDocument";

const titles = {
  home: "workspace_title",
  diagram: "diagram_title",
  file: "file_title",
  template: "template_title",
} as const;

export type WorkspacePageProps = { kind: keyof typeof titles };

export default function WorkspacePage({ kind }: WorkspacePageProps) {
  const { t } = useTranslation(["workspace", "library"]);
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [search] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [library, setLibrary] = useState<LibraryIntent | null>(null);
  const storage = useWorkspaceDocument(kind, library?.kind === "save_copy");
  const [discard, setDiscard] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileInspector, setMobileInspector] = useState(false);
  const inspectorId = useId();
  const sheetId = useId();
  const canvasTitleId = useId();
  const discardTitleId = useId();

  useEffect(() => { void restoreFolderConnection(); }, []);

  const resource = storage.resource;
  const active = storage.opened?.saved.document;
  const reference = resource?.source === "folder" ? resource.filename : resource?.address.id;
  const showPanels = getSurfaceVisibility(search, "sidebar") === "visible";
  const showTools = getSurfaceVisibility(search, "toolbar") === "visible";
  const showInspector = showPanels && desktop && inspectorOpen && Boolean(reference);
  const sheet = showPanels && !desktop && mobileInspector && Boolean(reference);

  const inspectorContent = reference && (
    <Reference>
      <dt>{t(resource?.source === "folder" ? "file_name" : "resource_id")}</dt>
      <dd><bdi>{reference}</bdi></dd>
      {active && (
        <>
          <dt>{t("library:engine")}</dt>
          <dd>{t(`library:dialects.${active.database}`, { defaultValue: active.database })}</dd>
        </>
      )}
    </Reference>
  );

  function openLibrary(intent: LibraryIntent) {
    void storage.flush(true).then((saved) => { if (saved) setLibrary(intent); });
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
    void navigate({ pathname, search: location.search });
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
    if (document) setLibrary({ kind: "save_copy", document, destination: resource?.source ?? "browser" });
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

  return (
    <WorkspaceFrame>
      {showPanels && showTools && (
        <PanelActions role="group" aria-label={t("workspace_panels")}>
          <Button
            variant="outlined" startIcon={<FolderOutlined aria-hidden />} aria-haspopup="dialog"
            disabled={storage.busy}
            onClick={() => openLibrary({ kind: "list", destination: resource?.source })}
          >
            {t("library:library_title")}
          </Button>
          {reference && (
            <Button
              variant="outlined" startIcon={<ViewSidebarOutlined aria-hidden />}
              aria-expanded={desktop ? showInspector : sheet} aria-haspopup={desktop ? undefined : "dialog"}
              aria-controls={desktop ? (showInspector ? inspectorId : undefined) : (sheet ? sheetId : undefined)}
              onClick={() => desktop ? setInspectorOpen((open) => !open) : setMobileInspector(true)}
            >
              {t("inspector")}
            </Button>
          )}
        </PanelActions>
      )}
      <Board>
        <Canvas aria-labelledby={canvasTitleId}>
          <CanvasActions><PresentationMenu /></CanvasActions>
          <CanvasContent>
            <CanvasSymbol aria-hidden><AccountTreeOutlined fontSize="large" /></CanvasSymbol>
            <Typography component="h1" variant="h4" id={canvasTitleId}>
              {active ? <bdi>{active.name}</bdi> : t(titles[kind])}
            </Typography>
            {kind === "home" && (
              <>
                <Typography color="text.secondary">{t("library:start_description")}</Typography>
                {showTools && <Button variant="contained" startIcon={<AddOutlined aria-hidden />}
                  sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                  onClick={() => openLibrary({ kind: "create" })}>{t("library:create_title")}</Button>}
              </>
            )}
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
            {active && (
              <Stack spacing={2} sx={{ width: "100%" }}>
                <Typography variant="body2" color="text.secondary">
                  {t("library:tables", { count: active.content.tables.length })} · {t("library:relationships", { count: active.content.relationships.length })}
                </Typography>
                {showTools && (
                  <Stack component="form" noValidate spacing={1.5} onSubmit={(event) => {
                    event.preventDefault();
                    void storage.flush();
                  }}>
                    {storage.opened && (
                      <TextField
                        label={t("library:name")} value={storage.opened.name} size="small" fullWidth
                        disabled={storage.busy} required
                        onChange={(event) => storage.changeName(event.target.value)}
                        error={storage.opened.writeError === "name"}
                        helperText={storage.opened.writeError === "name" ? t("library:name_error") : undefined}
                        slotProps={{ htmlInput: { maxLength: 120 } }}
                      />
                    )}
                    <Typography role="status" variant="body2" color="text.secondary" aria-live="polite">
                      {t(storage.busy ? "library:saving" : storage.dirty ? "library:unsaved" : "library:saved")}
                    </Typography>
                    {storage.opened?.writeError && storage.opened.writeError !== "name" && (
                      <Alert severity="error">{t(`library:errors.${storage.opened.writeError}`)}</Alert>
                    )}
                    {storage.opened?.writeError === "conflict" && (
                      <Button onClick={() => setDiscard(true)} disabled={storage.busy} sx={{ minHeight: 44 }}>{t("library:discard_reload")}</Button>
                    )}
                    <PanelActions>
                      <Button type="submit" variant="contained" disabled={!storage.dirty} loading={storage.busy}>{t("library:save")}</Button>
                      <Button variant="outlined" disabled={storage.busy} onClick={openSaveAs}>{t("library:save_copy_title")}</Button>
                      <Button disabled={storage.busy} onClick={exportActive}>{t("library:download")}</Button>
                    </PanelActions>
                    <FormControlLabel
                      sx={{ minHeight: 44, alignSelf: "center", margin: 0 }}
                      label={t("library:autosave")}
                      control={<Switch checked={storage.autosave} disabled={storage.busy} onChange={(_, checked) => storage.changeAutosave(checked)} />}
                    />
                  </Stack>
                )}
              </Stack>
            )}
          </CanvasContent>
        </Canvas>
        {showInspector && (
          <Panel id={inspectorId} aria-labelledby={`${inspectorId}-title`}>
            <PanelHeading id={`${inspectorId}-title`}>{t("inspector")}</PanelHeading>
            {inspectorContent}
          </Panel>
        )}
      </Board>
      {!desktop && (
        <Drawer
          anchor="bottom" open={sheet} onClose={() => setMobileInspector(false)}
          transitionDuration={reduceMotion ? 0 : undefined}
          slotProps={{ paper: { id: sheetId, "aria-labelledby": `${sheetId}-title` } }}
        >
          <SheetBody>
            <PanelHeading id={`${sheetId}-title`}>{t("inspector")}</PanelHeading>
            <IconButton aria-label={t("close_panel")} onClick={() => setMobileInspector(false)}>
              <CloseOutlined aria-hidden />
            </IconButton>
            {inspectorContent}
          </SheetBody>
        </Drawer>
      )}
      {library && (
        <LibraryDialog
          intent={library} currentPath={location.pathname} onClose={closeLibrary}
          onChanged={onLibraryChanged} onOpen={openStored}
        />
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
