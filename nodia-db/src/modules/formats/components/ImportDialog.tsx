import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import ContentPasteOutlined from "@mui/icons-material/ContentPasteOutlined";
import DataObjectOutlined from "@mui/icons-material/DataObjectOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import FilePresentOutlined from "@mui/icons-material/FilePresentOutlined";
import FindInPageOutlined from "@mui/icons-material/FindInPageOutlined";
import PublishedWithChangesOutlined from "@mui/icons-material/PublishedWithChangesOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Alert, Box, Button, MenuItem, Typography } from "@mui/material";
import { useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialSelectField from "../../../components/EditorialSelectField";
import EditorialTextField from "../../../components/EditorialTextField";
import ChoiceCards from "../../../components/ChoiceCards";
import { DialogSection, WorkspaceDialog } from "../../../components/WorkspaceDialog";
import type { DiagramDocument } from "../../library/domain/document";
import { importByteLimits, isSqlDialect, sqlDialects, type ImportFormat, type ImportProblem, type SqlDialect } from "../application/formatTypes";
import { readImport } from "../application/readImport";
import { fitsDiagram, hasContent, planImport, type ImportMode } from "../domain/importPlan";
import { FormatWarnings } from "./FormatPreview";
import { FileDrop, FormatArea, FormatRow, FormatScroll, ReviewCard } from "./formatStyles";
import { useFormatJob } from "./useFormatJob";

interface ImportDialogProps {
  document?: DiagramDocument;
  onClose(): void;
  onApply(next: DiagramDocument): boolean;
}

type TargetVersion = Pick<DiagramDocument, "id" | "database" | "content">;
type Review = { source: DiagramDocument; warnings: readonly string[]; target?: TargetVersion };
type SourceMode = "file" | "text";

const importFormats = [
  { value: "json", label: "JSON / DDB", Icon: DataObjectOutlined },
  { value: "dbml", label: "DBML", Icon: AccountTreeOutlined },
  { value: "sql", label: "SQL DDL", Icon: CodeOutlined },
] as const;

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
  const fileButton = useRef<HTMLButtonElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const cancelReplaceButton = useRef<HTMLButtonElement>(null);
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
    window.requestAnimationFrame(() => (sourceMode === "file" ? fileButton.current : textInput.current)?.focus());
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
  const hasSource = sourceMode === "file" ? Boolean(file) : text.length > 0;

  return (
    <>
      <WorkspaceDialog open title={t("import_title")} description={t("import_description")} icon={<UploadFileOutlined />}
        onClose={close} width="medium"
        onSubmit={(event) => {
          event.preventDefault();
          if (job.busy) return;
          if (!next) {
            if (hasSource) inspect();
          } else if (strategy === "replace" && document && hasContent(document.content)) setConfirm(true);
          else apply();
        }}
        actions={
          <>
            <Button type="button" onClick={close}>{t("library:cancel")}</Button>
            <Button type="submit" variant="contained" loading={job.busy} disabled={!hasSource}
              startIcon={next ? <CheckOutlined aria-hidden /> : <FindInPageOutlined aria-hidden />}>
              {t(next ? document ? "apply_import" : "continue" : "review_import")}
            </Button>
          </>
        }>
        <DialogSection>
          <ChoiceCards name="import-format" legend={t("format")} value={format}
            onChange={(value) => { resetReview(); setFormat(value); }}
            options={importFormats.map(({ value, label, Icon }) => ({ value, label, icon: <Icon /> }))} />
          {format === "sql" && (
            <EditorialSelectField label={t("source_dialect")} value={dialect} onChange={(event) => {
              resetReview();
              setDialect(event.target.value as SqlDialect);
            }}>
              {sqlDialects.map((engine) => <MenuItem key={engine} value={engine}>{t("library:dialects." + engine)}</MenuItem>)}
            </EditorialSelectField>
          )}
        </DialogSection>
        <DialogSection>
          <ChoiceCards name="import-source" legend={t("input_method")} value={sourceMode}
            onChange={(value) => { resetReview(); setDrag(false); setSourceMode(value); }}
            options={[
              { value: "file", label: t("source_file"), icon: <FilePresentOutlined /> },
              { value: "text", label: t("source_text"), icon: <ContentPasteOutlined /> },
            ]} />
          {sourceMode === "file" ? (
            <FileDrop data-active={drag}
              onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDrag(true); } }}
              onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDrag(false); }}
              onDrop={(event) => { event.preventDefault(); setDrag(false); chooseFile(event.dataTransfer.files); }}>
              <span className="drop-icon"><UploadFileOutlined aria-hidden /></span>
              <Typography id={id + "-file"} variant="body2" color={file ? "text.primary" : "text.secondary"}>
                {file ? <bdi>{file.name}</bdi> : t("drop_file")}
              </Typography>
              <Button type="button" variant="outlined" ref={fileButton}
                aria-describedby={id + "-file" + (issue ? " " + id + "-issue" : "")}
                onClick={() => fileInput.current?.click()} sx={{ minHeight: 44 }}>
                {t(file ? "change_file" : "select_file")}
              </Button>
              <input hidden ref={fileInput} type="file" accept=".json,.ddb,.dbml,.sql,application/json,text/plain"
                aria-label={t("select_file")}
                onChange={(event) => {
                  chooseFile(event.currentTarget.files);
                  event.currentTarget.value = "";
                }} />
              {issue && (
                <Typography id={id + "-issue"} role="status" variant="body2" color="error">
                  {description}{problem?.detail ? " · " + problem.detail : ""}
                </Typography>
              )}
            </FileDrop>
          ) : (
            <EditorialTextField id={id + "-input"} inputRef={textInput} multiline minRows={5} maxRows={10} dir="ltr"
              label={t("paste_text")} value={text} error={Boolean(problem)}
              onChange={(event) => { resetReview(); setText(event.target.value); }}
              helperText={issue ? <span role="status">{description}{problem?.detail ? " · " + problem.detail : ""}</span> : undefined}
              slotProps={{ htmlInput: { maxLength: importByteLimits[format], spellCheck: false } }}
              sx={{ fontFamily: "monospace", "& textarea": { fontFamily: "inherit" } }} />
          )}
        </DialogSection>
        {document && (
          <DialogSection>
            <ChoiceCards name="import-effect" legend={t("import_effect")} value={strategy}
              onChange={(value) => { setWriteError(false); setStrategy(value); }}
              options={[
                { value: "append", label: t("append"), icon: <AddOutlined /> },
                { value: "replace", label: t("replace"), icon: <PublishedWithChangesOutlined /> },
              ]} />
          </DialogSection>
        )}
        {job.busy && <Typography role="status" variant="body2" color="text.secondary">{t("analyzing")}</Typography>}
        {stale && <Alert severity="warning">{t("stale")}</Alert>}
        {writeError && <Alert severity="error">{t("stale")}</Alert>}
        {plan?.conflict && <Alert severity="error">{t("conflict." + plan.conflict.code, { name: plan.conflict.name })}</Alert>}
        {review && !stale && (
          <DialogSection title={t("review_summary")}>
            <FormatArea>
              <FormatRow aria-live="polite">
                <ReviewCard>
                  <Typography variant="subtitle2">{t("source")}</Typography>
                  <Typography variant="body2">{t("library:dialects." + review.source.database, { defaultValue: review.source.database })}</Typography>
                  <Typography variant="body2" color="text.secondary">{schemaSummary(review.source)}</Typography>
                </ReviewCard>
                {next && <ReviewCard>
                  <Typography variant="subtitle2">{t("result")}</Typography>
                  <Typography variant="body2">{t("library:dialects." + next.database, { defaultValue: next.database })}</Typography>
                  <Typography variant="body2" color="text.secondary">{schemaSummary(next)}</Typography>
                </ReviewCard>}
              </FormatRow>
            </FormatArea>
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
          </DialogSection>
        )}
      </WorkspaceDialog>
      {confirm && (
        <WorkspaceDialog open title={t("confirm_replace")} icon={<FactCheckOutlined />} onClose={() => setConfirm(false)} width="small"
          initialFocusRef={cancelReplaceButton}
          actions={
            <>
              <Button autoFocus ref={cancelReplaceButton} onClick={() => setConfirm(false)}>{t("library:cancel")}</Button>
              <Button color="error" variant="contained" onClick={apply} disabled={!next}>{t("replace")}</Button>
            </>
          }>
          <Typography>{t("confirm_replace_description")}</Typography>
          {!next && <Alert severity="warning">{t("stale")}</Alert>}
        </WorkspaceDialog>
      )}
    </>
  );
}
