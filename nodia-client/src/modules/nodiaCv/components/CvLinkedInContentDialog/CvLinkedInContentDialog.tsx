import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert, Box, Button, Checkbox, FormControlLabel, IconButton, LinearProgress, Paper, Stack, Tab, Tabs, TextField, Tooltip, Typography,
} from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import LinkedIn from "@mui/icons-material/LinkedIn";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import TranslateOutlined from "@mui/icons-material/TranslateOutlined";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { zodResolver } from "@hookform/resolvers/zod";
import { Skeleton } from "boneyard-js/react";
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import BaseModal from "../../../../components/BaseModal";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import TextInput from "../../../../components/inputs/TextInput";
import { notifyHttpError } from "../../../../config/httpFeedback";
import useAuthStore, { browserSessionIdentity } from "../../../../store/authStore";
import {
  linkedInLinkSchema, linkedinAboutLimit, linkedinAboutText, linkedinContentConflict, linkedinContentErrorMessage,
  linkedinHeadlineLimit, useLinkedInContent, useWriteLinkedInContent,
  type LinkedInContent,
} from "../../infrastructure/linkedinContent";
import { linkedInGenerationSession } from "../../infrastructure/linkedinGeneration";
import { linkedInTargetHash, type LinkedInGenerationReceipt, type LinkedInGenerationTarget } from "../../infrastructure/linkedinGenerationSchema";
import type { LinkedInLink } from "../../infrastructure/linkedinContentSchema";
import { profileAccessDenied, useProfileScope } from "../../infrastructure/profiles";
import type { CvContentLanguage, ProfileSummary } from "../../infrastructure/profileSchema";
import { useCvDraftExit } from "../../infrastructure/useCvDraftExit";
import { linkedInTranslationErrorMessage } from "../../infrastructure/useLinkedInTranslation";
import CvLinkedInTranslationConfig from "./CvLinkedInTranslationConfig";
import {
  linkedInFormSchema, linkedInFormSignature, linkedInFormValues, linkedInLanguages, linkedInWriteCommand,
  type LinkedInForm,
} from "./draft";
import { linkedInDraftTarget, linkedInSavedTarget, mergeLinkedInGenerationDraft } from "./generationDraft";
import { EditorGrid, EditorPane, LinkedInModal } from "./styles";
import { linkedInTranslationSource } from "./translationDraft";
import { useLinkedInTranslationEditor } from "./useLinkedInTranslationEditor";

type GenerationLaunch = {
  target: LinkedInGenerationTarget;
  language: CvContentLanguage;
  base: LinkedInContent;
  profileId: string;
  owner?: string;
  sessionVersion: number;
  sessionId?: string;
};
type GenerationProps = ComponentProps<typeof import("./CvLinkedInGenerationDialog").default>;

function LinkedInGenerationEntry(props: GenerationProps) {
  const { t } = useTranslation("nodiaCv");
  const code = useQuery({
    queryKey: ["nodia-cv-linkedin-generation-code"],
    queryFn: async ({ signal }) => {
      const dialog = await import("./CvLinkedInGenerationDialog");
      signal.throwIfAborted();
      return dialog;
    },
    staleTime: Infinity, gcTime: Infinity, retry: false, networkMode: "always",
  });
  if (code.data) {
    const Dialog = code.data.default;
    return <Dialog {...props} />;
  }
  return <BaseModal open title={t("linkedin_ai.title")} onClose={props.onClose}>
    {code.isError
      ? <QueryErrorAlert isError isFetching={code.isFetching} onRetry={code.refetch} retryVariant="outlined" />
      : <LinearProgress aria-label={t("linkedin.loading")} />}
  </BaseModal>;
}

export type CvLinkedInContentDialogProps = {
  profile: ProfileSummary;
  demo: boolean;
  onClose: () => void;
};

const action = { minHeight: 44 };
const transientAction = { ...action, width: { xs: "100%", sm: "auto" } };

function length(text: string) {
  return Array.from(text.replace(/\r\n?/g, "\n").trim()).length;
}

