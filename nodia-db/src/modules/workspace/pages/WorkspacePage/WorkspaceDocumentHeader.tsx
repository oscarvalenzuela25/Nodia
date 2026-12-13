import ChevronLeftOutlined from "@mui/icons-material/ChevronLeftOutlined";
import ChevronRightOutlined from "@mui/icons-material/ChevronRightOutlined";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { WorkspaceDraft } from "./documentDraft";
import { DocumentBar, DocumentMetadata, DocumentSaveStatus, DocumentSummary } from "./styles";

type SaveStatus = "saving" | "unsaved" | "saved";

export default function WorkspaceDocumentHeader({ active, saveStatus }: {
  active: WorkspaceDraft;
  saveStatus?: SaveStatus;
}) {
  const { t, i18n } = useTranslation(["workspace", "library"]);
  const [expanded, setExpanded] = useState(true);
  const summaryId = useId();
  const { diagram, saved } = active;
  const name = saved.document.name;
  const toggleLabel = t(expanded ? "collapse_document_header" : "expand_document_header");
  const database = t(`library:dialects.${diagram.database}`, { defaultValue: diagram.database });
  const meta = [
    database,
    t("library:tables", { count: diagram.content.tables.length }),
    t("library:relationships", { count: diagram.content.relationships.length }),
  ].join(" · ");
  const lastModified = saved.document.metadata.lastModified;
  const lastSavedDate = lastModified ? new Date(lastModified) : undefined;
  let status = saveStatus ? t(`library:${saveStatus}`) : undefined;
  if (saveStatus === "saved" && lastSavedDate && Number.isFinite(lastSavedDate.getTime())) {
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "short", timeStyle: "short" }).format(lastSavedDate);
    status = t("last_saved", { date });
  }
  const Icon = expanded ? ChevronLeftOutlined : ChevronRightOutlined;
  const dirty = saveStatus === "unsaved";

  return (
    <DocumentBar>
      <Tooltip title={toggleLabel}>
        <IconButton type="button" size="small" aria-label={toggleLabel} aria-expanded={expanded}
          aria-controls={summaryId} onClick={() => setExpanded((value) => !value)}>
          <Icon fontSize="small" />
        </IconButton>
      </Tooltip>
      <DocumentSummary id={summaryId} hidden={!expanded}>
        <Typography component="h1" variant="body1" noWrap title={name} sx={{ fontWeight: 700, lineHeight: 1.3 }}>
          <bdi>{name}</bdi>
        </Typography>
        <DocumentMetadata>
          <Typography component="span" variant="caption" color="text.secondary" noWrap title={meta}>
            {meta}
          </Typography>
          {status && <DocumentSaveStatus role="status" data-dirty={dirty} title={status}>{status}</DocumentSaveStatus>}
        </DocumentMetadata>
      </DocumentSummary>
      {!expanded && saveStatus !== "saved" && status && (
        <DocumentSaveStatus role="status" data-dirty={dirty} title={status}>{status}</DocumentSaveStatus>
      )}
    </DocumentBar>
  );
}
