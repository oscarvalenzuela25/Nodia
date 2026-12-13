import AddOutlined from "@mui/icons-material/AddOutlined";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Box, Button, Typography } from "@mui/material";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { ModelPreview, PreviewNode, WelcomeActions, WelcomeContent, WelcomeLayout } from "./welcomeStyles";

interface WorkspaceWelcomeProps {
  titleId: string;
  showTools: boolean;
  tourButton: RefObject<HTMLButtonElement | null>;
  onCreate: () => void;
  onImport: () => void;
  onTour: () => void;
}

export default function WorkspaceWelcome({ titleId, showTools, tourButton, onCreate, onImport, onTour }: WorkspaceWelcomeProps) {
  const { t } = useTranslation(["workspace", "library", "editor"]);

  return (
    <WelcomeLayout>
      <WelcomeContent>
        <Typography component="h1" id={titleId}>{t("welcome.title")}</Typography>
        <Typography component="p" color="text.secondary">{t("welcome.description")}</Typography>
        {showTools && (
          <WelcomeActions>
            <Button variant="contained" data-tour-target="create" startIcon={<AddOutlined aria-hidden />}
              onClick={onCreate}>{t("library:create_title")}</Button>
            <Button variant="outlined" data-tour-target="import" startIcon={<UploadFileOutlined aria-hidden />}
              onClick={onImport}>{t("import_start")}</Button>
            <Button ref={tourButton} className="tour-trigger" startIcon={<ExploreOutlined aria-hidden />}
              onClick={onTour}>{t("editor:tour")}</Button>
          </WelcomeActions>
        )}
      </WelcomeContent>
      <ModelPreview aria-hidden="true">
        <span className="preview-wire preview-wire-top" />
        <span className="preview-wire preview-wire-bottom" />
        {(["projects", "tasks", "members"] as const).map((node) => (
          <PreviewNode key={node} data-node={node}>
            <Box className="preview-node-header">
              <TableChartOutlined fontSize="inherit" />
              {t(`welcome.${node}`)}
            </Box>
            <Box className="preview-fields">
              <KeyOutlined fontSize="inherit" />
              <span />
              <span />
              <span />
            </Box>
          </PreviewNode>
        ))}
      </ModelPreview>
    </WelcomeLayout>
  );
}
