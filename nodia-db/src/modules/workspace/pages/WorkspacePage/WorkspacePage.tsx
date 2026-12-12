import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import ViewSidebarOutlined from "@mui/icons-material/ViewSidebarOutlined";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import { useTheme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router";
import { getSurfaceVisibility } from "../../../../routes/workspacePresentation";
import PresentationMenu from "./PresentationMenu";
import {
  Board, Canvas, CanvasActions, CanvasContent, CanvasSymbol, Panel, PanelActions,
  PanelHeading, Reference, SheetBody, WorkspaceFrame,
} from "./styles";

const titles = {
  home: "workspace_title",
  diagram: "diagram_title",
  file: "file_title",
  template: "template_title",
} as const;

export type WorkspacePageProps = { kind: keyof typeof titles };
type PanelKind = "library" | "inspector";

export default function WorkspacePage({ kind }: WorkspacePageProps) {
  const { t } = useTranslation("workspace");
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [search] = useSearchParams();
  const { id, filename } = useParams();
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<PanelKind | null>(null);
  const libraryId = useId();
  const inspectorId = useId();
  const sheetId = useId();
  const canvasTitleId = useId();

  const reference = kind === "file" ? filename : id;
  const showPanels = getSurfaceVisibility(search, "sidebar") === "visible";
  const showPanelActions = showPanels && getSurfaceVisibility(search, "toolbar") === "visible";
  const showLibrary = showPanels && desktop && libraryOpen;
  const showInspector = showPanels && desktop && inspectorOpen && Boolean(reference);
  const sheet = showPanels && !desktop && (mobilePanel === "library" || reference)
    ? mobilePanel
    : null;

  const libraryContent = <Typography color="text.secondary">{t("library_empty")}</Typography>;
  const inspectorContent = reference && (
    <Reference>
      <dt>{t(kind === "file" ? "file_name" : "resource_id")}</dt>
      <dd><bdi>{reference}</bdi></dd>
    </Reference>
  );

  function toggleLibrary() {
    if (desktop) setLibraryOpen((open) => !open);
    else setMobilePanel("library");
  }

  function toggleInspector() {
    if (desktop) setInspectorOpen((open) => !open);
    else setMobilePanel("inspector");
  }

  return (
    <WorkspaceFrame>
      {showPanelActions && (
        <PanelActions role="group" aria-label={t("workspace_panels")}>
          <Button
            variant="outlined"
            startIcon={<FolderOutlined aria-hidden />}
            aria-expanded={desktop ? showLibrary : sheet === "library"}
            aria-controls={desktop ? (showLibrary ? libraryId : undefined) : (sheet === "library" ? sheetId : undefined)}
            aria-haspopup={desktop ? undefined : "dialog"}
            onClick={toggleLibrary}
          >
            {t("library")}
          </Button>
          {reference && (
            <Button
              variant="outlined"
              startIcon={<ViewSidebarOutlined aria-hidden />}
              aria-expanded={desktop ? showInspector : sheet === "inspector"}
              aria-controls={desktop ? (showInspector ? inspectorId : undefined) : (sheet === "inspector" ? sheetId : undefined)}
              aria-haspopup={desktop ? undefined : "dialog"}
              onClick={toggleInspector}
            >
              {t("inspector")}
            </Button>
          )}
        </PanelActions>
      )}
      <Board>
        {showLibrary && (
          <Panel id={libraryId} aria-labelledby={`${libraryId}-title`}>
            <PanelHeading id={`${libraryId}-title`}>{t("library")}</PanelHeading>
            {libraryContent}
          </Panel>
        )}
        <Canvas aria-labelledby={canvasTitleId}>
          <CanvasActions>
            <PresentationMenu />
          </CanvasActions>
          <CanvasContent>
            <CanvasSymbol aria-hidden><AccountTreeOutlined fontSize="large" /></CanvasSymbol>
            <Typography component="h1" variant="h4" id={canvasTitleId}>
              {t(titles[kind])}
            </Typography>
            <Typography color="text.secondary">
              {t(kind === "home" ? "workspace_empty" : "resource_unavailable")}
            </Typography>
            {kind !== "home" && (
              <Button component={Link} to="/" variant="outlined" sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}>
                {t("back_to_workspace")}
              </Button>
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
          anchor="bottom"
          open={sheet !== null}
          onClose={() => setMobilePanel(null)}
          transitionDuration={reduceMotion ? 0 : undefined}
          slotProps={{ paper: { id: sheetId, "aria-labelledby": `${sheetId}-title` } }}
        >
          <SheetBody>
            <PanelHeading id={`${sheetId}-title`}>{t(sheet === "inspector" ? "inspector" : "library")}</PanelHeading>
            <IconButton aria-label={t("close_panel")} onClick={() => setMobilePanel(null)}>
              <CloseOutlined aria-hidden />
            </IconButton>
            {sheet === "inspector" ? inspectorContent : libraryContent}
          </SheetBody>
        </Drawer>
      )}
    </WorkspaceFrame>
  );
}
