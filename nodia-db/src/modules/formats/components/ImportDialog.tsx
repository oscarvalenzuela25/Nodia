import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Alert, Box, Button, FormControl, FormControlLabel, FormLabel, MenuItem, Radio, RadioGroup, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import EditorDialog from "../../editor/components/EditorDialog";
import type { DiagramDocument } from "../../library/domain/document";
import { importByteLimits, isSqlDialect, sqlDialects, type ImportFormat, type ImportProblem, type SqlDialect } from "../application/formatTypes";
import { readImport } from "../application/readImport";
import { fitsDiagram, hasContent, planImport, type ImportMode } from "../domain/importPlan";
import { FormatWarnings } from "./FormatPreview";
import { FileDrop, FormatArea, FormatRow, FormatScroll } from "./formatStyles";
import { useFormatJob } from "./useFormatJob";

interface ImportDialogProps {
  document?: DiagramDocument;
  onClose(): void;
  onApply(next: DiagramDocument): boolean;
}

type TargetVersion = Pick<DiagramDocument, "id" | "database" | "content">;
type Review = { source: DiagramDocument; warnings: readonly string[]; target?: TargetVersion };
const modes = ["file", "text"] as const;
type SourceMode = typeof modes[number];

function fromExtension(filename: string): ImportFormat | undefined {
  if (/\.(?:json|ddb)$/i.test(filename)) return "json";
  if (/\.sql$/i.test(filename)) return "sql";
  if (/\.dbml$/i.test(filename)) return "dbml";
  return undefined;
}

function describeContent(item: DiagramDocument) {
  const { content } = item;
  return {
    tables: content.tables.length,
    fields: content.tables.reduce((sum, table) => sum + table.fields.length, 0),
    relationships: content.relationships.length,
    other: content.views.length + content.notes.length + content.areas.length + content.enums.length + content.types.length,
  };
}

