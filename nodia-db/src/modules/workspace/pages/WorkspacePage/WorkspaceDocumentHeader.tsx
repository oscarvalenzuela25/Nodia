import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import DatabaseEngineIcon from "../../../../components/DatabaseEngineIcon";
import type { WorkspaceDraft } from "./documentDraft";
import { DocumentMetadata, DocumentSaveStatus, DocumentSummary } from "./styles";

type SaveStatus = "saving" | "unsaved" | "saved";

export default function WorkspaceDocumentHeader({ active, saveStatus }: {
  active: WorkspaceDraft;
  saveStatus?: SaveStatus;
}) {
  const { t, i18n } = useTranslation(["workspace", "library"]);
  const { diagram, saved } = active;
  const name = saved.document.name;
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
  const dirty = saveStatus === "unsaved";

  return (
    <DocumentSummary>
      <Typography component="h1" variant="body1" noWrap title={name} sx={{ fontWeight: 700, lineHeight: 1.3 }}>
        <bdi>{name}</bdi>
      </Typography>
      <DocumentMetadata>
        <DatabaseEngineIcon database={diagram.database} size={18} />
        <Typography component="span" variant="caption" color="text.secondary" noWrap title={meta}>
          {meta}
        </Typography>
        {status && <DocumentSaveStatus role="status" data-dirty={dirty} title={status}>{status}</DocumentSaveStatus>}
      </DocumentMetadata>
    </DocumentSummary>
  );
}
