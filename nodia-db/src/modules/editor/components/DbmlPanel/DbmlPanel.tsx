import ActionTooltip from "../../../../components/ActionTooltip";
import ActionIconButton from "../../../../components/ActionIconButton";
import EditorialAlert from "../../../../components/EditorialAlert";
import PanelTitle from "../../../../components/PanelTitle";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import StorageOutlined from "@mui/icons-material/StorageOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { diagramNotice } from "../../../library/application/feedback";
import type { DiagramDocument } from "../../../library/domain/document";
import { startDbmlParse } from "../../dbml/parseJob";
import { printDbml } from "../../dbml/projectDbml";
import { reconcileDbml } from "../../dbml/reconcileDbml";
import { maxDbmlBytes, type DbmlProblem, type DbmlSite } from "../../dbml/types";
import DbmlCode from "./DbmlCode";
import { DbmlFacts, DbmlHeader, DbmlSurface, ProblemDisclosure, Problems } from "./styles";

export interface DbmlPanelProps {
  document: DiagramDocument;
  draftKey?: string;
  open?: boolean;
  readOnly?: boolean;
  focusOnOpen?: boolean;
  onApply: (expected: DiagramDocument, next: DiagramDocument) => boolean;
  onClose: () => void;
  onSave?: () => void;
}

interface Draft {
  text: string;
  base: string;
  database: string;
}

type Mode = "check" | "blur" | "apply" | "save";
type Review = ReturnType<typeof reconcileDbml>;
type Checked = { draft: Draft; document: DiagramDocument; review: Review };

const drafts = new Map<string, Draft>();
const maxCachedDrafts = 6;

function cacheDraft(key: string, draft: Draft | null) {
  drafts.delete(key);
  if (!draft || draft.text.length + draft.base.length > maxDbmlBytes) return;
  drafts.set(key, draft);
  if (drafts.size > maxCachedDrafts) {
    const first = drafts.keys().next().value;
    if (first !== undefined) drafts.delete(first);
  }
}

