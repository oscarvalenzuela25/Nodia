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
import { Box, Button, MenuItem, Typography } from "@mui/material";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialAlert from "../../../components/EditorialAlert";
import EditorialSelectField from "../../../components/EditorialSelectField";
import EditorialTextField from "../../../components/EditorialTextField";
import ChoiceCards from "../../../components/ChoiceCards";
import { ConfirmDialog, DialogSection, WorkspaceDialog } from "../../../components/WorkspaceDialog";
import type { DiagramDocument } from "../../library/domain/document";
import { importByteLimits, isSqlDialect, sqlDialects, type ImportFormat, type ImportProblem, type SqlDialect } from "../application/formatTypes";
import { readImport } from "../application/readImport";
import { fitsDiagram, hasContent, planImport, type ImportMode } from "../domain/importPlan";
import AgentImportInstructions from "./AgentImportInstructions";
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
  const [agentMode, setAgentMode] = useState(false);
  const [agentDraft, setAgentDraft] = useState<string>();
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
  const sourceArea = useRef<HTMLDivElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewTrigger = useRef<Element | null>(null);
  const job = useFormatJob();

  const stale = Boolean(review && (review.target?.id !== document?.id ||
    review.target?.database !== document?.database || review.target?.content !== document?.content));
  const plan = useMemo(
    () => document && review && !stale ? planImport(document, review.source, strategy) : undefined,
    [document, review, stale, strategy],
  );
  const next = review && !stale && !plan?.conflict ? plan?.document ?? review.source : undefined;
  const warnings = useMemo(() => review && !stale ? [
    ...review.warnings,
    ...(plan?.renamed ?? []).map(({ from, to }) => t("renamed_import", { from, to })),
    ...(plan?.conversions ?? []).map(({ from, to }) => t("type_conversion", { from, to })),
    ...(plan?.limitations ?? []).map(({ code, name }) => t("editor:diagnostics." + code, { name: name ?? "" })),
  ] : [], [review, stale, plan, t]);
  const sourceCounts = useMemo(() => review && describeContent(review.source), [review]);
  const resultCounts = useMemo(() => next === review?.source ? sourceCounts : next && describeContent(next), [next, review, sourceCounts]);

  useLayoutEffect(() => {
    if (!review && !problem) return;
    const trigger = reviewTrigger.current;
    reviewTrigger.current = null;
    const target = review ? reviewHeading.current : sourceMode === "file" ? fileButton.current : textInput.current;
    if (!trigger || !target) return;
    const { activeElement } = target.ownerDocument;
    // Disabling the submit control can leave focus on a container in the focus trap.
    if (activeElement === trigger || activeElement?.contains(target)) {
      target.focus({ preventScroll: true });
      const details = review ? target : sourceArea.current;
      details?.scrollIntoView?.({ block: review ? "start" : "end", inline: "nearest" });
    }
  }, [review, problem, sourceMode]);

  useLayoutEffect(() => {
    if (agentMode) textInput.current?.focus();
  }, [agentMode]);

  function resetReview() {
    reviewTrigger.current = null;
    job.cancel();
    setReview(undefined);
    setProblem(undefined);
    setWriteError(false);
  }

  function toggleAgentMode() {
    if (!agentMode) {
      resetReview();
      setDrag(false);
      setFormat("dbml");
      setSourceMode("text");
    }
    setAgentMode(!agentMode);
  }

  function chooseFile(files: FileList | null) {
    if (!files?.length) return;
    resetReview();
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

  function inspect(activeElement: Element | null) {
    reviewTrigger.current = activeElement;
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
          setProblem(result.ok ? { code: "size" } : result.problem);
        }
      },
      () => setProblem({ code: "worker" }),
    );
  }

  function apply() {
    if (next && !onApply(next)) {
      setWriteError(true);
    }
  }

  function schemaSummary({ tables, fields, relationships, other }: ReturnType<typeof describeContent>) {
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
        onClose={close} width="medium" placement="start" descriptionPlacement="body"
        feedback={job.busy && (
          <Typography role="status" variant="body2" color="text.secondary" sx={{ flex: "1 1 100%" }}>
            {t("analyzing")}
          </Typography>
        )}
        onSubmit={(event) => {
          event.preventDefault();
          if (job.busy) return;
          if (!next) {
            if (hasSource) inspect(event.currentTarget.ownerDocument.activeElement);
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
          <ChoiceCards name="import-format" legend={t("format")} value={format} layout="compact"
            onChange={(value) => { resetReview(); setAgentMode(false); setFormat(value); }}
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
          <Button type="button" variant="outlined" onClick={toggleAgentMode} aria-expanded={agentMode}
            aria-controls={agentMode ? `${id}-agent` : undefined} startIcon={<ContentPasteOutlined aria-hidden />}
            sx={{ alignSelf: "flex-start", minHeight: 44 }}>
            {t("agent.paste")}
          </Button>
          <ChoiceCards name="import-source" legend={t("input_method")} value={sourceMode}
            onChange={(value) => { resetReview(); setDrag(false); setAgentMode(false); setSourceMode(value); }}
            options={[
              { value: "file", label: t("source_file"), icon: <FilePresentOutlined /> },
              { value: "text", label: t("source_text"), icon: <ContentPasteOutlined /> },
            ]} />
          <FormatArea ref={sourceArea} sx={{ scrollMarginBlockEnd: "0.75rem" }}>
            {sourceMode === "file" ? (
              <FileDrop data-active={drag}
                sx={{
                  gridTemplateColumns: "auto minmax(0, 1fr)",
                  alignItems: "center",
                  justifyItems: "start",
                  textAlign: "start",
                  px: 1.5,
                  py: 1.25,
                  "& > .MuiButton-root": { gridColumn: "1 / -1", width: "100%", minHeight: 44 },
                  "& > .MuiAlert-root": { gridColumn: "1 / -1", width: "100%" },
                  "@container (min-width: 26rem)": {
                    gridTemplateColumns: "auto minmax(0, 1fr) auto",
                    "& > .MuiButton-root": { gridColumn: "auto", width: "auto" },
                  },
                }}
                onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDrag(true); } }}
                onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDrag(false); }}
                onDrop={(event) => { event.preventDefault(); setDrag(false); chooseFile(event.dataTransfer.files); }}>
                <span className="drop-icon"><UploadFileOutlined aria-hidden /></span>
                <Typography id={id + "-file"} variant="body2" color={file ? "text.primary" : "text.secondary"}>
                  {file ? <bdi>{file.name}</bdi> : t("drop_file")}
                </Typography>
                <Button type="button" variant="outlined" ref={fileButton}
                  aria-describedby={id + "-file" + (issue ? " " + id + "-issue" : "")}
                  onClick={() => fileInput.current?.click()}>
                  {t(file ? "change_file" : "select_file")}
                </Button>
                <input hidden ref={fileInput} type="file" accept=".json,.ddb,.dbml,.sql,application/json,text/plain"
                  aria-label={t("select_file")}
                  onChange={(event) => {
                    chooseFile(event.currentTarget.files);
                    event.currentTarget.value = "";
                  }} />
                {issue && <EditorialAlert id={id + "-issue"} role="status" severity="error">
                  {description}{problem?.detail ? " · " + problem.detail : ""}
                </EditorialAlert>}
              </FileDrop>
            ) : (
              <EditorialTextField id={id + "-input"} inputRef={textInput} multiline minRows={5} maxRows={10} dir="ltr"
                label={t("paste_text")} value={text} error={Boolean(problem)}
                onChange={(event) => { resetReview(); setText(event.target.value); }}
                helperText={issue ? <span role="status">{description}{problem?.detail ? " · " + problem.detail : ""}</span>
                  : agentMode ? t("agent.paste_hint") : undefined}
                slotProps={{ htmlInput: { maxLength: importByteLimits[format], spellCheck: false } }}
                sx={{ width: "100%", "& textarea": { fontFamily: "ui-monospace, Consolas, Monaco, monospace" } }} />
            )}
          </FormatArea>
          {agentMode && <AgentImportInstructions id={`${id}-agent`} draft={agentDraft} onChange={setAgentDraft} />}
        </DialogSection>
        {document && (
          <DialogSection>
            {agentMode && <Typography variant="body2" color="text.secondary">
              {t("agent.target", { name: document.name })}
            </Typography>}
            <ChoiceCards name="import-effect" legend={t("import_effect")} value={strategy}
              onChange={(value) => { setWriteError(false); setStrategy(value); }}
              options={[
                { value: "append", label: t("append"), description: t("append_import_description"), icon: <AddOutlined /> },
                { value: "replace", label: t("replace"), description: t("replace_import_description"), icon: <PublishedWithChangesOutlined /> },
              ]} />
          </DialogSection>
        )}
        {stale && <EditorialAlert severity="warning">{t("stale")}</EditorialAlert>}
        {writeError && !confirm && !stale && <EditorialAlert severity="error">{t("import_apply_error")}</EditorialAlert>}
        {review && !stale && sourceCounts && (
          <DialogSection>
            <Typography ref={reviewHeading} tabIndex={-1} component="h3" variant="subtitle2"
              sx={{ fontWeight: 700, scrollMarginBlockStart: "0.75rem", "&:focus-visible": { outlineOffset: 2 } }}>
              {t("review_summary")}
            </Typography>
            {plan?.conflict && <EditorialAlert severity="error">{t("conflict." + plan.conflict.code, { name: plan.conflict.name })}</EditorialAlert>}
            <FormatArea>
              <FormatRow aria-live="polite">
                <ReviewCard>
                  <Typography variant="subtitle2">{t("source")}</Typography>
                  <Typography variant="body2">{t("library:dialects." + review.source.database, { defaultValue: review.source.database })}</Typography>
                  <Typography variant="body2" color="text.secondary">{schemaSummary(sourceCounts)}</Typography>
                </ReviewCard>
                {next && resultCounts && <ReviewCard>
                  <Typography variant="subtitle2">{t("result")}</Typography>
                  <Typography variant="body2">{t("library:dialects." + next.database, { defaultValue: next.database })}</Typography>
                  <Typography variant="body2" color="text.secondary">{schemaSummary(resultCounts)}</Typography>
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
            <FormatWarnings warnings={warnings} />
          </DialogSection>
        )}
      </WorkspaceDialog>
      {confirm && document && (
        <ConfirmDialog title={t("confirm_replace")} description={t("confirm_replace_description", { name: document.name })}
          icon={<FactCheckOutlined />} cancelLabel={t("library:cancel")} confirmLabel={t("replace")}
          onCancel={() => setConfirm(false)} onConfirm={apply} disabled={!next}
          error={!next ? t("stale") : writeError ? t("import_apply_error") : undefined} />
      )}
    </>
  );
}
