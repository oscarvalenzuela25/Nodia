import { useEffect, useId, useRef, useState, type Ref } from "react";
import { Alert, Button, Paper, Stack, Typography } from "@mui/material";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import CvDocumentLoading from "../CvDocumentLoading";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import useAuthStore from "../../../../store/authStore";
import type { NodiaAiSelection } from "../../../nodiaAi/infrastructure/types";
import { useProfileScope } from "../../infrastructure/profiles";
import { cvVersionLanguages, fetchCvDraftPdf, prepareCvPdf, readCvVersion, readCvVersionContent,
  replaceCvVersion, saveCvVersionContent, type CvVersionDetail, type CvVersionLanguage, type CvVersionSummary,
} from "../../infrastructure/pdfVersions";
import { cvPdfErrorMessage, notifyCvPdfError } from "../../infrastructure/pdfFeedback";
import { copySavedCvDraft, useCvCatalog, useCvEligibility, useCvHttpNotice } from "../../infrastructure/generations";
import { sameCvSelection } from "../../infrastructure/generationSchema";
import { cvHttpStatus, type CvGenerationView } from "../../infrastructure/useCvGenerationWorkflow";
import { CvAiEditDialog } from "../CvAiEditDialog/CvAiEditDialog";
import CvModelSelector from "../CvModelSelector";
import { cvVersionLabel } from "../CvSavedVersions/versionPresentation";
import type { CvGenerationHandle } from "./CvGeneration";
import CvMarkdownEditor from "./CvMarkdownEditor";

const action = { minHeight: 44, width: { xs: "100%", sm: "fit-content" } };
const readOptions = { retry: false, gcTime: 0, meta: { errorNotification: "handled-locally" } } as const;

type Target = { version: CvVersionSummary; language: CvVersionLanguage };
type Props = { target: Target; ref?: Ref<CvGenerationHandle>; onDenial: () => void; onBack: () => void };

export default function CvSavedEditor({ target, ref, onDenial, onBack }: Props) {
  const { t } = useTranslation("nodiaCv");
  const { scope, active } = useProfileScope();
  const cache = useQueryClient();
  const [choice, setChoice] = useState<CvVersionLanguage>(target.language);
  const [editingWithAi, setEditingWithAi] = useState(false);
  const aiPanelId = useId();
  const aiTrigger = useRef<HTMLButtonElement>(null);
  const restoreAiFocus = useRef(false);
  const versionKey = [...scope, "version", target.version.id] as const;
  const detail = useQuery({
    ...readOptions, queryKey: versionKey, enabled: active,
    queryFn: ({ queryKey, signal }) => readCvVersion(queryKey[4], { version: queryKey[2], signal }),
  });
  const version = detail.data;
  const languages = cvVersionLanguages(version ?? target.version);
  const language = languages.includes(choice) ? choice : (version?.language ?? target.version.language);
  const contentKey = [...versionKey, "markdown", language, version?.content_revision] as const;
  const content = useQuery({
    ...readOptions, queryKey: contentKey, enabled: active && Boolean(version),
    queryFn: ({ queryKey, signal }) => readCvVersionContent(queryKey[4], queryKey[6], { version: queryKey[2], signal }),
    placeholderData: (previous, query) => query?.queryKey.at(-2) === language ? previous : undefined,
  });
  useCvHttpNotice(detail.error, onDenial);
  useCvHttpNotice(content.error, onDenial);
  const busy = detail.isFetching || content.isFetching || editingWithAi;

  useEffect(() => {
    const trigger = aiTrigger.current;
    if (busy || !restoreAiFocus.current || !trigger) return;
    restoreAiFocus.current = false;
    if (trigger.ownerDocument.activeElement === trigger.ownerDocument.body) trigger.focus();
  }, [busy]);

  function closeAiEditor() {
    restoreAiFocus.current = true;
    setEditingWithAi(false);
  }

  function valid() {
    const auth = useAuthStore.getState();
    return auth.user?.id === scope[1] && auth.sessionVersion === scope[2];
  }

  function updated(next: CvVersionDetail, markdown?: string) {
    if (!valid()) return;
    if (markdown !== undefined) {
      cache.setQueryData([...versionKey, "markdown", language, next.content_revision], markdown);
    }
    cache.setQueryData(versionKey, next);
    void cache.invalidateQueries({ queryKey: [...scope, "versions"] });
    sileo.success({ title: t("version_actions.saved") });
  }

  async function save(markdown: string, revision: number) {
    if (!version || !valid()) return false;
    try {
      const next = await saveCvVersionContent({ ...version, content_revision: revision }, language, markdown, { version: scope[2] });
      updated(next, markdown);
      return valid();
    } catch (error) {
      if (valid()) {
        notifyCvPdfError(error, onDenial);
        if (cvHttpStatus(error) === 409) void detail.refetch();
      }
      return false;
    }
  }

  const failure = detail.error ?? content.error;
  const pendingContent = (
    <>
      <Button variant="outlined" sx={action} onClick={onBack}>{t("versions_open_history")}</Button>
      {(detail.isLoading || content.isLoading) && !failure && <CvDocumentLoading minHeight={224} framed />}
    </>
  );

  return (
    <Stack spacing={2}>
      {version ? <CvMarkdownEditor ref={ref} title={cvVersionLabel(version, t)} languages={languages}
        language={language} markdown={content.data} pendingContent={pendingContent} revision={version.content_revision ?? 1}
        busy={busy}
        onSave={save} onLanguage={setChoice} onBack={onBack}
        aiAction={version.kind === "profile" ? undefined : disabled => (
          <Button ref={aiTrigger} variant="outlined" startIcon={<AutoAwesomeOutlined />} sx={action} disabled={disabled}
            aria-expanded={editingWithAi} aria-controls={editingWithAi ? aiPanelId : undefined}
            onClick={() => setEditingWithAi(true)}>{t("ai_edit.open")}</Button>
        )}
        aiPanel={editingWithAi && <CvSavedAiEdit id={aiPanelId} version={version} language={language} sessionVersion={scope[2]}
          onUpdated={updated} onClose={closeAiEditor} onDenial={onDenial} />} /> : pendingContent}
      {failure && <Alert severity="error" action={<Button color="inherit" disabled={detail.isFetching || content.isFetching}
        onClick={() => { if (detail.error) void detail.refetch(); else void content.refetch(); }}>
        {t("core:retry")}
      </Button>}>{cvPdfErrorMessage(failure)}</Alert>}
    </Stack>
  );
}

