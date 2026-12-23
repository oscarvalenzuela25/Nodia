import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import PreviewOutlined from "@mui/icons-material/PreviewOutlined";
import { Box, Button, CircularProgress, ListSubheader, MenuItem, Stack, Typography } from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import EditorialAlert from "../../../components/EditorialAlert";
import EditorialSelectField from "../../../components/EditorialSelectField";
import { DialogError, DialogSection, WorkspaceDialog } from "../../../components/WorkspaceDialog";
import type { ViewOptions } from "../../editor/application/viewOptions";
import { download, portableName } from "../../library/application/download";
import { diagramNotice } from "../../library/application/feedback";
import type { DiagramDocument } from "../../library/domain/document";
import { exportFormats, prepareExport, type ExportFormat, type VisualOptions } from "../application/exportFormats";
import { isSqlDialect, sqlDialects, type SqlDialect } from "../application/formatTypes";
import { FormatWarnings, OutputActions, TextPreview } from "./FormatPreview";
import { FormatArea, FormatRow } from "./formatStyles";
import { useFormatJob } from "./useFormatJob";
import { useOutputCopy } from "./useOutputCopy";

type Prepared = Awaited<ReturnType<typeof prepareExport>> & { previewUrl?: string; fileName: string };
const groups = ["schema", "docs", "visual", "code"] as const;
const formatsByGroup = groups.map((group) => ({
  group,
  formats: Object.entries(exportFormats).filter(([, info]) => info.group === group),
}));

const FormatGroup = styled(ListSubheader)(({ theme }) => ({
  paddingInline: theme.spacing(1),
  backgroundColor: theme.palette.background.paper,
  fontFamily: editorialTypographyScope["--nodia-editorial-display"],
  fontWeight: 600,
  lineHeight: "2rem",
  "&:not(:first-child)": { borderBlockStart: "1px solid " + theme.palette.divider },
}));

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
  const clipboard = useOutputCopy();
  const previewUrl = prepared?.previewUrl;
  const supportsCopy = exportFormats[format].group !== "visual" || format === "png";
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  function reset() {
    job.cancel();
    clipboard.reset();
    setPrepared(undefined);
    setError(undefined);
  }

  function generate() {
    if (job.busy) return;
    reset();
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

  function save(output: Prepared, fromClipboard = false) {
    try {
      download(output.blob, output.fileName);
      if (fromClipboard) sileo.info(diagramNotice(t("clipboard_image_fallback")));
      else sileo.success(diagramNotice(t("library:download_started")));
    } catch {
      sileo.error(diagramNotice(t("export_error")));
    }
  }

  function copy(output: Prepared) {
    void clipboard.copy(
      () => output.text !== undefined
        ? navigator.clipboard.writeText(output.text)
        : navigator.clipboard.write([new ClipboardItem({ "image/png": output.blob })]),
      () => sileo.success(diagramNotice(t("copied"))),
      () => {
        if (output.blob.type === "image/png") save(output, true);
        else sileo.error(diagramNotice(t("clipboard_error")));
      },
    );
  }

  const close = () => { reset(); onClose(); };
  return (
    <WorkspaceDialog open title={t("export_title")} description={t("export_description")}
      icon={<DownloadOutlined />} onClose={close} width="large" placement="start" descriptionPlacement="body"
      actions={
        <>
          <DialogError message={error ? t(error) : undefined} />
          <Button onClick={close}>{t("library:close")}</Button>
          <Button variant={prepared ? "text" : "contained"} aria-disabled={job.busy || undefined} onClick={generate}
            startIcon={<>
              <PreviewOutlined aria-hidden style={job.busy ? { display: "none" } : undefined} />
              <CircularProgress size={16} color="inherit" aria-hidden style={job.busy ? undefined : { display: "none" }} />
            </>}>
            {t("prepare_export")}
          </Button>
          <OutputActions hidden={!prepared} download={() => { if (prepared) save(prepared); }} copyPending={clipboard.pending}
            copy={supportsCopy ? () => { if (prepared) copy(prepared); } : undefined} />
        </>
      }>
      <DialogSection title={t("export_settings")}>
        <FormatArea>
          <FormatRow>
            <EditorialSelectField label={t("format")} value={format} onChange={(event) => {
              reset();
              setFormat(event.target.value as ExportFormat);
            }}>
              {formatsByGroup.flatMap(({ group, formats }) => [
                <FormatGroup key={group} aria-hidden>{t("group." + group)}</FormatGroup>,
                ...formats.map(([key, info]) =>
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
        {format === "dbml" && <EditorialAlert severity="info">{t("dbml_scope")}</EditorialAlert>}
      </DialogSection>
      {job.busy && <Typography role="status" variant="body2" color="text.secondary">{t("preparing")}</Typography>}
      {/* Register preview styles with the dialog, before the worker returns. */}
      <div hidden={!prepared}>
        <DialogSection>
          <Stack spacing={1.25}>
            <Typography role="status" variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
              <bdi>{prepared?.fileName}</bdi>
            </Typography>
            {prepared && <FormatWarnings warnings={prepared.warnings} />}
            <div hidden={prepared?.text === undefined}><TextPreview text={prepared?.text ?? ""} /></div>
            {previewUrl && <Box component="img" src={previewUrl} alt={t("image_preview")}
              sx={{ display: "block", maxWidth: "100%", maxHeight: "min(38dvh, 26rem)", objectFit: "contain",
                alignSelf: "center", borderRadius: 1, border: "1px solid", borderColor: "divider" }} />}
          </Stack>
        </DialogSection>
      </div>
    </WorkspaceDialog>
  );
}