export default function CvLinkedInContentDialog({ profile, demo, onClose }: CvLinkedInContentDialogProps) {
  const { t } = useTranslation("nodiaCv");
  const read = useLinkedInContent(profile.id, demo);
  if (read.data && !profileAccessDenied(read.error)) {
    return <LinkedInFormDialog profile={profile} demo={demo} onClose={onClose} read={read} record={read.data} />;
  }

  return <LinkedInModal open size="xl" title={t("linkedin.title")} subtitle={profile.profile_name} onClose={onClose}>
    <Box sx={{ p: 3 }}>
      <QueryErrorAlert isError={read.isError} isFetching={read.isFetching} onRetry={read.refetch} retryVariant="outlined" />
      {!read.isError && <Box role="status" aria-label={t("linkedin.loading")}>
        <Skeleton loading name="nodia-cv-linkedin-initial"><Paper variant="outlined" sx={{ height: 168 }} /></Skeleton>
      </Box>}
    </Box>
  </LinkedInModal>;
}

function LinkedInFormDialog({ profile, demo, onClose, read, record }: CvLinkedInContentDialogProps & {
  read: ReturnType<typeof useLinkedInContent>;
  record: LinkedInContent;
}) {
  const { t } = useTranslation("nodiaCv");
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("md"));
  const formId = useId();
  const primary = record.variants[record.primary_language] || !record.variants[record.primary_language === "es" ? "en" : "es"]
    ? record.primary_language : record.primary_language === "es" ? "en" : "es";
  const [language, setLanguage] = useState<CvContentLanguage>(primary);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [base, setBase] = useState(record);
  const [removal, setRemoval] = useState<CvContentLanguage | null>(null);
  const [reloadOpen, setReloadOpen] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [manualCopy, setManualCopy] = useState("");
  const [writeError, setWriteError] = useState<unknown>(null);
  const { active: authenticated, scope } = useProfileScope();
  const sessionId = useAuthStore(state => browserSessionIdentity(state)?.sessionId);
  const [launch, setLaunch] = useState<GenerationLaunch | null>(null);
  const generation = !demo && launch?.sessionId === sessionId && launch?.sessionVersion === scope[2]
    && launch.owner === scope[1] && launch.profileId === profile.id ? launch : null;
  const afterRebase = useRef<{ base: LinkedInContent; draft: LinkedInForm } | null>(null);
  const writing = useRef(false);
  const write = useWriteLinkedInContent(profile.id, demo);
  const { control, getValues, setValue, reset, handleSubmit } = useForm<LinkedInForm>({
    defaultValues: linkedInFormValues(record),
    resolver: zodResolver(linkedInFormSchema),
    mode: "onTouched",
  });
  const variants = useWatch({ control, name: "variants" });
  const languages = linkedInLanguages.filter(locale => variants[locale].included);
  const active = variants[language].included ? language : languages[0];
  const other: CvContentLanguage = active === "es" ? "en" : "es";
  const bilingual = variants[other].included;
  const current = variants[active];
  const prefix = `variants.${active}` as const;
  const valid = linkedInFormSchema.safeParse({ variants }).success;
  const dirty = linkedInFormSignature({ variants }) !== linkedInFormSignature(linkedInFormValues(base));
  const outdated = base.revision !== record.revision || base.profile_revision !== record.profile_revision;
  const conflict = linkedinContentConflict(writeError) || (dirty && outdated);
  const localBusy = read.isFetching || write.isPending || reloading;
  const canTranslate = !demo && authenticated && Boolean(sessionId);
  const translationAvailable = !localBusy && !conflict && !outdated && !read.isError && !generation;
  const translation = useLinkedInTranslationEditor({
    profileId: profile.id,
    scope: JSON.stringify([scope, sessionId, profile.id]),
    enabled: canTranslate,
    canStart: translationAvailable,
    language: active,
    base,
    readDraft: getValues,
    readCurrent: async () => (await read.refetch({ throwOnError: true })).data,
    onStage: (locale, variant) => {
      setValue(`variants.${locale}`, variant, { shouldValidate: true });
      setView("edit");
      selectLanguage(locale, true);
    },
  });
  const busy = localBusy || translation.busy;
  const translationDisabled = !translationAvailable || translation.busy || translation.eligibilityBusy
    || translation.uncertain || !linkedInTranslationSource(current);
  const reviewRevision = base.variants[active]?.reviewed_profile_revision;
  const needsReview = reviewRevision != null && reviewRevision !== record.profile_revision && !current.reviewed;
  const linkResult = current.linkEnabled && linkedInLinkSchema.safeParse({ label: current.label, url: current.url });
  const about = linkedinAboutText(current.about.trim(), linkResult && linkResult.success ? linkResult.data : undefined);
  const headline = current.headline.trim();

  if (outdated && !dirty && !writeError && !busy && !generation) setBase(record);
  useEffect(() => {
    reset(afterRebase.current?.base === base ? afterRebase.current.draft : linkedInFormValues(base));
    afterRebase.current = null;
  }, [base, reset]);

  const selectLanguage = (locale: CvContentLanguage, focus = false) => {
    setLanguage(locale);
    if (focus) requestAnimationFrame(() => document.getElementById(`${formId}-tab-${locale}`)?.focus());
  };

  const addLanguage = (locale: CvContentLanguage) => {
    setValue(`variants.${locale}.included`, true);
    selectLanguage(locale, true);
  };

  const removeLanguage = (locale: CvContentLanguage) => {
    if (languages.length < 2) return;
    setValue(`variants.${locale}.included`, false);
    setRemoval(null);
    selectLanguage(locale === "es" ? "en" : "es", true);
  };

  const requestRemoval = (locale: CvContentLanguage) => {
    const variant = getValues(`variants.${locale}`);
    if (variant.headline.trim() || variant.about.trim() || variant.linkEnabled) setRemoval(locale);
    else removeLanguage(locale);
  };

  const focusInvalid = (invalid: FieldErrors<LinkedInForm>) => {
    const locale = invalid.variants?.[active] ? active : other;
    const fields = invalid.variants?.[locale];
    const field = fields?.headline ? "headline" : fields?.about ? "about" : fields?.label ? "label" : "url";
    selectLanguage(locale);
    setView("edit");
    requestAnimationFrame(() => document.getElementById(`${formId}-${field}`)?.focus());
  };

  const save = async () => {
    if (writing.current || busy || conflict || !dirty) return false;
    writing.current = true;
    let saved = false;
    try {
      await handleSubmit(async values => {
        setWriteError(null);
        try {
          await write.mutateAsync(linkedInWriteCommand(values, base));
          saved = true;
        } catch (error) {
          setWriteError(error);
        }
      }, focusInvalid)();
      return saved;
    } finally {
      writing.current = false;
    }
  };

  const exit = useCvDraftExit({ unsaved: dirty, locked: translation.busy, save, retire: () => {} });
  const close = () => { if (!busy && !writing.current) exit.request(onClose); };

  const submit = async () => {
    if (await save()) onClose();
  };

  const reload = async () => {
    setReloading(true);
    try {
      const result = await read.refetch({ throwOnError: true });
      if (!result.data) return;
      setBase(result.data);
      setWriteError(null);
      setReloadOpen(false);
    } catch {
      // The query retains the error and the form retains the draft.
    } finally {
      setReloading(false);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      sileo.success({ title: t("linkedin.copied") });
    } catch {
      setManualCopy(value);
      sileo.error({ title: t("linkedin.copy_failed") });
    }
  };

  const canUseAi = !demo && authenticated;
  const generationLabel = (target: LinkedInGenerationTarget) => canUseAi && <Stack direction={{ xs: "column", sm: "row" }}
    sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", gap: 0.5 }}>
    <Typography component="label" htmlFor={`${formId}-${target}`} variant="body2" sx={{ fontWeight: 600 }}>
      {t(`linkedin.${target}`)}
    </Typography>
    <Button type="button" variant="outlined" startIcon={<AutoAwesomeOutlined />} disabled={busy || conflict || outdated}
      sx={transientAction} aria-label={t("linkedin_ai.open_field", { field: t(`linkedin.${target}`) })}
      onClick={() => setLaunch({ target, language: active, base, profileId: profile.id, sessionId, owner: scope[1], sessionVersion: scope[2] })}>{t("linkedin_ai.title")}</Button>
  </Stack>;

  async function applyGeneration(request: GenerationLaunch, receipt: LinkedInGenerationReceipt, value: string, link: LinkedInLink | null) {
    const sameSession = () => linkedInGenerationSession(scope)
      && browserSessionIdentity(useAuthStore.getState())?.sessionId === request.sessionId;
    if (!sameSession() || receipt.target !== request.target || receipt.language !== request.language || receipt.profile_id !== profile.id) return "stale";
    try {
      const { data: fresh } = await read.refetch({ throwOnError: true });
      if (!fresh || !sameSession() || fresh.profile_revision !== receipt.profile_revision
        || Date.parse(receipt.expires_at) <= Date.now()) return "stale";
      const { target, language } = request;
      const draft = getValues();
      const [localHash, previousHash, freshHash] = await Promise.all([
        linkedInTargetHash(linkedInDraftTarget(draft.variants[language], target)),
        linkedInTargetHash(linkedInSavedTarget(request.base, language, target)),
        linkedInTargetHash(linkedInSavedTarget(fresh, language, target)),
      ]);
      if (!sameSession() || !draft.variants[language].included || localHash !== receipt.base_target_sha256
        || previousHash !== freshHash || Boolean(request.base.variants[language]) !== Boolean(fresh.variants[language])) return "stale";
      const merged = mergeLinkedInGenerationDraft(draft, request.base, fresh);
      if (merged && (fresh.revision !== request.base.revision || fresh.profile_revision !== request.base.profile_revision)) {
        const variant = merged.variants[language];
        merged.variants[language] = { ...variant, [target]: value,
          ...(target === "about" ? { linkEnabled: Boolean(link), label: link?.label ?? "", url: link?.url ?? "" } : {}) };
        afterRebase.current = { base: fresh, draft: merged };
        setBase(fresh);
      } else {
        setValue(`variants.${language}.${target}`, value);
        if (target === "about") {
          setValue(`variants.${language}.linkEnabled`, Boolean(link));
          setValue(`variants.${language}.label`, link?.label ?? "");
          setValue(`variants.${language}.url`, link?.url ?? "");
        }
      }
      sileo.success({ title: t("linkedin_ai.staged") });
      return "applied";
    } catch (error) {
      if (!sameSession()) return "stale";
      notifyHttpError(error);
      return "error";
    }
  }

  return <>
    <LinkedInModal open size="xl" title={<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <LinkedIn color="primary" aria-hidden="true" />
      <span>{t("linkedin.title")}</span>
    </Stack>} subtitle={profile.profile_name} onClose={close} disableEscapeKeyDown={busy}
      showCloseButton={!write.isPending && !translation.busy}
      actions={<>
        <Button type="button" variant="outlined" onClick={close} disabled={busy} sx={transientAction}>{t("core:cancel")}</Button>
        <Button type="submit" form={formId} variant="contained" startIcon={<SaveOutlined />}
          disabled={!dirty || !valid || busy || conflict} loading={write.isPending} sx={transientAction}>{t("linkedin.save")}</Button>
      </>}>
      {translation.busy ? <Stack role="status" spacing={0.5} sx={{ px: { xs: 2, sm: 3 }, pb: 1 }}>
        <Typography variant="body2">{t(translation.progress)}</Typography>
        <LinearProgress aria-label={t(translation.progress)} />
      </Stack> : read.isFetching && <LinearProgress aria-label={t("linkedin.loading")} />}
      <Box component="form" id={formId} noValidate aria-busy={translation.busy}
        onSubmit={event => { event.preventDefault(); void submit(); }}
        sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <Stack component="header" spacing={1} sx={{ px: { xs: 2, sm: 3 }, borderBottom: 1, borderColor: "divider", flexShrink: 0 }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: "center", justifyContent: "space-between" }}>
            <Box sx={{ position: "relative", width: bilingual ? "min(100%, 15rem)" : "fit-content", minWidth: 0 }}>
              <Tabs value={active} selectionFollowsFocus aria-label={t("profile_language_tabs")}
                onChange={(_, locale: CvContentLanguage) => selectLanguage(locale)}
                sx={{ "& .MuiTab-root": {
                  flex: "1 1 0", minWidth: 0, pl: 1, pr: bilingual ? { xs: 5, sm: 4 } : 1,
                  minHeight: 48, textTransform: "none",
                } }}>
                {languages.map(locale => <Tab key={locale} value={locale} disabled={busy}
                  id={`${formId}-tab-${locale}`} aria-controls={`${formId}-panel`}
                  label={t(`document_language.${locale}`)} type="button" />)}
              </Tabs>
              {bilingual && <Box sx={{ position: "absolute", inset: 0, display: "grid",
                gridTemplateColumns: "1fr 1fr", pointerEvents: "none" }}>
                {languages.map(locale => {
                  const label = t("profile_remove_language", { language: t(`document_language.${locale}`) });
                  return <Tooltip key={locale} title={label}><Box sx={{ justifySelf: "end", alignSelf: "start", pointerEvents: "auto" }}>
                    <IconButton type="button" aria-label={label} size="small" disabled={busy}
                      onClick={() => requestRemoval(locale)} sx={{
                        width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 }, color: "text.secondary",
                        "&:hover": { color: "error.main" },
                      }}><CloseOutlined fontSize="small" /></IconButton>
                  </Box></Tooltip>;
                })}
              </Box>}
            </Box>
            {!bilingual && <Button type="button" variant="outlined" startIcon={<AddOutlined />} disabled={busy}
              sx={{ ...action, my: 0.5 }} onClick={() => addLanguage(other)}>
              {t("profile_add_language", { language: t(`document_language.${other}`) })}
            </Button>}
          </Stack>
          {narrow && <Stack direction="row" spacing={1} sx={{ pb: 1.5 }}>
            <Button type="button" fullWidth variant={view === "edit" ? "contained" : "outlined"} aria-pressed={view === "edit"}
              disabled={busy} onClick={() => setView("edit")} sx={action}>{t("linkedin.edit")}</Button>
            <Button type="button" fullWidth variant={view === "preview" ? "contained" : "outlined"} aria-pressed={view === "preview"}
              disabled={busy} onClick={() => setView("preview")} sx={action}>{t("linkedin.preview")}</Button>
          </Stack>}
        </Stack>
        <Box sx={{ px: { xs: 2, sm: 3 }, maxHeight: "36%", overflowY: "auto" }}>
          <QueryErrorAlert isError={read.isError} isFetching={busy} onRetry={read.refetch} retryVariant="outlined" />
          {writeError !== null && !conflict && <Alert severity="error" sx={{ my: 1 }}>{linkedinContentErrorMessage(writeError, demo)}</Alert>}
          {conflict && <Alert severity="warning" sx={{ my: 1 }} action={
            <Button type="button" color="inherit" disabled={busy} onClick={() => setReloadOpen(true)} sx={action}>
              {t("linkedin.reload")}
            </Button>}>{t("linkedin.conflict")}</Alert>}
          {canTranslate && !translation.busy && (translation.failure || translation.uncertain || translation.applicationError) && (
            <Alert severity={translation.uncertain ? "warning" : "error"} sx={{ my: 1 }}
              action={(translation.uncertain || translation.failure || translation.canValidateAgain) && (
                <Button type="button" color="inherit" disabled={busy} onClick={translation.check} sx={action}>
                  {t("linkedin_translation.check")}
                </Button>
              )}>
              {translation.uncertain ? t("linkedin_translation.uncertain")
                : translation.applicationError ? t(`linkedin_translation.${translation.applicationError}`)
                  : translation.failure && linkedInTranslationErrorMessage(translation.failure)}
            </Alert>
          )}
        </Box>
        <EditorGrid role="tabpanel" id={`${formId}-panel`} aria-labelledby={`${formId}-tab-${active}`}>
          <EditorPane aria-labelledby={`${formId}-edit`}
            sx={{ display: { xs: view === "edit" ? "block" : "none", md: "block" } }}>
            <Stack spacing={2}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}
                sx={{ alignItems: { sm: "flex-start" }, justifyContent: "space-between" }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography id={`${formId}-edit`} component="h3" sx={{ fontWeight: 700 }}>{t("linkedin.edit_content")}</Typography>
                  <Typography variant="body2" color="text.secondary">{t("linkedin.edit_hint")}</Typography>
                </Box>
                {canTranslate && <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                  <Button type="button" variant="outlined" startIcon={<TranslateOutlined />} disabled={translationDisabled}
                    sx={{ ...transientAction, flex: { xs: 1, sm: "initial" } }} onClick={() => translation.request()}>
                    {t(`linkedin_translation.to_${other}`)}
                  </Button>
                  {translation.selection && <Tooltip title={t("linkedin_translation.configure")}>
                    <span>
                      <IconButton type="button" aria-label={t("linkedin_translation.configure")} disabled={translationDisabled}
                        onClick={() => translation.request(true)} sx={{ width: 44, height: 44 }}>
                        <SettingsOutlined fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>}
                </Stack>}
              </Stack>
              {(needsReview || current.reviewed) && <Alert severity={current.reviewed ? "info" : "warning"} action={
                current.reviewed ? undefined : <Button type="button" color="inherit" disabled={busy || conflict || outdated}
                  onClick={() => setValue(`${prefix}.reviewed`, true)} sx={action}>{t("linkedin.mark_reviewed")}</Button>
              }>{t(current.reviewed ? "linkedin.review_pending_save" : "linkedin.profile_changed")}</Alert>}
              <Stack spacing={1}>
                {generationLabel("headline")}
                <Controller key={`${prefix}.headline`} name={`${prefix}.headline`} control={control}
                render={({ field, fieldState }) => <TextInput id={`${formId}-headline`} label={canUseAi ? undefined : t("linkedin.headline")}
                  value={field.value} onChange={field.onChange} onBlur={field.onBlur} disabled={busy}
                  error={fieldState.invalid} helperText={fieldState.error?.message ? t(fieldState.error.message)
                    : t("linkedin.count", { count: length(headline), limit: linkedinHeadlineLimit })} />} />
              </Stack>
              <Stack spacing={1}>
                {generationLabel("about")}
                <Controller key={`${prefix}.about`} name={`${prefix}.about`} control={control}
                render={({ field, fieldState }) => <TextInput id={`${formId}-about`} label={canUseAi ? undefined : t("linkedin.about")}
                  multiline minRows={5} maxRows={11} value={field.value} onChange={field.onChange} onBlur={field.onBlur} disabled={busy}
                  error={fieldState.invalid} helperText={fieldState.error?.message ? t(fieldState.error.message)
                    : t("linkedin.count", { count: length(about), limit: linkedinAboutLimit })} />} />
              </Stack>
              <Box component="fieldset" sx={{ m: 0, px: 1.5, pb: 1.5, minWidth: 0, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Typography component="legend" variant="body2" sx={{ fontWeight: 650 }}>{t("linkedin.about_link")}</Typography>
                <Controller key={`${prefix}.linkEnabled`} name={`${prefix}.linkEnabled`} control={control}
                  render={({ field }) => <FormControlLabel sx={{ m: 0, minHeight: 44 }}
                    label={t("linkedin.add_link")} control={<Checkbox checked={field.value} disabled={busy}
                      onChange={(_, checked) => field.onChange(checked)} />} />} />
                {current.linkEnabled && <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ "& > *": { flex: 1, minWidth: 0 } }}>
                  <Controller key={`${prefix}.label`} name={`${prefix}.label`} control={control}
                    render={({ field, fieldState }) => <TextInput id={`${formId}-label`} label={t("linkedin.link_label")}
                      value={field.value} onChange={field.onChange} onBlur={field.onBlur} disabled={busy} required
                      error={fieldState.invalid} helperText={fieldState.error?.message && t(fieldState.error.message)} />} />
                  <Controller key={`${prefix}.url`} name={`${prefix}.url`} control={control}
                    render={({ field, fieldState }) => <TextInput id={`${formId}-url`} label={t("linkedin.link_url")}
                      value={field.value} onChange={field.onChange} onBlur={field.onBlur} disabled={busy} required inputMode="url"
                      error={fieldState.invalid} helperText={fieldState.error?.message && t(fieldState.error.message)} />} />
                </Stack>}
              </Box>
            </Stack>
          </EditorPane>
          <EditorPane aria-labelledby={`${formId}-preview`} sx={{
            display: { xs: view === "preview" ? "block" : "none", md: "block" },
            bgcolor: "action.hover", borderInlineStart: { md: 1 }, borderColor: { md: "divider" },
          }}>
            <Stack spacing={1.5}>
              <Box>
                <Typography id={`${formId}-preview`} component="h3" sx={{ fontWeight: 700 }}>{t("linkedin.preview")}</Typography>
                <Typography variant="body2" color="text.secondary">{t("linkedin.preview_hint")}</Typography>
              </Box>
              {([{ field: "headline", value: headline }, { field: "about", value: about }] as const).map(({ field, value }) => (
                <Paper variant="outlined" key={field} sx={{ p: 1.5, minWidth: 0, borderRadius: 2 }}>
                  <Stack spacing={0.5}>
                    <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}>
                      <Typography component="h4" variant="body2" sx={{ fontWeight: 700 }}>{t(`linkedin.${field}`)}</Typography>
                      {value && <Button type="button" variant="outlined" disabled={busy} startIcon={<ContentCopyOutlined />}
                        aria-label={t(`linkedin.copy_${field}`)} onClick={() => { void copy(value); }}
                        sx={action}>{t("linkedin.copy")}</Button>}
                    </Stack>
                    <Typography variant="body2" lang={value ? active : undefined} color={value ? "text.primary" : "text.secondary"}
                      sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontWeight: field === "headline" && value ? 650 : 400 }}>
                      {value || t("linkedin.no_content")}
                    </Typography>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </EditorPane>
        </EditorGrid>
      </Box>
    </LinkedInModal>
    {translation.dialog?.kind === "configure" && <CvLinkedInTranslationConfig initial={translation.selection}
      language={translation.target} replace={translation.replace} disabled={!translationAvailable}
      onClose={translation.dismiss} onStart={translation.start} />}
    {translation.dialog?.kind === "replace" && translation.selection && <ConfirmDialog open autoFocusCancel closeOnEscape
      onClose={translation.dismiss}
      title={t("linkedin_translation.replace_title", { language: t(`document_language.${translation.target}`) })}
      message={t("linkedin_translation.replace_message")} confirmText={t("linkedin_translation.replace")}
      confirmDisabled={translationDisabled}
      onConfirm={() => { if (translation.selection) translation.start(translation.selection); }} />}
    {removal && <ConfirmDialog open autoFocusCancel closeOnEscape onClose={() => setRemoval(null)}
      onConfirm={() => removeLanguage(removal)}
      title={t("profile_remove_language", { language: t(`document_language.${removal}`) })}
      message={t("linkedin.remove_language_hint")} confirmText={t("linkedin.remove_language")} />}
    {reloadOpen && <ConfirmDialog open autoFocusCancel closeOnEscape onClose={() => setReloadOpen(false)}
      title={t("linkedin.reload")} message={t("linkedin.reload_hint")} confirmText={t("linkedin.reload")}
      isLoading={reloading} onConfirm={() => { void reload(); }}>
      <QueryErrorAlert isError={read.isError} isFetching={read.isFetching} onRetry={reload} />
    </ConfirmDialog>}
    {exit.open && <ConfirmDialog open autoFocusCancel closeOnEscape onClose={exit.keepEditing}
      title={t("linkedin.discard_title")} message={t("discard_confirm")}
      confirmText={t("discard")} cancelText={t("keep_editing")} onConfirm={exit.discard}
      isLoading={exit.saving} confirmDisabled={write.isPending}
      additionalActions={!conflict && <Button type="button" variant="outlined" disabled={busy || exit.saving}
        onClick={() => { void exit.saveAndLeave(); }}>{t("linkedin.save_and_exit")}</Button>}>
      {exit.saveFailed && <Alert severity="error">{t("draft_exit_save_error")}</Alert>}
    </ConfirmDialog>}
    {generation && <LinkedInGenerationEntry key={`${generation.sessionVersion}-${generation.sessionId}-${generation.language}-${generation.target}`}
      profileId={profile.id} profileName={profile.profile_name} profileRevision={record.profile_revision}
      language={generation.language} target={generation.target}
      initialLink={{ enabled: current.linkEnabled, label: current.label, url: current.url }}
      readTarget={() => linkedInDraftTarget(getValues(`variants.${generation.language}`), generation.target)}
      onApply={(receipt, value, link) => applyGeneration(generation, receipt, value, link)}
      onClose={() => setLaunch(null)} onCopy={value => { void copy(value); }} />}
    {manualCopy && <BaseModal open title={t("linkedin.manual_copy")} onClose={() => setManualCopy("")}
      actions={<Button type="button" variant="contained" sx={action} onClick={() => setManualCopy("")}>{t("core:close")}</Button>}>
      <TextField label={t("linkedin.manual_copy_hint")} multiline fullWidth minRows={3} maxRows={9} value={manualCopy} autoFocus
        onFocus={event => event.target.select()} slotProps={{ input: { readOnly: true } }} />
    </BaseModal>}
  </>;
}
