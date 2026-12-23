import DatasetOutlined from "@mui/icons-material/DatasetOutlined";
import PreviewOutlined from "@mui/icons-material/PreviewOutlined";
import { Button, CircularProgress, MenuItem, Stack, Typography } from "@mui/material";
import { memo, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import EditorialAlert from "../../../components/EditorialAlert";
import { EditorialCheckbox, EditorialSwitch } from "../../../components/EditorialBooleanControls";
import EditorialSelectField from "../../../components/EditorialSelectField";
import { DialogError, DialogSection, WorkspaceDialog } from "../../../components/WorkspaceDialog";
import { download, portableName } from "../../library/application/download";
import { diagramNotice } from "../../library/application/feedback";
import type { DiagramDocument, DiagramEntityId, DiagramTable } from "../../library/domain/document";
import { isSqlDialect, sqlDialects, type SqlDialect } from "../application/formatTypes";
import { workerJob } from "../application/workerJob";
import { seedQuantities, type SeedFormat, type SeedOptions, type SeedResult } from "../data/seedData";
import { FormatWarnings, OutputActions, TextPreview } from "./FormatPreview";
import { FormatArea, FormatRow, FormatScroll } from "./formatStyles";
import { useFormatJob } from "./useFormatJob";
import { useOutputCopy } from "./useOutputCopy";

const mime = { sql: "text/plain;charset=utf-8", json: "application/json;charset=utf-8", csv: "text/csv;charset=utf-8" };

const SeedTableRow = memo(function SeedTableRow({ table, checked, onSelect }: {
  table: DiagramTable;
  checked: boolean;
  onSelect(id: DiagramEntityId, checked: boolean): void;
}) {
  return (
    <EditorialCheckbox list checked={checked}
      label={<bdi>{typeof table.schemaName === "string" && table.schemaName ? table.schemaName + "." : ""}{table.name}</bdi>}
      onChange={(selected) => onSelect(table.id, selected)} />
  );
});

const SeedTableList = memo(function SeedTableList({ tables, selection, onSelect }: {
  tables: readonly DiagramTable[];
  selection: ReadonlySet<DiagramEntityId>;
  onSelect(id: DiagramEntityId, checked: boolean): void;
}) {
  const { t } = useTranslation("formats");
  return (
    <FormatScroll role="region" tabIndex={0} aria-label={t("table_selection")}
      sx={{ maxBlockSize: "min(17rem, 34dvh)", py: 0.5, px: 0.75 }}>
      {tables.map((table) => (
        <SeedTableRow key={JSON.stringify(table.id)} table={table} checked={selection.has(table.id)} onSelect={onSelect} />
      ))}
    </FormatScroll>
  );
});

export default function SeedDialog({ document, onClose }: { document: DiagramDocument; onClose(): void }) {
  const { t } = useTranslation(["formats", "library"]);
  const tables = useMemo(() => document.content.tables.filter(({ fields }) => fields.length > 0), [document.content.tables]);
  const [selection, setSelection] = useState<ReadonlySet<DiagramEntityId>>(() => new Set(tables.map(({ id }) => id)));
  const [count, setCount] = useState<SeedOptions["count"]>(10);
  const [format, setFormat] = useState<SeedFormat>("sql");
  const [database, setDatabase] = useState<SqlDialect>(isSqlDialect(document.database) ? document.database : "postgresql");
  const [includeNulls, setIncludeNulls] = useState(true);
  const [result, setResult] = useState<SeedResult>();
  const [failed, setFailed] = useState(false);
  const { run, cancel, busy } = useFormatJob();
  const { copy, pending: copyPending, reset: resetCopy } = useOutputCopy();

  const reset = useCallback(() => {
    cancel();
    resetCopy();
    setFailed(false);
    setResult(undefined);
  }, [cancel, resetCopy]);

  const select = useCallback((id: DiagramEntityId, checked: boolean) => {
    reset();
    setSelection((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, [reset]);

  function generate() {
    if (busy || !selection.size) return;
    reset();
    void run(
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
  const close = () => { reset(); onClose(); };

  function save() {
    if (!ready) return;
    try {
      download(new Blob([ready.text], { type: mime[format] }), portableName(document.name) + "-seed." + format);
      sileo.success(diagramNotice(t("library:download_started")));
    } catch {
      sileo.error(diagramNotice(t("export_error")));
    }
  }

  function copySample(text: string) {
    void copy(
      () => navigator.clipboard.writeText(text),
      () => sileo.success(diagramNotice(t("copied"))),
      () => sileo.error(diagramNotice(t("clipboard_error"))),
    );
  }

  return (
    <WorkspaceDialog open title={t("seed_title")} description={t("seed_description")}
      icon={<DatasetOutlined />} width="large" placement="start" descriptionPlacement="body" onClose={close}
      actions={
        <>
          <DialogError message={problem ? t(problem) : undefined} />
          <Button onClick={close}>{t("library:close")}</Button>
          <Button variant={ready ? "text" : "contained"} disabled={!selection.size} aria-disabled={busy || undefined} onClick={generate}
            startIcon={busy ? <CircularProgress size={16} color="inherit" aria-hidden /> : <PreviewOutlined aria-hidden />}>
            {t(ready ? "regenerate" : "generate")}
          </Button>
          {ready && <OutputActions download={save} copyPending={copyPending} copy={() => copySample(ready.text)} />}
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
              <EditorialSwitch label={t("include_nulls")} checked={includeNulls}
                onChange={(checked) => { reset(); setIncludeNulls(checked); }} />
            </FormatRow>
          </Stack>
        </FormatArea>
      </DialogSection>
      {tables.length ? (
        <DialogSection title={t("table_selection")}>
          <Stack spacing={0.5}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 0.5, flexWrap: "wrap" }}>
              <Typography variant="body2" color="text.secondary" sx={{ flex: "1 1 9rem", fontVariantNumeric: "tabular-nums" }}>
                {t("selected_tables", { selected: selection.size, total: tables.length })}
              </Typography>
              <Stack direction="row" sx={{ flexShrink: 0, gap: 0.5, marginInlineStart: "auto" }}>
                <Button sx={{ minHeight: 44 }} onClick={() => { reset(); setSelection(new Set(tables.map(({ id }) => id))); }}>{t("select_all")}</Button>
                <Button sx={{ minHeight: 44 }} onClick={() => { reset(); setSelection(new Set()); }}>{t("select_none")}</Button>
              </Stack>
            </Stack>
            <SeedTableList tables={tables} selection={selection} onSelect={select} />
          </Stack>
        </DialogSection>
      ) : <EditorialAlert severity="info">{t("seed_empty")}</EditorialAlert>}
      {busy && <Typography role="status" variant="body2" color="text.secondary">{t("preparing")}</Typography>}
      {ready && (
        <DialogSection>
          <Typography role="status" variant="body2" color="text.secondary">{t("rows_generated", { count: ready.rowCount })}</Typography>
          <FormatWarnings warnings={ready.warnings.map(({ code, name }) => t("seed_warning." + code, { name }))} />
          <TextPreview text={ready.text} />
        </DialogSection>
      )}
    </WorkspaceDialog>
  );
}