export default function ImportDialog({ document, onApply, onClose }: ImportDialogProps) {
  const { t } = useTranslation(["formats", "library", "editor"]);
  const [format, setFormat] = useState<ImportFormat>("json");
  const [sourceMode, setSourceMode] = useState<SourceMode>("file");
  const [strategy, setStrategy] = useState<ImportMode>("append");
  const [dialect, setDialect] = useState<SqlDialect>(document && isSqlDialect(document.database) ? document.database : "postgresql");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [review, setReview] = useState<Review>();
  const [problem, setProblem] = useState<ImportProblem>();
  const [confirm, setConfirm] = useState(false);
  const [writeError, setWriteError] = useState(false);
  const [drag, setDrag] = useState(false);
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const job = useFormatJob();

  const stale = review?.target && (!document || review.target.id !== document.id ||
    review.target.database !== document.database || review.target.content !== document.content);
  const plan = useMemo(
    () => document && review ? planImport(document, review.source, strategy) : undefined,
    [document, review, strategy],
  );
  const next = review && !stale && !plan?.conflict ? plan?.document ?? review.source : undefined;

  function resetReview() {
    job.cancel();
    setReview(undefined);
    setProblem(undefined);
    setWriteError(false);
  }

  function chooseFile(files: FileList | null) {
    resetReview();
    if (!files?.length) return;
    if (files.length !== 1) {
      setFile(undefined);
      setSourceMode("file");
      setProblem({ code: "file" });
      return;
    }
    const chosen = files[0];
    setFile(chosen);
    setSourceMode("file");
    setFormat(fromExtension(chosen.name) ?? format);
  }

  function fail(value: ImportProblem) {
    setProblem(value);
    window.requestAnimationFrame(() => (sourceMode === "file" ? fileInput.current : textInput.current)?.focus());
  }

  function inspect() {
    setReview(undefined);
    setProblem(undefined);
    setWriteError(false);
    void job.run(
      (signal) => readImport(format, sourceMode === "file" ? { file } : { text }, dialect,
        document?.database ?? "generic", t("untitled_import"), signal),
      (result) => {
        if (result.ok && fitsDiagram(result.document.content)) {
          const target = document && { id: document.id, database: document.database, content: document.content };
          setReview({ source: result.document, warnings: result.warnings, target });
        } else {
          fail(result.ok ? { code: "size" } : result.problem);
        }
      },
      () => fail({ code: "worker" }),
    );
  }

  function apply() {
    if (next && !onApply(next)) {
      setConfirm(false);
      setWriteError(true);
    }
  }

  if (confirm) {
    return (
      <EditorDialog key="replace" title={t("confirm_replace")} onClose={() => setConfirm(false)} destructive
        submitLabel={t("replace")} submitDisabled={!next}
        onSubmit={(event) => { event.preventDefault(); apply(); }}>
        <Typography>{t("confirm_replace_description")}</Typography>
        {!next && <Alert severity="warning">{t("stale")}</Alert>}
      </EditorDialog>
    );
  }

  function schemaSummary(item: DiagramDocument) {
    const { tables, fields, relationships, other } = describeContent(item);
    return [
      t("library:tables", { count: tables }), t("schema_fields", { count: fields }),
      t("library:relationships", { count: relationships }), t("schema_other", { count: other }),
    ].join(" · ");
  }

  const issue = problem && t("import_error." + problem.code);
  const description = problem?.line === undefined ? issue : t("error_location", { line: problem.line, column: problem.column ?? 1, issue });
  const close = () => { job.cancel(); onClose(); };

  return (
    <EditorDialog key="review" title={t("import_title")} onClose={close} wide
      submitLabel={document ? t("apply_import") : t("continue")}
      submitDisabled={!next || job.busy}
      onSubmit={(event) => {
        event.preventDefault();
        if (!next || job.busy) return;
        if (strategy === "replace" && document && hasContent(document.content)) setConfirm(true);
        else apply();
      }}>
      <FormatArea>
        <Stack spacing={2}>
          <FormatRow>
            <TextField select label={t("format")} value={format} onChange={(event) => {
              resetReview();
              setFormat(event.target.value as ImportFormat);
            }}>
              <MenuItem value="json">JSON / DDB</MenuItem>
              <MenuItem value="dbml">DBML</MenuItem>
              <MenuItem value="sql">SQL DDL</MenuItem>
            </TextField>
            {format === "sql" && (
              <TextField select label={t("source_dialect")} value={dialect} onChange={(event) => {
                resetReview();
                setDialect(event.target.value as SqlDialect);
              }}>
                {sqlDialects.map((engine) => <MenuItem key={engine} value={engine}>{t("library:dialects." + engine)}</MenuItem>)}
              </TextField>
            )}
          </FormatRow>
          <ToggleButtonGroup exclusive value={sourceMode} aria-label={t("input_method")}
            onChange={(_, value: SourceMode | null) => { if (value) { resetReview(); setSourceMode(value); } }}
            sx={{ alignSelf: "flex-start", "& button": { minHeight: 44, px: 2 } }}>
            {modes.map((mode) => <ToggleButton key={mode} value={mode}>{t("source_" + mode)}</ToggleButton>)}
          </ToggleButtonGroup>
          {sourceMode === "file" ? (
            <FileDrop data-active={drag}
              onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDrag(true); } }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag(false); }}
              onDrop={(event) => { event.preventDefault(); setDrag(false); chooseFile(event.dataTransfer.files); }}>
              <Button component="label" role={undefined} tabIndex={-1} startIcon={<UploadFileOutlined aria-hidden />} variant="outlined" sx={{ minHeight: 44 }}>
                {t("select_file")}
                <input ref={fileInput} type="file" accept=".json,.ddb,.dbml,.sql,application/json,text/plain"
                  aria-label={t("select_file")} aria-invalid={Boolean(problem)}
                  aria-describedby={issue ? id + "-issue" : undefined}
                  onChange={(event) => {
                    chooseFile(event.currentTarget.files);
                    event.currentTarget.value = "";
                  }} />
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                {file ? <bdi>{file.name}</bdi> : t("drop_file")}
              </Typography>
              {issue && (
                <Typography id={id + "-issue"} role="status" variant="body2" color="error" sx={{ flexBasis: "100%", overflowWrap: "anywhere" }}>
                  {description}{problem?.detail ? " · " + problem.detail : ""}
                </Typography>
              )}
            </FileDrop>
          ) : (
            <TextField id={id + "-input"} inputRef={textInput} multiline minRows={5} maxRows={10} dir="ltr"
              label={t("paste_text")} value={text} error={Boolean(problem)}
              onChange={(event) => { resetReview(); setText(event.target.value); }}
              helperText={issue ? <span role="status">{description}{problem?.detail ? " · " + problem.detail : ""}</span> : undefined}
              slotProps={{ htmlInput: { maxLength: importByteLimits[format], spellCheck: false } }} />
          )}
          {document && (
            <FormControl>
              <FormLabel id={id + "-strategy"}>{t("import_effect")}</FormLabel>
              <RadioGroup row aria-labelledby={id + "-strategy"} value={strategy}
                onChange={(event) => { setWriteError(false); setStrategy(event.target.value as ImportMode); }}>
                <FormControlLabel value="append" control={<Radio />} sx={{ minHeight: 44 }} label={t("append")} />
                <FormControlLabel value="replace" control={<Radio />} sx={{ minHeight: 44 }} label={t("replace")} />
              </RadioGroup>
            </FormControl>
          )}
          <Button variant="outlined" loading={job.busy} disabled={sourceMode === "file" ? !file : !text.length}
            sx={{ minHeight: 44, alignSelf: { xs: "stretch", sm: "flex-start" } }} onClick={inspect}>{t("review_import")}</Button>
          {job.busy && <Typography role="status" variant="body2" color="text.secondary">{t("analyzing")}</Typography>}
          {stale && <Alert severity="warning">{t("stale")}</Alert>}
          {writeError && <Alert severity="error">{t("stale")}</Alert>}
          {plan?.conflict && <Alert severity="error">{t("conflict." + plan.conflict.code, { name: plan.conflict.name })}</Alert>}
          {review && !stale && (
            <Stack spacing={1.25} aria-live="polite">
              <FormatRow>
                <Box>
                  <Typography variant="subtitle2">{t("source")}</Typography>
                  <Typography variant="body2">{t("library:dialects." + review.source.database, { defaultValue: review.source.database })}</Typography>
                  <Typography variant="body2" color="text.secondary">{schemaSummary(review.source)}</Typography>
                </Box>
                {next && <Box>
                  <Typography variant="subtitle2">{t("result")}</Typography>
                  <Typography variant="body2">{t("library:dialects." + next.database, { defaultValue: next.database })}</Typography>
                  <Typography variant="body2" color="text.secondary">{schemaSummary(next)}</Typography>
                </Box>}
              </FormatRow>
              {review.source.content.tables.length > 0 && (
                <FormatScroll role="region" aria-label={t("incoming_tables")} tabIndex={0} sx={{ maxBlockSize: 136 }}>
                  <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                    {review.source.content.tables.slice(0, 20).map((table) => (
                      <Typography component="li" key={JSON.stringify(table.id)} variant="body2">
                        <bdi>{table.name}</bdi>
                      </Typography>
                    ))}
                  </Box>
                  {review.source.content.tables.length > 20 &&
                    <Typography variant="caption">{t("more_tables", { count: review.source.content.tables.length - 20 })}</Typography>}
                </FormatScroll>
              )}
              <FormatWarnings warnings={[
                ...review.warnings,
                ...(plan?.renamed ?? []).map(({ from, to }) => t("renamed_import", { from, to })),
                ...(plan?.conversions ?? []).map(({ from, to }) => t("type_conversion", { from, to })),
                ...(plan?.limitations ?? []).map(({ code, name }) => t("editor:diagnostics." + code, { name: name ?? "" })),
              ]} />
            </Stack>
          )}
        </Stack>
      </FormatArea>
    </EditorDialog>
  );
}
