import AddOutlined from "@mui/icons-material/AddOutlined";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Box, Button, Typography } from "@mui/material";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { ModelPreview, PreviewNode, WelcomeActions, WelcomeContent, WelcomeLayout } from "./welcomeStyles";

const previewTables = [
  { kind: "projects", fields: [{ name: "id", type: "INT", key: "primary" }, { name: "name", type: "TEXT" }] },
  { kind: "tasks", fields: [
    { name: "id", type: "INT", key: "primary" },
    { name: "project_id", type: "INT", key: "foreign" },
    { name: "member_id", type: "INT", key: "foreign" },
  ] },
  { kind: "members", fields: [{ name: "id", type: "INT", key: "primary" }, { name: "name", type: "TEXT" }] },
] as const;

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
      <ModelPreview aria-hidden="true" data-model-preview>
        <span className="preview-wire preview-wire-top" />
        <span className="preview-wire preview-wire-bottom" />
        {previewTables.map(({ kind, fields }) => (
          <PreviewNode key={kind} data-node={kind}>
            <Box className="preview-node-header">
              <TableChartOutlined fontSize="inherit" />
              <span>{t(`welcome.${kind}`)}</span>
            </Box>
            <ul className="preview-fields">
              {fields.map((field) => (
                <li key={field.name} data-key={"key" in field ? field.key : undefined}>
                  {"key" in field && (field.key === "primary"
                    ? <KeyOutlined fontSize="inherit" /> : <LinkOutlined fontSize="inherit" />)}
                  <code>{field.name}</code>
                  <span>{field.type}</span>
                </li>
              ))}
            </ul>
          </PreviewNode>
        ))}
      </ModelPreview>
    </WelcomeLayout>
  );
}
