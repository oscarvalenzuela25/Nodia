import DatasetOutlined from "@mui/icons-material/DatasetOutlined";
import PreviewOutlined from "@mui/icons-material/PreviewOutlined";
import { Alert, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Stack, Switch, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import EditorialSelectField from "../../../components/EditorialSelectField";
import { DialogSection, WorkspaceDialog } from "../../../components/WorkspaceDialog";
import { download, portableName } from "../../library/application/download";
import { diagramNotice } from "../../library/application/feedback";
import type { DiagramDocument, DiagramEntityId } from "../../library/domain/document";
import { isSqlDialect, sqlDialects, type SqlDialect } from "../application/formatTypes";
import { workerJob } from "../application/workerJob";
import { seedQuantities, type SeedFormat, type SeedOptions, type SeedResult } from "../data/seedData";
import { FormatWarnings, OutputActions, TextPreview } from "./FormatPreview";
import { FormatArea, FormatRow, FormatScroll } from "./formatStyles";
import { useFormatJob } from "./useFormatJob";

const mime = { sql: "text/plain;charset=utf-8", json: "application/json;charset=utf-8", csv: "text/csv;charset=utf-8" };

export default function SeedDialog({ document, onClose }: { document: DiagramDocument; onClose(): void }) {
  const { t } = useTranslation(["formats", "library"]);
  const tables = document.content.tables.filter(({ fields }) => fields.length > 0);
  const [selection, setSelection] = useState<ReadonlySet<DiagramEntityId>>(() => new Set(tables.map(({ id }) => id)));
  const [count, setCount] = useState<SeedOptions["count"]>(10);
  const [format, setFormat] = useState<SeedFormat>("sql");
  const [database, setDatabase] = useState<SqlDialect>(isSqlDialect(document.database) ? document.database : "postgresql");
  const [includeNulls, setIncludeNulls] = useState(true);
  const [result, setResult] = useState<SeedResult>();
  const [failed, setFailed] = useState(false);
  const job = useFormatJob();

  function reset() {
    job.cancel();
    setFailed(false);
    setResult(undefined);
  }

  function select(id: DiagramEntityId, checked: boolean) {
    reset();
    const next = new Set(selection);
    if (checked) next.add(id);
    else next.delete(id);
    setSelection(next);
  }

  function generate() {
    setFailed(false);
    void job.run(
      (signal) => workerJob<{ document: DiagramDocument; options: SeedOptions }, SeedResult>(
        () => new Worker(new URL("../data/seed.worker.ts", import.meta.url), { type: "module" }),
        { document, options: {
          tableIds: [...selection], count, format, database, includeNulls, seed: crypto.getRandomValues(new Uint32Array(1))[0],
        } },
        signal,
      ),
      setResult,
      () => setFailed(true),
    );
  }

  const ready = result?.ok ? result : undefined;
  const problem = failed ? "seed_error" : result?.ok === false ? result.code === "size" ? "output_limit" : "seed_empty" : undefined;
  const close = () => { job.cancel(); onClose(); };

  function save() {
    if (!ready) return;
    try {
      download(new Blob([ready.text], { type: mime[format] }), portableName(document.name) + "-seed." + format);
      sileo.success(diagramNotice(t("library:download_started")));
    } catch {
      sileo.error(diagramNotice(t("export_error")));
    }
  }

  async function copy() {
    if (!ready) return;
    try {
      await navigator.clipboard.writeText(ready.text);
      sileo.success(diagramNotice(t("copied")));
    } catch {
      sileo.error(diagramNotice(t("clipboard_error")));
    }
  }

  return (
    <WorkspaceDialog open title={t("seed_title")} description={t("seed_description")}
      icon={<DatasetOutlined />} width="large" onClose={close}
      actions={
        <>
          <Button onClick={close}>{t("library:close")}</Button>
          <Button variant={ready ? "text" : "contained"} disabled={!selection.size} loading={job.busy} onClick={generate}
            startIcon={<PreviewOutlined aria-hidden />}>{t(ready ? "regenerate" : "generate")}</Button>
          {ready && !job.busy && <OutputActions download={save} copy={() => { void copy(); }} />}
        </>
      }>
      <DialogSection title={t("seed_settings")}>
        <FormatArea>
          <Stack spacing={1.5}>
            <FormatRow>
              <EditorialSelectField label={t("format")} value={format} onChange={(event) => { reset(); setFormat(event.target.value as SeedFormat); }}>
                <MenuItem value="sql">SQL</MenuItem><MenuItem value="json">JSON</MenuItem><MenuItem value="csv">CSV</MenuItem>
              </EditorialSelectField>
              <EditorialSelectField label={t("rows_per_table")} value={count} onChange={(event) => {
                reset();
                setCount(Number(event.target.value) as SeedOptions["count"]);
              }}>
                {seedQuantities.map((size) => <MenuItem key={size} value={size}>{size}</MenuItem>)}
              </EditorialSelectField>
            </FormatRow>
            <FormatRow>
              {format === "sql" && (
                <EditorialSelectField label={t("destination_dialect")} value={database} onChange={(event) => {
                  reset();
                  setDatabase(event.target.value as SqlDialect);
                }}>
                  {sqlDialects.map((engine) => <MenuItem key={engine} value={engine}>{t("library:dialects." + engine)}</MenuItem>)}
                </EditorialSelectField>
              )}
              <FormControlLabel sx={{ minHeight: 44, mx: 0 }} label={t("include_nulls")}
                control={<Switch checked={includeNulls} onChange={(_, checked) => { reset(); setIncludeNulls(checked); }} />} />
            </FormatRow>
          </Stack>
        </FormatArea>
      </DialogSection>
      {tables.length ? (
        <DialogSection>
          <Stack spacing={0.5}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 0.5, flexWrap: "wrap" }}>
              <Typography variant="subtitle2" sx={{ flex: "1 1 auto" }}>{t("selected_tables", { selected: selection.size, total: tables.length })}</Typography>
              <Button sx={{ minHeight: 44 }} onClick={() => { reset(); setSelection(new Set(tables.map(({ id }) => id))); }}>{t("select_all")}</Button>
              <Button sx={{ minHeight: 44 }} onClick={() => { reset(); setSelection(new Set()); }}>{t("select_none")}</Button>
            </Stack>
            <FormatScroll role="region" tabIndex={0} aria-label={t("table_selection")} sx={{ maxBlockSize: 180, py: 0.5 }}>
              <FormGroup>
                {tables.map((table) => (
                  <FormControlLabel key={JSON.stringify(table.id)} sx={{ minHeight: 44, mx: 0, overflowWrap: "anywhere" }}
                    label={<bdi>{typeof table.schemaName === "string" && table.schemaName ? table.schemaName + "." : ""}{table.name}</bdi>}
                    control={<Checkbox checked={selection.has(table.id)} onChange={(_, checked) => select(table.id, checked)} />} />
                ))}
              </FormGroup>
            </FormatScroll>
          </Stack>
        </DialogSection>
      ) : <Alert severity="info">{t("seed_empty")}</Alert>}
      {job.busy && <Typography role="status" variant="body2" color="text.secondary">{t("preparing")}</Typography>}
      {problem && <Alert severity="error">{t(problem)}</Alert>}
      {ready && !job.busy && (
        <DialogSection>
          <Typography role="status" variant="body2" color="text.secondary">{t("rows_generated", { count: ready.rowCount })}</Typography>
          <FormatWarnings warnings={ready.warnings.map(({ code, name }) => t("seed_warning." + code, { name }))} />
          <TextPreview text={ready.text} />
        </DialogSection>
      )}
    </WorkspaceDialog>
  );
}