export default function DbmlPanel({
  document, draftKey, open = true, readOnly = false, focusOnOpen = true, onApply, onClose, onSave,
}: DbmlPanelProps) {
  const { t } = useTranslation("dbml");
  const titleId = useId();
  const inputId = useId();
  const problemId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const key = draftKey ?? document.id;
  const projected = useMemo(() => printDbml(document.content), [document.content]);
  const [local, setLocal] = useState<{ key: string; draft: Draft | null }>(
    () => ({ key, draft: drafts.get(key) ?? null }),
  );
  const draft = local.key === key ? local.draft : drafts.get(key) ?? null;
  const stale = draft !== null && (draft.base !== projected || draft.database !== document.database);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [requested, setRequested] = useState<{ draft: Draft; document: DiagramDocument; mode: Mode } | null>(null);
  const [confirmation, setConfirmation] = useState<{ entry: Checked; save: boolean } | null>(null);
  const [reload, setReload] = useState<Draft | null>(null);
  const [conflicted, setConflicted] = useState<Draft | null>(null);

  const evaluation = checked && checked.draft === draft && checked.document === document ? checked : null;
  const pending = confirmation?.entry === evaluation ? confirmation : null;
  const confirmReload = reload !== null && reload === draft;
  const isOutdated = stale || conflicted !== null && conflicted === draft;
  const problems: DbmlProblem[] = evaluation?.review.ok === false ? evaluation.review.problems : [];
  const workerProblem = problems.some(({ code }) => code === "worker");

  const focusSurface = useEffectEvent(() => {
    if (!open || readOnly || !focusOnOpen) return;
    if (window.matchMedia?.("(pointer: fine)").matches) editor.current?.focus();
    else heading.current?.focus();
  });

  useEffect(() => { focusSurface(); }, [open, key]);

  function saveDraft(next: Draft | null) {
    cacheDraft(key, next);
    setLocal({ key, draft: next });
    setChecked(null);
    setRequested(null);
    setConfirmation(null);
    setReload(null);
    setConflicted(null);
  }

  function goTo(site: DbmlSite) {
    const area = editor.current;
    if (!area) return;
    area.focus({ preventScroll: true });
    area.setSelectionRange(site.offset, Math.min(site.offset + 1, area.value.length));
    const lineHeight = Number.parseFloat(getComputedStyle(area).lineHeight);
    if (Number.isFinite(lineHeight)) area.scrollTop = Math.max(0, site.line - 3) * lineHeight;
  }

  function accept(entry: Checked, save: boolean, confirm = false) {
    if (!entry.review.ok || readOnly || isOutdated || entry.document !== document || entry.draft !== draft) return;
    if (entry.review.removed && !confirm) {
      setConfirmation({ entry, save });
      return;
    }
    if (entry.review.document === document || onApply(document, entry.review.document)) {
      saveDraft(null);
      if (save) onSave?.();
    } else {
      setConflicted(entry.draft);
    }
  }

  const publish = useEffectEvent((review: Review, checkedDraft: Draft, expected: DiagramDocument, mode: Mode) => {
    if (!open || readOnly || isOutdated || draft !== checkedDraft || document !== expected) return;
    const entry = { draft: checkedDraft, document: expected, review };
    setChecked(entry);
    if (mode === "check") return;
    if (review.ok) accept(entry, mode === "save");
    else if (mode !== "blur" && review.problems.length && review.problems[0].code !== "worker") goTo(review.problems[0]);
  });

  useEffect(() => {
    if (!open || readOnly || !draft || isOutdated || evaluation) return;
    const submission = requested?.draft === draft && requested.document === document ? requested : null;
    const mode = submission?.mode ?? "check";
    let current = true;
    let job: ReturnType<typeof startDbmlParse> | undefined;
    const delay = window.setTimeout(() => {
      job = startDbmlParse(draft.text);
      void job.result.then((result) => {
        if (!current || !result) return;
        const review = result.ok ? reconcileDbml(document, result.projection) : result;
        publish(review, draft, document, mode);
      });
    }, submission ? 0 : 500);
    return () => {
      current = false;
      window.clearTimeout(delay);
      job?.cancel();
    };
  }, [document, draft, evaluation, isOutdated, open, readOnly, requested]);

  function validate(mode: Mode) {
    if (readOnly || isOutdated || confirmReload) return;
    if (pending) {
      if (mode === "save" && !pending.save) setConfirmation({ entry: pending.entry, save: true });
      return;
    }
    if (!draft) {
      if (mode === "save") onSave?.();
      return;
    }
    if (evaluation) {
      if (mode === "check") setChecked(null);
      else if (evaluation.review.ok) { accept(evaluation, mode === "save"); return; }
      else if (!workerProblem) {
        if ((mode === "apply" || mode === "save") && problems[0]) goTo(problems[0]);
        return;
      } else setChecked(null);
    }
    setRequested({ draft, document, mode });
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const letter = event.key.toLowerCase();
    if (event.key === "Escape" || (event.altKey && letter === "e")) {
      event.preventDefault();
      event.stopPropagation();
      if (pending) setConfirmation(null);
      else if (confirmReload) setReload(null);
      else onClose();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && letter === "s") {
      event.preventDefault();
      event.stopPropagation();
      validate("save");
    }
  }

  const source = draft?.text ?? projected;
  const schema = evaluation?.review.ok ? evaluation.review.document.content : document.content;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(source);
      sileo.success(diagramNotice(t("copied")));
    } catch {
      const area = editor.current;
      area?.focus();
      area?.select();
      sileo.error(diagramNotice(t("copyError")));
    }
  }

  const status = readOnly ? "readOnly" : isOutdated ? "outdated" : problems.length ? "error"
    : !draft ? "clean" : evaluation ? "ready" : "checking";

  return (
    <DbmlSurface hidden={!open} aria-labelledby={titleId} onKeyDown={handleKeys}>
      <DbmlHeader>
        <PanelTitle id={titleId} tabIndex={-1} ref={heading}>{t("title")}</PanelTitle>
        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
          <ActionTooltip title={t("copy")}>
            <ActionIconButton size="small" aria-label={t("copy")} data-dbml-action onClick={() => void copyCode()}>
              <ContentCopyOutlined fontSize="small" aria-hidden />
            </ActionIconButton>
          </ActionTooltip>
          <ActionTooltip title={t("close")}>
            <ActionIconButton size="small" aria-label={t("close")} data-dbml-action onClick={onClose}>
              <CloseOutlined fontSize="small" aria-hidden />
            </ActionIconButton>
          </ActionTooltip>
        </Stack>
      </DbmlHeader>
      <DbmlFacts>
        <li><StorageOutlined aria-hidden />{t("tableCount", { count: schema.tables.length })}</li>
        <li><KeyOutlined aria-hidden />{t("relationshipCount", { count: schema.relationships.length })}</li>
      </DbmlFacts>
      <DbmlCode
        id={inputId}
        ref={editor}
        dir="ltr"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        wrap="off"
        value={source}
        aria-label={t("label")}
        readOnly={readOnly}
        aria-invalid={problems.length > 0 || undefined}
        aria-describedby={problems.length ? problemId : undefined}
        onChange={(event) => {
          const text = event.target.value;
          saveDraft(text === projected ? null : {
            text, base: draft?.base ?? projected, database: draft?.database ?? document.database,
          });
        }}
        onBlur={(event) => {
          // Appearance controls should leave the editor draft and undo history intact.
          if (event.relatedTarget instanceof HTMLElement
            && event.relatedTarget.closest("header:not(main *), [data-dbml-action]")) return;
          validate("blur");
        }}
      />
      <Typography id={problemId} variant="caption" color="text.secondary" role="status">
        {problems.length ? t("problemCount", { count: problems.length }) + " · " + t(status) : t(status)}
      </Typography>
      <ProblemDisclosure open={problems.length > 0}>
        <summary data-dbml-action aria-label={status === "checking" || status === "outdated"
          ? t("problems") : t("problems") + " · " + t("problemCount", { count: problems.length })}>
          <WarningAmberOutlined aria-hidden fontSize="small" color={problems.length ? "warning" : "disabled"} />
          {t("problems")}
          {status !== "checking" && status !== "outdated" && (
            <span aria-hidden data-problem-count>{problems.length}</span>
          )}
          <ExpandMoreOutlined aria-hidden fontSize="small" />
        </summary>
        {problems.length > 0 ? (
          <Problems aria-label={t("problemCount", { count: problems.length })}>
            {problems.map((problem, index) => (
              <li key={problem.code + ":" + problem.offset + ":" + index}>
                {problem.code === "worker" ? (
                  <Typography variant="body2" sx={{ py: 0.75 }}>{t("problem.worker")}</Typography>
                ) : <Button data-dbml-action size="small" color="error" onClick={() => goTo(problem)}>
                  <Box component="span">
                    {t("position", { line: problem.line, column: problem.column }) + " · " + t("problem." + problem.code)}
                    {problem.detail && <> <bdi>{problem.detail}</bdi></>}
                  </Box>
                </Button>}
              </li>
            ))}
          </Problems>
        ) : <Typography variant="caption" color="text.secondary" sx={{ display: "block", px: 1, pb: 1 }}>
          {t(status === "checking" || status === "outdated" ? status : "noProblems")}
        </Typography>}
      </ProblemDisclosure>
      {!readOnly && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", justifyContent: "flex-end" }}>
          {isOutdated && !confirmReload && (
            <Button data-dbml-action onClick={() => setReload(draft)}>{t("reload")}</Button>
          )}
          {workerProblem && (
            <Button data-dbml-action variant="outlined" onClick={() => {
              editor.current?.focus({ preventScroll: true });
              validate("check");
            }}>{t("retry")}</Button>
          )}
          <Button
            data-dbml-action
            variant="contained"
            disabled={!draft || isOutdated || Boolean(pending) || confirmReload}
            onClick={() => validate("apply")}
          >
            {t("apply")}
          </Button>
        </Stack>
      )}
      {!readOnly && pending?.entry.review.ok && !isOutdated && (
        <EditorialAlert severity="warning">
          {t("confirmRemove", { count: pending.entry.review.removed })}
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button data-dbml-action onClick={() => setConfirmation(null)}>{t("cancel")}</Button>
            <Button data-dbml-action color="error" onClick={() => accept(pending.entry, pending.save, true)}>{t("confirmApply")}</Button>
          </Stack>
        </EditorialAlert>
      )}
      {!readOnly && confirmReload && (
        <EditorialAlert severity="warning">
          {t("reloadConfirm")}
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button data-dbml-action onClick={() => setReload(null)}>{t("keep")}</Button>
            <Button data-dbml-action color="error" onClick={() => saveDraft(null)}>{t("reload")}</Button>
          </Stack>
        </EditorialAlert>
      )}
    </DbmlSurface>
  );
}
