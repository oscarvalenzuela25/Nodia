import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Alert, Box, Button, Divider, Stack, ToggleButton, Typography } from "@mui/material";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import useAuthStore from "../../../../store/authStore";
import { cvPdfErrorMessage, isCvVersionNameConflict, notifyCvPdfError } from "../../infrastructure/pdfFeedback";
import { useCvHttpNotice } from "../../infrastructure/generations";
import { cvDefaultPdfTemplate, cvPdfTemplateSchema } from "../../infrastructure/generationSchema";
import {
  cvVersionErrorCode, fetchCvDraftPdf, nextCvVersionNumber, prepareCvPdf, saveCvVersion,
  type CvPdfArtifact, type CvPdfTemplate, type CvVerifiedBytes,
} from "../../infrastructure/pdfVersions";
import { profileAccessDenied, profileWriteMayHaveCommitted, useProfileScope } from "../../infrastructure/profiles";
import { cvHttpStatus } from "../../infrastructure/useCvGenerationWorkflow";
import { cvVersionDefaultName } from "../../infrastructure/versionNames";
import CvPdfReview from "../CvPdfReview";
import { cvPrimaryHover } from "../CvGeneration/styles";
import CvVersionNameDialog from "../CvVersionNameDialog";

const action = { minHeight: 44, width: { xs: "100%", sm: "auto" } };
type ArtifactState = { artifact: CvPdfArtifact; bytes: CvVerifiedBytes | null };
export type CvDraftPdfHandle = { saveForExit: () => Promise<boolean | null> };

type Props = {
  ref?: Ref<CvDraftPdfHandle>;
  generationId: string;
  revision: number;
  language: CvPdfArtifact["language"];
  nameTitle: string;
  alternate?: { generationId: string; revision: number; language: CvPdfArtifact["language"] };
  waitingForLanguage?: boolean;
  initialTemplate?: CvPdfTemplate;
  active: boolean;
  disabled: boolean;
  onDenial: () => void;
  onRefresh: () => void;
  onOpenVersions: () => void;
  onSaved?: () => void;
  onSavingChange?: (saving: boolean) => void;
  onTemplateChange?: (template: CvPdfTemplate) => void;
};