function CvSavedAiEdit({ id, version, language, sessionVersion, onUpdated, onClose, onDenial }: {
  id: string;
  version: CvVersionDetail;
  language: CvVersionLanguage;
  sessionVersion: number;
  onUpdated: (version: CvVersionDetail) => void;
  onClose: () => void;
  onDenial: () => void;
}) {
  const { t } = useTranslation("nodiaCv");
  const heading = useRef<HTMLHeadingElement>(null);
  const [model, setModel] = useState<NodiaAiSelection | null>(null);
  const [candidate, setCandidate] = useState<NodiaAiSelection | null>(null);
  const [dirty, setDirty] = useState(false);
  const [base, setBase] = useState<{ draft: CvGenerationView; version: CvVersionDetail } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const copyKey = useRef<string | null>(null);
  const replacementKeys = useRef(new Map<string, string>());
  const lock = useRef(false);
  const catalog = useCvCatalog(true);
  const eligibility = useCvEligibility(dirty ? candidate : model, true);
  useCvHttpNotice(catalog.error, onDenial);
  useCvHttpNotice(eligibility.error, onDenial);
  const connections = catalog.data?.pages.flatMap(page => page.items) ?? [];
  const source = connections.find(connection => connection.connection_id === model?.connection_id);
  const ready = Boolean(model && !dirty && source?.is_active && !catalog.isFetching && !catalog.isError &&
    !eligibility.isFetching && eligibility.data?.eligible && sameCvSelection(eligibility.data.selection, model));

  useEffect(() => { heading.current?.focus(); }, []);

  async function prepare() {
    if (!ready || lock.current) return;
    copyKey.current ??= crypto.randomUUID();
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const draft = await copySavedCvDraft(version, copyKey.current, sessionVersion, language);
      setBase({ draft, version });
      sileo.success({ title: t("version_actions.ai_ready") });
    } catch (failure) {
      if (cvHttpStatus(failure) === 410) copyKey.current = null;
      setError(failure);
      notifyCvPdfError(failure, onDenial);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Stack component={Paper} variant="outlined" id={id} role="region" aria-label={t("ai_edit.open")}
      spacing={2} sx={theme => theme.editorial
        ? { pt: 2, minWidth: 0, border: 0, borderTop: 1, borderColor: "divider", borderRadius: 0, bgcolor: "transparent" }
        : { p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
      <Typography ref={heading} component="h3" variant="h6" tabIndex={-1} sx={{ scrollMarginBlock: "4rem" }}>
        {t("ai_edit.open")}
      </Typography>
      <Typography variant="body2" color="text.secondary">{t("version_actions.ai_scope")}</Typography>
      <CvModelSelector connections={connections} selection={model} onSelectionChange={setCandidate}
        onDirtyChange={setDirty} onApply={setModel} eligibility={eligibility.data ?? null}
        eligibilityBusy={eligibility.isFetching} eligibilityError={eligibility.error ? getHttpErrorMessage(eligibility.error) : null}
        onRetryEligibility={() => void eligibility.refetch()} isLoading={catalog.isLoading} isFetching={catalog.isFetching}
        isSaving={false} readOnly={busy || Boolean(base)} error={catalog.error ? getHttpErrorMessage(catalog.error) : null}
        onRetry={() => void catalog.refetch()} hasMore={catalog.hasNextPage}
        onLoadMore={() => { if (!catalog.isFetching) void catalog.fetchNextPage(); }} />
      {error !== null && <Alert severity="error">{cvPdfErrorMessage(error)}</Alert>}
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1 }}>
        <Button variant="contained" sx={action} loading={busy} disabled={!ready || Boolean(base)}
          onClick={() => void prepare()}>{t("version_actions.ai_continue")}</Button>
        <Button variant="outlined" sx={action} disabled={busy || Boolean(base)} onClick={onClose}>{t("core:cancel")}</Button>
      </Stack>
      {base && model && <CvAiEditDialog base={base.draft} selection={model} connectionLabel={source?.label}
        onClose={() => { setBase(null); onClose(); }} onDenial={onDenial}
        onApply={async next => {
          const revision = next.receipt.review?.revision;
          if (!revision) return "stale";
          const context = { version: sessionVersion };
          try {
            const artifact = await prepareCvPdf(next.receipt.id, { revision, template: base.version.template, language }, context);
            await fetchCvDraftPdf(artifact, context);
            const key = replacementKeys.current.get(artifact.id) ?? crypto.randomUUID();
            replacementKeys.current.set(artifact.id, key);
            onUpdated(await replaceCvVersion(base.version, artifact, key, context));
            return "applied";
          } catch (failure) {
            notifyCvPdfError(failure, onDenial);
            return cvHttpStatus(failure) === 409 ? "stale" : "unavailable";
          }
        }} />}
    </Stack>
  );
}
