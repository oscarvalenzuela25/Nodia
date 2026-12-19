import { useId, useRef, useState } from "react";
import {
  Alert, Box, Button, Checkbox, FormControlLabel, IconButton, LinearProgress, Stack,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import TextInput from "../../../../components/inputs/TextInput";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import type { NodiaAiSelection } from "../../../nodiaAi/infrastructure/types";
import CvModelSelector from "../CvModelSelector";
import { useCvCatalog, useCvEligibility, useCvHttpNotice } from "../../infrastructure/generations";
import { sameCvSelection } from "../../infrastructure/generationSchema";
import { linkedInLinkSchema, linkedinAboutText, type LinkedInLink } from "../../infrastructure/linkedinContentSchema";
import { useLinkedInPrompts } from "../../infrastructure/linkedinGeneration";
import {
  linkedInResultCount, linkedInResultLimit, linkedInTargetHash, linkedInTextLength, linkedinPromptLimit,
  normaliseLinkedInText, validLinkedInResult,
  type LinkedInGenerationReceipt, type LinkedInGenerationTarget, type LinkedInPromptMode, type LinkedInTargetSnapshot,
} from "../../infrastructure/linkedinGenerationSchema";
import { useProfileDetail } from "../../infrastructure/profiles";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
import { linkedInGenerationErrorMessage, useLinkedInGeneration } from "../../infrastructure/useLinkedInGeneration";

type LinkDraft = { enabled: boolean; label: string; url: string };
type ApplyState = "applied" | "stale" | "error";

type Props = {
  profileId: string;
  profileName: string;
  profileRevision: number;
  language: CvContentLanguage;
  target: LinkedInGenerationTarget;
  initialLink: LinkDraft;
  readTarget: () => LinkedInTargetSnapshot;
  onApply: (receipt: LinkedInGenerationReceipt, value: string, link: LinkedInLink | null) => Promise<ApplyState>;
  onClose: () => void;
  onCopy: (value: string) => void;
};

const action = { minHeight: 44, width: { xs: "100%", sm: "auto" } } as const;

const GenerationModal = styled(BaseModal)(({ theme }) => ({
  "& .MuiDialog-paper.MuiDialog-paper": {
    [theme.breakpoints.up("sm")]: { maxWidth: "min(50rem, calc(100vw - 48px))" },
    [theme.breakpoints.down("sm")]: {
      width: "100%", maxHeight: "100dvh", maxWidth: "none", margin: 0, borderRadius: 0,
    },
  },
  "& .MuiDialogActions-root": { paddingBottom: "max(16px, env(safe-area-inset-bottom))" },
}));

const PromptEditor = styled("textarea")(({ theme }) => {
  const thumb = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  const thumbColor = alpha(thumb, 0.2);
  return {
    display: "block",
    width: "100%",
    minHeight: "3.75rem",
    maxHeight: "50dvh",
    resize: "vertical",
    overflowY: "auto",
    boxSizing: "border-box",
    font: "inherit",
    color: theme.palette.text.primary,
    background: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    padding: theme.spacing(1.25),
    scrollbarWidth: "thin",
    scrollbarColor: thumbColor + " transparent",
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
    "&:disabled": { color: theme.palette.text.disabled },
    "&[aria-invalid=true]": { borderColor: theme.palette.error.main },
    "&::-webkit-scrollbar": { width: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-thumb": { backgroundColor: thumbColor, borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(thumb, 0.35) },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
  };
});

const fieldset = { p: 0, m: 0, minWidth: 0, border: 0 };

export default function CvLinkedInGenerationDialog({
  profileId, profileName, profileRevision, language, target, initialLink, readTarget, onApply, onClose, onCopy,
}: Props) {
  const { t } = useTranslation("nodiaCv");
  const id = useId();
  const [model, setModel] = useState<NodiaAiSelection | null>(null);
  const [candidate, setCandidate] = useState<NodiaAiSelection | null>(null);
  const [dirtyModel, setDirtyModel] = useState(false);
  const [includeProfile, setIncludeProfile] = useState(true);
  const [mode, setMode] = useState<LinkedInPromptMode>("default");
  const [custom, setCustom] = useState("");
  const [mixed, setMixed] = useState<string>();
  const [link, setLink] = useState(initialLink);
  const [value, setValue] = useState("");
  const [shownResult, setShownResult] = useState<LinkedInGenerationReceipt | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [applyState, setApplyState] = useState<ApplyState | null>(null);
  const actionLock = useRef(false);

  const generation = useLinkedInGeneration(profileId, target, language);
  const catalog = useCvCatalog(true);
  const eligibility = useCvEligibility(dirtyModel ? candidate : model, true);
  const prompts = useLinkedInPrompts();
  const profile = useProfileDetail(profileId);
  useCvHttpNotice(catalog.error, onClose);
  useCvHttpNotice(eligibility.error, onClose);
  useCvHttpNotice(profile.error, onClose);

  if (generation.result && shownResult !== generation.result) {
    setShownResult(generation.result);
    if (!model && !dirtyModel) setModel(generation.result.selection);
    setValue(generation.result.value ?? "");
    setApplyState(null);
    if (target === "about") {
      const savedLink = generation.result.about_link;
      setLink({ enabled: Boolean(savedLink), label: savedLink?.label ?? "", url: savedLink?.url ?? "" });
    }
  }

  const connections = catalog.data?.pages.flatMap(page => page.items) ?? [];
  const source = connections.find(connection => connection.connection_id === model?.connection_id);
  const selectionReady = Boolean(model && !dirtyModel && source?.is_active && !catalog.isFetching && !catalog.isError
    && !eligibility.isFetching && eligibility.data?.eligible && sameCvSelection(eligibility.data.selection, model));
  const editor = prompts.data?.[target];
  const editablePrompt = mode === "custom" ? custom : mixed ?? editor?.text ?? "";
  const promptLength = linkedInTextLength(editablePrompt);
  const promptInvalid = promptLength > linkedinPromptLimit;
  const promptReady = (mode === "custom" || Boolean(editor && !prompts.isError && !prompts.isFetching))
    && (mode === "default" || promptLength > 0 && !promptInvalid);
  const parsedLink = target === "about" && link.enabled ? linkedInLinkSchema.safeParse({ label: link.label, url: link.url }) : null;
  const resultLink = parsedLink?.success ? parsedLink.data : null;
  const linkValid = parsedLink?.success !== false && (!resultLink || linkedInTextLength(linkedinAboutText("", resultLink)) + 2 < linkedInResultLimit("about"));
  const primary = profile.data?.content_language ?? "es";
  const sourceMatches = profile.data?.revision === profileRevision;
  const hasTranslation = language === primary || Boolean(profile.data?.translations?.[language]);
  const missingSourceLocale = includeProfile && sourceMatches && !hasTranslation;
  const profileReady = !includeProfile || (sourceMatches && !profile.isFetching && !profile.isError);
  const busy = generation.pending || preparing;
  const progress = generation.activity === "generating" ? "linkedin_ai.working"
    : generation.activity === "checking" ? "linkedin_ai.checking" : "linkedin_ai.verifying";
  const canGenerate = !busy && !generation.uncertain && selectionReady && promptReady && profileReady && linkValid
    && (includeProfile || mode !== "default");
  const result = shownResult;
  const stale = applyState === "stale" || Boolean(result && result.profile_revision !== profileRevision);
  const validResult = Boolean(result && linkValid && validLinkedInResult(target, value, resultLink));

  const closeDisabled = generation.activity === "generating" || preparing;
  function close() {
    if (!closeDisabled && !actionLock.current) onClose();
  }

  async function generate() {
    if (!canGenerate || !model || actionLock.current || !generation.session()) return;
    actionLock.current = true;
    setPreparing(true);
    try {
      const base = await linkedInTargetHash(readTarget());
      if (!generation.session()) return;
      await generation.generate({
        request_key: crypto.randomUUID(), profile_revision: profileRevision, language, target,
        base_target_sha256: base, selection: model, include_profile: includeProfile, prompt_mode: mode,
        ...(mode === "default" ? {} : { prompt_text: editablePrompt }),
        ...(mode === "custom" || !editor ? {} : { default_prompt_version: editor.version }),
        ...(target === "about" ? { about_link: resultLink } : {}),
      }, () => { void prompts.refetch(); });
    } catch {
      setApplyState("error");
    } finally {
      actionLock.current = false;
      setPreparing(false);
    }
  }

  async function apply() {
    if (busy || !result || !validResult || stale || actionLock.current || !generation.session()) return;
    actionLock.current = true;
    setPreparing(true);
    try {
      const state = await onApply(result, normaliseLinkedInText(value), resultLink);
      if (!generation.session()) return;
      setApplyState(state);
      if (state === "applied") {
        generation.markApplied(result);
        onClose();
      }
    } finally {
      actionLock.current = false;
      setPreparing(false);
    }
  }

  return <GenerationModal open size="lg" title={t("linkedin_ai.title")}
    subtitle={t("linkedin_ai.subtitle", { field: t(`linkedin.${target}`), language: t(`document_language.${language}`), profile: profileName })}
    onClose={close} disableEscapeKeyDown={closeDisabled} showCloseButton={!closeDisabled}
    actions={<Button type="button" variant="contained" disabled={busy || !validResult || stale} onClick={() => { void apply(); }}
      sx={action}>{t("core:save")}</Button>}>
    {busy && <LinearProgress aria-label={t(progress)} />}
    <Stack spacing={2.5} aria-busy={busy}>
      <CvModelSelector connections={connections} selection={model} onSelectionChange={setCandidate}
        onDirtyChange={setDirtyModel} onApply={setModel} eligibility={eligibility.data ?? null}
        eligibilityBusy={eligibility.isFetching} eligibilityError={eligibility.error ? getHttpErrorMessage(eligibility.error) : null}
        onRetryEligibility={() => { void eligibility.refetch(); }} isLoading={catalog.isLoading} isFetching={catalog.isFetching}
        isSaving={false} readOnly={busy} locked={busy} error={catalog.error ? getHttpErrorMessage(catalog.error) : null}
        onRetry={() => { void catalog.refetch(); }} hasMore={catalog.hasNextPage}
        onLoadMore={() => { if (!catalog.isFetching) void catalog.fetchNextPage(); }} />

      <Box>
        <Stack direction="row" sx={{ alignItems: "center", gap: 0.5 }}>
          <FormControlLabel sx={{ m: 0 }} label={t("linkedin_ai.include_profile")} control={
            <Checkbox checked={includeProfile} disabled={busy} onChange={(_, checked) => setIncludeProfile(checked)} />} />
          <Tooltip describeChild title={t("linkedin_ai.context_tip")} enterTouchDelay={0}>
            <IconButton type="button" size="small" disabled={busy} aria-label={t("linkedin_ai.context_help")}
              sx={{ width: 44, height: 44 }}><InfoOutlined fontSize="small" /></IconButton>
          </Tooltip>
        </Stack>
        {missingSourceLocale && <Alert severity="info">
          {t("linkedin_ai.source_fallback", { source: t(`document_language.${primary}`), language: t(`document_language.${language}`) })}
        </Alert>}
        {includeProfile && profile.data && !sourceMatches && <Alert severity="warning">{t("linkedin_ai.source_changed")}</Alert>}
        {includeProfile && profile.isError && <Alert severity="error" action={
          <Button disabled={busy} onClick={() => { void profile.refetch(); }}>{t("core:retry")}</Button>
        }>{getHttpErrorMessage(profile.error)}</Alert>}
      </Box>

      <Stack component="fieldset" spacing={1} disabled={busy} sx={fieldset}>
        <Typography component="legend" variant="body2" sx={{ fontWeight: 700 }}>{t("linkedin_ai.instructions")}</Typography>
        <ToggleButtonGroup exclusive size="small" value={mode} disabled={busy} aria-label={t("linkedin_ai.instructions")}
          onChange={(_, choice: LinkedInPromptMode | null) => { if (choice && !busy) setMode(choice); }}
          sx={{ alignSelf: "flex-start", maxWidth: "100%", flexWrap: "wrap", "& .MuiToggleButton-root": { minHeight: 44 } }}>
          {(["default", "custom", "mixed"] as const).map(key => <ToggleButton key={key} value={key}>
            {t(`linkedin_ai.mode_${key}`)}
          </ToggleButton>)}
        </ToggleButtonGroup>
        <Typography variant="body2" color="text.secondary">{t(`linkedin_ai.hint_${mode}`)}</Typography>
        {(mode !== "custom" && prompts.isError) && <Alert severity="error" action={
          <Button disabled={busy || prompts.isFetching} onClick={() => { void prompts.refetch(); }}>{t("core:retry")}</Button>
        }>{getHttpErrorMessage(prompts.error)}</Alert>}
        {!includeProfile && mode === "default" && <Alert severity="info">{t("linkedin_ai.default_needs_profile")}</Alert>}
        {mode !== "default" && <>
          <Typography component="label" variant="body2" htmlFor={`${id}-prompt`}>{t("linkedin_ai.prompt")}</Typography>
          <PromptEditor key={mode} id={`${id}-prompt`} rows={mode === "mixed" ? 6 : 3}
            disabled={busy || (mode === "mixed" && !editor && mixed === undefined)} value={editablePrompt}
            aria-describedby={`${id}-prompt-count`} aria-invalid={promptInvalid}
            onChange={event => { if (mode === "custom") setCustom(event.target.value); else setMixed(event.target.value); }} />
          <Typography id={`${id}-prompt-count`} variant="caption" color={promptInvalid ? "error" : "text.secondary"}>
            {t("linkedin.count", { count: promptLength, limit: linkedinPromptLimit })}
          </Typography>
        </>}
      </Stack>

      {target === "about" && <Stack component="fieldset" spacing={1} disabled={busy}
        sx={{ ...fieldset, border: 1, borderColor: "divider", borderRadius: 2, px: 1.5, pb: 1 }}>
        <Typography component="legend" variant="body2" sx={{ fontWeight: 700 }}>{t("linkedin.about_link")}</Typography>
        <FormControlLabel sx={{ m: 0, minHeight: 44 }} label={t("linkedin.add_link")} control={
          <Checkbox checked={link.enabled} disabled={busy} onChange={(_, enabled) => setLink(previous => ({ ...previous, enabled }))} />} />
        {link.enabled && <>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, "& > *": { flex: 1, minWidth: 0 } }}>
            <TextInput id={`${id}-label`} value={link.label} label={t("linkedin.link_label")} disabled={busy} required
              onChange={event => setLink(previous => ({ ...previous, label: event.target.value }))} />
            <TextInput id={`${id}-url`} value={link.url} label={t("linkedin.link_url")} disabled={busy} required inputMode="url"
              onChange={event => setLink(previous => ({ ...previous, url: event.target.value }))} />
          </Stack>
          <Typography variant="caption" color={linkValid ? "text.secondary" : "error"}>
            {t(linkValid ? "linkedin_ai.link_hint" : "linkedin_ai.link_invalid")}
          </Typography>
        </>}
      </Stack>}

      <Stack spacing={1}>
        <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, alignItems: { sm: "center" }, justifyContent: "space-between" }}>
          <Typography component="label" htmlFor={`${id}-result`} sx={{ fontWeight: 700 }}>{t("linkedin_ai.result")}</Typography>
          <Button type="button" variant="outlined" startIcon={<AutoAwesomeOutlined />} disabled={!canGenerate}
            onClick={() => { void generate(); }} sx={action}>
            {t(result ? "linkedin_ai.generate_again" : "linkedin_ai.generate")}
          </Button>
        </Stack>
        <TextField id={`${id}-result`} multiline size="small"
          minRows={target === "about" ? 4 : 2} maxRows={10} disabled={busy || !result} value={value}
          placeholder={t("linkedin_ai.result_placeholder")} onChange={event => setValue(event.target.value)}
          error={Boolean(result && !validResult)} slotProps={{ htmlInput: { lang: language } }}
          helperText={result ? t("linkedin.count", { count: linkedInResultCount(target, value, resultLink), limit: linkedInResultLimit(target) }) : undefined} />
        {resultLink && <Typography variant="caption" sx={{ overflowWrap: "anywhere" }}>
          {linkedinAboutText("", resultLink)}
        </Typography>}
        <Typography variant="caption" color="text.secondary" role="status">
          {t(busy ? progress : result ? "linkedin_ai.review_result" : "linkedin_ai.usage")}
        </Typography>
        {generation.failure && <Alert severity="error">{linkedInGenerationErrorMessage(generation.failure)}</Alert>}
        {generation.uncertain && <Alert severity="warning" action={
          <Button type="button" color="inherit" disabled={busy} onClick={() => { void generation.check(); }} sx={action}>
            {t("linkedin_ai.check")}
          </Button>}>{t("linkedin_ai.uncertain")}</Alert>}
        {applyState === "error" && <Alert severity="error">{t("core:server_error_toast")}</Alert>}
        {stale && <Alert severity="warning" action={
          <Button type="button" color="inherit" disabled={busy || !value.trim()} sx={action}
            onClick={() => onCopy(target === "about" ? linkedinAboutText(value, resultLink ?? undefined) : value)}>
            {t("linkedin.copy")}
          </Button>}>{t("linkedin_ai.stale")}</Alert>}
      </Stack>
    </Stack>
  </GenerationModal>;
}