export default function CvDraftPdf({
  ref, generationId, revision, language, nameTitle, alternate, waitingForLanguage, initialTemplate = cvDefaultPdfTemplate, active, disabled,
  onDenial, onRefresh, onOpenVersions, onSaved, onSavingChange, onTemplateChange,
}: Props) {
  const { t } = useTranslation("nodiaCv");
  const { scope } = useProfileScope();
  const cache = useQueryClient();
  const [template, setTemplate] = useState(initialTemplate);
  const [result, setResult] = useState<ArtifactState | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [readError, setReadError] = useState<unknown>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [savedNumber, setSavedNumber] = useState<number>();
  const [nameTarget, setNameTarget] = useState<ArtifactState | null>(null);
  const [ambiguousName, setAmbiguousName] = useState<string>();
  const flight = useRef<AbortController | null>(null);
  const saveLock = useRef(false);
  const resolveName = useRef<((saved: boolean | null) => void) | null>(null);
  const saveKeys = useRef(new Map<string, string>());
  const mounted = useRef(false);

  const nextNumber = useQuery({
    queryKey: [scope[0], scope[1], scope[2], "next-version-number", nameTarget?.artifact.id],
    enabled: active && nameTarget !== null,
    gcTime: 0,
    retry: false,
    meta: { errorNotification: "handled-locally" },
    queryFn: ({ signal }) => nextCvVersionNumber({ version: scope[2], signal }),
  });
  useCvHttpNotice(nextNumber.error, onDenial);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => () => {
    flight.current?.abort();
    flight.current = null;
  }, [active, generationId, revision, template]);
  useEffect(() => () => {
    resolveName.current?.(null);
    resolveName.current = null;
  }, [active, generationId, revision]);
  const expiresAt = result?.artifact.expires_at;
  useEffect(() => {
    if (!expiresAt) return;
    const expiration = Date.parse(expiresAt);
    const retire = () => {
      if (Date.now() < expiration) return;
      setResult(null);
    };
    const timer = window.setTimeout(retire, Math.max(0, expiration - Date.now() + 1));
    document.addEventListener("visibilitychange", retire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", retire);
    };
  }, [expiresAt]);

  if (!active && (result || preparing || nameTarget)) {
    setResult(null);
    setPreparing(false);
    setNameTarget(null);
  }
  const sameActor = () => {
    const state = useAuthStore.getState();
    return state.user?.id === scope[1] && state.sessionVersion === scope[2];
  };
  const currentView = () => mounted.current && sameActor();
  const clearedByHttp = (error: unknown) => [401, 403, 404, 410].includes(cvHttpStatus(error) ?? 0);
  const staleSave = cvHttpStatus(saveError) === 410 ||
    ["nodiaCv:stale_draft", "nodiaCv:pdf_stale", "nodiaCv:draft_not_ready"].includes(cvVersionErrorCode(saveError) ?? "");
  const stale = [409, 410].includes(cvHttpStatus(readError) ?? 0) || staleSave;
  const artifact = result?.artifact;
  const matchesCurrentDraft = (pdf: CvPdfArtifact) =>
    pdf.generation_id === generationId && pdf.revision === revision &&
    pdf.language === language && pdf.template === template && Date.parse(pdf.expires_at) > Date.now();
  const namePendingArtifactUnavailable = nameTarget !== null && nameTarget.artifact.id !== artifact?.id;

  const choose = (next: CvPdfTemplate) => {
    if (template === next || disabled || flight.current || saveLock.current) return;
    setTemplate(next);
    onTemplateChange?.(next);
    setResult(null);
    setReadError(null);
    setSaveError(null);
    setAmbiguousName(undefined);
  };
  const prepare = async (): Promise<ArtifactState | null> => {
    if (!active || disabled || !currentView() || flight.current || saveLock.current || stale) return null;
    const controller = new AbortController();
    flight.current = controller;
    setPreparing(true);
    setReadError(null);
    setSaveError(null);
    const current = () => currentView() && flight.current === controller && !controller.signal.aborted;
    const context = { version: scope[2], signal: controller.signal };
    try {
      const pdf = artifact && matchesCurrentDraft(artifact)
        ? artifact : await prepareCvPdf(generationId, { revision, template, language }, context);
      if (!current()) return null;
      setResult({ artifact: pdf, bytes: null });
      const bytes = await fetchCvDraftPdf(pdf, context);
      if (!current()) return null;
      if (!matchesCurrentDraft(pdf)) {
        setResult(null);
        onRefresh();
        return null;
      }
      const prepared = { artifact: pdf, bytes };
      setResult(prepared);
      sileo.success({ title: t("pdf_prepared") });
      return prepared;
    } catch (error) {
      if (current()) {
        if (clearedByHttp(error)) setResult(null);
        setReadError(error);
        notifyCvPdfError(error, onDenial);
      }
      return null;
    } finally {
      if (current()) {
        flight.current = null;
        setPreparing(false);
      }
    }
  };
  const finishName = (saved: boolean | null) => {
    resolveName.current?.(saved);
    resolveName.current = null;
    setNameTarget(null);
  };

  const requestName = async (prepared = result): Promise<boolean | null> => {
    if (savedNumber !== undefined) return true;
    const exact = prepared?.artifact;
    if (!active || disabled || waitingForLanguage || !currentView() || !exact || prepared.bytes?.sha256 !== exact.sha256 ||
      !matchesCurrentDraft(exact) || stale || flight.current || saveLock.current || resolveName.current) return false;
    setSaveError(null);
    return new Promise(resolve => {
      resolveName.current = resolve;
      setNameTarget(prepared);
    });
  };

  const save = async (prepared: ArtifactState, name: string): Promise<void> => {
    const exact = prepared.artifact;
    if (!active || disabled || waitingForLanguage || !currentView() || prepared.bytes?.sha256 !== exact.sha256 ||
      !matchesCurrentDraft(exact) || stale || saveLock.current) return;
    const identity = JSON.stringify([exact.id, alternate?.generationId, alternate?.revision, name]);
    const key = saveKeys.current.get(identity) ?? crypto.randomUUID();
    saveKeys.current.set(identity, key);
    saveLock.current = true;
    onSavingChange?.(true);
    setSaving(true);
    setSaveError(null);
    let sent = false;
    try {
      const context = { version: scope[2] };
      let companion: CvPdfArtifact | undefined;
      if (alternate) {
        companion = await prepareCvPdf(alternate.generationId, {
          revision: alternate.revision, language: alternate.language, template,
        }, context);
        await fetchCvDraftPdf(companion, context);
        if (!currentView()) return;
      }
      const primary = companion?.language === "es" ? companion : exact;
      const secondary = primary === exact ? companion : exact;
      sent = true;
      const version = secondary ? await saveCvVersion(primary, key, context, name, secondary)
        : await saveCvVersion(primary, key, context, name);
      if (!sameActor()) return;
      void cache.invalidateQueries({ queryKey: [...scope, "versions"] });
      sileo.success({ title: t("version_saved", { number: version.version_number }) });
      if (mounted.current) {
        setSavedNumber(version.version_number);
        setAmbiguousName(undefined);
        onSaved?.();
        finishName(true);
      }
    } catch (error) {
      if (sameActor()) {
        if (mounted.current) {
          if (profileAccessDenied(error) || cvHttpStatus(error) === 410 || cvHttpStatus(error) === 404) setResult(null);
          setAmbiguousName(sent && profileWriteMayHaveCommitted(error) ? name : undefined);
          setSaveError(error);
        }
        notifyCvPdfError(error, onDenial);
      }
    } finally {
      saveLock.current = false;
      if (sameActor()) {
        onSavingChange?.(false);
        if (mounted.current) setSaving(false);
      }
    }
  };

  const saveForExit = async () => {
    if (!active || disabled || waitingForLanguage || !currentView() || stale || flight.current || saveLock.current) return false;
    if (savedNumber !== undefined) return true;
    const prepared = result?.bytes && matchesCurrentDraft(result.artifact) ? result : await prepare();
    return prepared ? requestName(prepared) : false;
  };
  useImperativeHandle(ref, () => ({ saveForExit }));

  if (!active) return null;
  return (
    <Stack spacing={1.75} sx={{ minWidth: 0, containerType: "inline-size" }}>
      <Divider />
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 750 }}>{t("pdf_panel_title")}</Typography>
      <Stack spacing={1} sx={{ alignItems: { sm: "flex-start" } }}>
        <Box role="group" aria-label={t("pdf_template")} sx={{
          display: "grid", gap: 0.75, width: "100%", gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          "@container (min-width: 510px)": { gridTemplateColumns: "repeat(5, minmax(0, 1fr))" },
        }}>
          {cvPdfTemplateSchema.options.map((option) => (
            <ToggleButton key={option} value={option} size="small" color="primary"
              selected={template === option} disabled={disabled || preparing || saving}
              onClick={() => choose(option)} sx={{ minHeight: 44, minWidth: 0, textTransform: "none", overflowWrap: "anywhere" }}>
              {t(`pdf_templates.${option}`)}
            </ToggleButton>
          ))}
        </Box>
        {!result?.bytes && (
          <Button variant="outlined" startIcon={<PictureAsPdfOutlined />} loading={preparing}
            disabled={disabled || stale || saving} onClick={() => void prepare()} sx={action}>
            {t(artifact && readError ? "pdf_retry_file" : "pdf_prepare")}
          </Button>
        )}
      </Stack>
      {readError !== null && <Alert severity="error">{cvPdfErrorMessage(readError)}</Alert>}
      {result && <CvPdfReview key={result.artifact.id} description={result.artifact} bytes={result.bytes}
        filename={`nodia-cv-${result.artifact.template}-${result.artifact.language}.pdf`} />}
      {!nameTarget && staleSave && <Alert severity="error">{cvPdfErrorMessage(saveError)}</Alert>}
      {!nameTarget && ambiguousName && <Alert severity="warning">{t("version_save_uncertain")}</Alert>}
      {stale && <Button variant="outlined" disabled={disabled || saving} sx={action}
        onClick={() => { setResult(null); setReadError(null); setSaveError(null); onRefresh(); }}>
        {t("pdf_refresh_draft")}
      </Button>}
      {savedNumber !== undefined ? (
        <Stack spacing={1} sx={{ alignItems: { xs: "stretch", sm: "flex-start" } }}>
          <Typography variant="body2" role="status">{t("version_saved", { number: savedNumber })}</Typography>
          <Button variant="outlined" onClick={onOpenVersions} sx={action}>{t("versions_open_history")}</Button>
        </Stack>
      ) : (
        <Button variant="contained" startIcon={<SaveOutlined />} loading={saving}
          disabled={!result?.bytes || disabled || waitingForLanguage || stale || preparing} onClick={() => void requestName()}
          sx={[{ ...action, alignSelf: { sm: "flex-start" } }, cvPrimaryHover]}>
          {t("version_save")}
        </Button>
      )}
      {nameTarget && (
        <CvVersionNameDialog mode="save" busy={saving} preparing={nextNumber.isFetching}
          submitDisabled={disabled || waitingForLanguage || stale || namePendingArtifactUnavailable}
          initialName={ambiguousName ?? (nextNumber.data === undefined ? undefined : cvVersionDefaultName(nextNumber.data, nameTitle, t))}
          error={saveError && !isCvVersionNameConflict(saveError) ? cvPdfErrorMessage(saveError) :
            namePendingArtifactUnavailable ? t("pdf_stale") :
            nextNumber.isError ? cvPdfErrorMessage(nextNumber.error) : null}
          fieldError={isCvVersionNameConflict(saveError) ? cvPdfErrorMessage(saveError) : null}
          notice={ambiguousName ? t("version_save_uncertain") : null}
          onRetrySuggestion={nextNumber.isError && !saveError ? () => { void nextNumber.refetch(); } : undefined}
          onClose={() => finishName(null)} onSubmit={name => save(nameTarget, name)} />
      )}
    </Stack>
  );
}
