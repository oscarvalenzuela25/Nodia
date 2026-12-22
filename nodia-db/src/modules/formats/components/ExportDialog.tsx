import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import PreviewOutlined from "@mui/icons-material/PreviewOutlined";
import { Alert, Box, Button, ListSubheader, MenuItem, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import EditorialSelectField from "../../../components/EditorialSelectField";
import { DialogSection, WorkspaceDialog } from "../../../components/WorkspaceDialog";
import type { ViewOptions } from "../../editor/application/viewOptions";
import { download, portableName } from "../../library/application/download";
import { diagramNotice } from "../../library/application/feedback";
import type { DiagramDocument } from "../../library/domain/document";
import { exportFormats, prepareExport, type ExportFormat, type VisualOptions } from "../application/exportFormats";
import { isSqlDialect, sqlDialects, type SqlDialect } from "../application/formatTypes";
import { FormatWarnings, OutputActions, TextPreview } from "./FormatPreview";
import { FormatArea, FormatRow } from "./formatStyles";
import { useFormatJob } from "./useFormatJob";

type Prepared = Awaited<ReturnType<typeof prepareExport>> & { previewUrl?: string; fileName: string };
const groups = ["schema", "docs", "visual", "code"] as const;

export default function ExportDialog({ document, view, onClose }: {
  document: DiagramDocument;
  view?: ViewOptions;
  onClose(): void;
}) {
  const { t } = useTranslation(["formats", "library", "canvas"]);
  const theme = useTheme();
  const [format, setFormat] = useState<ExportFormat>(isSqlDialect(document.database) ? "sql" : "json");
  const [dialect, setDialect] = useState<SqlDialect>(isSqlDialect(document.database) ? document.database : "postgresql");
  const [prepared, setPrepared] = useState<Prepared>();
  const [error, setError] = useState<"export_error" | "output_limit">();
  const job = useFormatJob();
  const previewUrl = prepared?.previewUrl;
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  function reset() {
    job.cancel();
    setPrepared(undefined);
    setError(undefined);
  }

  function generate() {
    setError(undefined);
    setPrepared(undefined);
    const { palette, direction } = theme;
    const visual: VisualOptions = {
      background: palette.background.default, paper: palette.background.paper, text: palette.text.primary,
      muted: palette.text.secondary, primary: palette.primary.main, divider: palette.divider, direction,
      tableWidth: view?.tableWidth, connector: view?.connector, showComments: view?.showComments,
      showDataTypes: view?.showDataTypes, showCardinality: view?.showCardinality, showRelationshipLabels: view?.showRelationshipLabels,
      labels: { untitledNote: t("canvas:untitled_note"), noColumns: t("canvas:no_columns"),
        viewSummary: (columns, joins) => t("canvas:view_summary", { columns, joins }) },
    };
    void job.run(
      (signal) => prepareExport(document, format, dialect, visual, signal),
      (result) => {
        setPrepared({
          ...result,
          fileName: portableName(document.name) + "." + exportFormats[format].extension,
          previewUrl: result.blob.type.startsWith("image/") ? URL.createObjectURL(result.blob) : undefined,
        });
      },
      (failure) => setError(failure instanceof RangeError ? "output_limit" : "export_error"),
    );
  }

  function save(fromClipboard = false) {
    if (!prepared) return;
    try {
      download(prepared.blob, prepared.fileName);
      if (fromClipboard) sileo.info(diagramNotice(t("clipboard_image_fallback")));
      else sileo.success(diagramNotice(t("library:download_started")));
    } catch {
      sileo.error(diagramNotice(t("export_error")));
    }
  }

  async function copy() {
    if (!prepared) return;
    try {
      if (prepared.text !== undefined) await navigator.clipboard.writeText(prepared.text);
      else if (prepared.blob.type === "image/png") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": prepared.blob })]);
      }
      sileo.success(diagramNotice(t("copied")));
    } catch {
      if (prepared.blob.type === "image/png") {
        save(true);
      } else sileo.error(diagramNotice(t("clipboard_error")));
    }
  }

  const close = () => { job.cancel(); onClose(); };
  return (
    <WorkspaceDialog open title={t("export_title")} description={t("export_description")}
      icon={<DownloadOutlined />} onClose={close} width="large"
      actions={
        <>
          <Button onClick={close}>{t("library:close")}</Button>
          <Button variant={prepared ? "text" : "contained"} loading={job.busy} onClick={generate}
            startIcon={<PreviewOutlined aria-hidden />}>{t("prepare_export")}</Button>
          {prepared && <OutputActions download={() => save()}
            copy={prepared.text !== undefined || prepared.blob.type === "image/png" ? () => { void copy(); } : undefined} />}
        </>
      }>
      <DialogSection title={t("export_settings")}>
        <FormatArea>
          <FormatRow>
            <EditorialSelectField label={t("format")} value={format} onChange={(event) => {
              reset();
              setFormat(event.target.value as ExportFormat);
            }}>
              {groups.flatMap((group) => [
                <ListSubheader key={group}>{t("group." + group)}</ListSubheader>,
                ...Object.entries(exportFormats).filter(([, info]) => info.group === group).map(([key, info]) =>
                  <MenuItem key={key} value={key}>{info.label}</MenuItem>),
              ])}
            </EditorialSelectField>
            {format === "sql" && (
              <EditorialSelectField label={t("destination_dialect")} value={dialect} onChange={(event) => {
                reset();
                setDialect(event.target.value as SqlDialect);
              }}>
                {sqlDialects.map((engine) => <MenuItem key={engine} value={engine}>{t("library:dialects." + engine)}</MenuItem>)}
              </EditorialSelectField>
            )}
          </FormatRow>
        </FormatArea>
        {format === "dbml" && <Alert severity="info">{t("dbml_scope")}</Alert>}
      </DialogSection>
      {job.busy && <Typography role="status" variant="body2" color="text.secondary">{t("preparing")}</Typography>}
      {error && <Alert severity="error">{t(error)}</Alert>}
      {prepared && (
        <DialogSection>
          <Stack spacing={1.25}>
            <Typography role="status" variant="body2" color="text.secondary"><bdi>{prepared.fileName}</bdi></Typography>
            <FormatWarnings warnings={prepared.warnings} />
            {prepared.text !== undefined && <TextPreview text={prepared.text} />}
            {prepared.previewUrl && <Box component="img" src={prepared.previewUrl} alt={t("image_preview")}
              sx={{ display: "block", maxWidth: "100%", maxHeight: "min(38dvh, 26rem)", objectFit: "contain",
                alignSelf: "center", borderRadius: 1, border: "1px solid", borderColor: "divider" }} />}
          </Stack>
        </DialogSection>
      )}
    </WorkspaceDialog>
  );
}
