import Typography from "@mui/material/Typography";
import { useMemo } from "react";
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
  const language = i18n.resolvedLanguage;
  const date = useMemo(() => {
    if (!lastModified) return undefined;
    const savedAt = new Date(lastModified);
    if (!Number.isFinite(savedAt.getTime())) return undefined;
    return new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "short" }).format(savedAt);
  }, [language, lastModified]);
  const status = saveStatus === "saved" && date ? t("last_saved", { date })
    : saveStatus && t(`library:${saveStatus}`);
  const compactStatus = saveStatus === "unsaved" ? t("save_pending") : saveStatus && t(`library:${saveStatus}`);

  return (
    <DocumentSummary>
      <Typography component="h1" variant="body1" noWrap title={name} sx={{ fontWeight: 700, lineHeight: 1.3 }}>
        <bdi>{name}</bdi>
      </Typography>
      <DocumentMetadata>
        <DatabaseEngineIcon database={diagram.database} size={18} />
        <Typography component="span" className="document-meta-text" variant="caption" color="text.secondary" noWrap title={meta}>
          {meta}
        </Typography>
        {status && (
          <DocumentSaveStatus role="status" data-save-state={saveStatus} data-dirty={saveStatus === "unsaved"} title={status}>
            <span className="save-status-full">{status}</span>
            <span className="save-status-compact" aria-hidden="true">{compactStatus}</span>
          </DocumentSaveStatus>
        )}
      </DocumentMetadata>
    </DocumentSummary>
  );
}
